#!/usr/bin/env python3
"""Generate data/platforms/openrouter.yaml from OpenRouter's public price API.

Usage: python3 -I gen_openrouter.py [models.json] [out.yaml] [verified-date]
  models.json  : saved copy of https://openrouter.ai/api/v1/models (fetched if omitted)
Deterministic: same API payload + same maker files -> same output.
"""
import json, sys, os, urllib.request, datetime
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from prlib import maker_ids, per_m, write_yaml, canon, ORG_MAKER, REPO

API = 'https://openrouter.ai/api/v1/models'
SRC = sys.argv[1] if len(sys.argv) > 1 else None
OUT = sys.argv[2] if len(sys.argv) > 2 else f'{REPO}/data/platforms/openrouter.yaml'
VERIFIED = sys.argv[3] if len(sys.argv) > 3 else datetime.datetime.now(datetime.timezone.utc).date().isoformat()

# Author slug -> maker and covered/uncovered rules live in prlib (ORG_MAKER, UNCOVERED_OK, canon).
# OpenRouter id -> maker model id, where the plain name match does not work
MANUAL = {
    'anthropic/claude-opus-4.1': 'claude-opus-4-1-20250805',
    'openai/gpt-chat-latest': 'chat-latest',
    'deepseek/deepseek-v4.1-flash': 'deepseek-flash',
    'deepseek/deepseek-v4.1-flash-1017': 'deepseek-flash',
    'deepseek/deepseek-v4-pro-0813': 'deepseek-v4-pro',
    'qwen/qwen3.5-plus-20260420': 'qwen3.5-plus-2026-04-20',
    'qwen/qwen3.5-plus-02-15': 'qwen3.5-plus-2026-02-15',
    'qwen/qwen3.5-flash-02-23': 'qwen3.5-flash-2026-02-23',
    'bytedance-seed/seed-2-1-turbo': 'doubao-seed-2-1-turbo-260628',
    'bytedance-seed/seed-2.0-lite': 'doubao-seed-2-0-lite-260428',
    'bytedance-seed/seed-2.0-mini': 'doubao-seed-2-0-mini-260428',
}
# Same name as a maker alias but a different (older) model: OpenRouter's deepseek-v4-flash is the original
# V4 Flash weights, while DeepSeek's own alias now routes to V4.1 Flash.
EXCLUDE = {'deepseek/deepseek-v4-flash', 'deepseek/deepseek-v4-flash-0731'}
MODS = {'text', 'image', 'audio', 'video', 'pdf', 'file'}
DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']


def load():
    if SRC:
        return json.load(open(SRC))['data']
    req = urllib.request.Request(API, headers={'User-Agent': 'Mozilla/5.0'})
    return json.load(urllib.request.urlopen(req, timeout=60))['data']


def fields(p):
    r = {}
    if 'prompt' in p: r['input'] = per_m(p['prompt'])
    if 'completion' in p: r['output'] = per_m(p['completion'])
    if 'input_cache_write' in p: r['cache_write'] = per_m(p['input_cache_write'])
    if 'input_cache_write_1h' in p:
        r['cache_write_long'] = per_m(p['input_cache_write_1h']); r['cache_write_long_ttl'] = '1h'
    if 'input_cache_read' in p:
        cr = per_m(p['input_cache_read'])
        if 'input' not in r or cr <= r['input']:
            r['cache_read'] = cr
    return r


def hhmm(t):
    return f'{t // 100:02d}:{t % 100:02d}'


def days_txt(ds):
    ds = sorted(ds, key=DAYS.index)
    if ds == DAYS[:5]: return 'Mon-Fri'
    if ds == DAYS[5:]: return 'Sat-Sun'
    return ','.join(d[:3].capitalize() for d in ds)


def time_rows(pr):
    """Time-of-day overrides: group windows with the same price into one row."""
    groups = {}
    for o in pr['overrides']:
        key = json.dumps({k: str(v) for k, v in fields(o).items()}, sort_keys=True)
        parts = []
        if 'utc_days' in o: parts.append(days_txt(o['utc_days']))
        if 'utc_start' in o:
            end = o['utc_end'] if o['utc_end'] != 0 else 2400
            parts.append(f'{hhmm(o["utc_start"])}-{hhmm(end)}')
        elif 'utc_days' in o:
            parts.append('all day')
        groups.setdefault(key, (fields(o), []))[1].append(' '.join(parts))
    rows = []
    for f, wins in groups.values():
        rows.append((f, {'time': 'UTC ' + '; '.join(wins)}))
    rows.sort(key=lambda x: x[0].get('input', 0))  # cheapest window first
    return rows


def rows_for(pr):
    """-> list of (fields, when|None)"""
    ovs = pr.get('overrides') or []
    if not ovs:
        return [(fields(pr), None)]
    if any('utc_start' in o or 'utc_days' in o for o in ovs):
        return time_rows(pr)
    ovs = sorted(ovs, key=lambda o: o['min_prompt_tokens'])
    out, lo = [], None
    for i, o in enumerate(ovs):
        n = o['min_prompt_tokens']
        if i == 0:
            out.append((fields(pr), {'input_tokens_lte': n}))
        w = {'input_tokens_gt': n}
        if i + 1 < len(ovs): w['input_tokens_lte'] = ovs[i + 1]['min_prompt_tokens']
        out.append((fields(o), w))
    return out


def main():
    data = load()
    makers = maker_ids()
    byid = {m['id']: m for m in data}
    models = []
    for m in sorted(data, key=lambda m: m['id']):
        mid = m['id']
        if mid.startswith('~') or ':' in mid or mid in EXCLUDE:
            continue
        slug, _, rest = mid.partition('/')
        arch = m.get('architecture') or {}
        if (arch.get('output_modalities') or []) != ['text']:
            continue
        pr = m['pricing']
        if float(pr.get('prompt', -1)) < 0 or float(pr.get('completion', -1)) < 0:
            continue
        if float(pr['prompt']) == 0 and float(pr['completion']) == 0:
            continue
        mk = ORG_MAKER.get(slug)
        if not mk:
            continue
        canonical = canon(mk, rest, makers, MANUAL.get(mid))
        if not canonical:
            continue
        name = m['name'].split(': ', 1)[1] if ': ' in m['name'] else m['name']
        e = {'id': mid, 'name': name, 'canonical': canonical}
        exp = m.get('expiration_date')
        e['status'] = 'deprecated' if exp else ('preview' if 'preview' in rest else 'active')
        if m.get('context_length'): e['context_window'] = int(m['context_length'])
        mo = (m.get('top_provider') or {}).get('max_completion_tokens')
        if mo: e['max_output'] = int(mo)
        ins = [x for x in arch.get('input_modalities', []) if x in MODS]
        e['modalities'] = {'input': ins or ['text'], 'output': ['text']}
        prices = []
        for f, w in rows_for(pr):
            r = {'currency': 'USD', **f}
            if w: r['when'] = w
            prices.append(r)
        b = byid.get(mid + ':batch')
        if b:
            for f, w in rows_for(b['pricing']):
                r = {'tier': 'batch', 'currency': 'USD', **f}
                if w: r['when'] = w
                r['note'] = f'Batch variant {mid}:batch.'
                prices.append(r)
        e['prices'] = prices
        e['sources'] = {'pricing': f'https://openrouter.ai/{mid}'}
        e['verified'] = VERIFIED
        notes = ['Prices from the OpenRouter models API (per-token, converted to per 1M tokens).']
        if any(r.get('when', {}).get('time') for r in prices):
            notes.append('Time-of-day prices as published in the API (UTC windows).')
        if 'input_cache_write_1h' in pr:
            notes.append('cache_write_long = 1-hour cache write.')
        if exp:
            notes.append(f'OpenRouter lists expiration date {exp}.')
        if byid.get(mid + ':free'):
            notes.append(f'A free variant {mid}:free is also listed.')
        e['notes'] = ' '.join(notes)
        models.append(e)
    doc = {
        'provider': {
            'id': 'openrouter', 'name': 'OpenRouter', 'region': 'intl', 'kind': 'router',
            'website': 'https://openrouter.ai', 'domains': ['openrouter.ai'],
            'pricing_pages': [{'url': API, 'note': 'Official JSON models API; pricing fields are USD per token'}],
        },
        'models': models,
    }
    write_yaml(OUT, doc, header=f'Generated from {API} by gen_openrouter.py. Covered makers: every text model;\n'
                                 'uncovered makers: well-known ones only (Meta, NVIDIA, Cohere, Amazon, Microsoft, Tencent, Xiaomi, Baidu).')
    print(f'{len(models)} models -> {OUT}')


main()
