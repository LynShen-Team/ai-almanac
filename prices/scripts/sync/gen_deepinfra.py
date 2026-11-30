#!/usr/bin/env python3
"""Generate data/platforms/deepinfra.yaml from DeepInfra's public model list API.

Usage: python3 -I gen_deepinfra.py [list.json] [oai_models.json] [out.yaml] [verified-date]
  list.json       : https://api.deepinfra.com/models/list   (prices: cents per token, cache = ratio of input)
  oai_models.json : https://api.deepinfra.com/v1/openai/models (context_length)
Both are fetched when omitted.
"""
import json, sys, os, urllib.request, datetime, time
from decimal import Decimal
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from prlib import maker_ids, per_m, write_yaml, resolve, REPO

LIST = 'https://api.deepinfra.com/models/list'
OAI = 'https://api.deepinfra.com/v1/openai/models'
a = sys.argv[1:] + [None] * 4
OUT = a[2] or f'{REPO}/data/platforms/deepinfra.yaml'
VERIFIED = a[3] or datetime.datetime.now(datetime.timezone.utc).date().isoformat()
NOW = time.time() if not a[3] else datetime.datetime.fromisoformat(a[3] + 'T00:00:00+00:00').timestamp()

MANUAL = {
    'deepseek-ai/DeepSeek-V4.1-Flash': 'deepseek-flash',
    'deepseek-ai/DeepSeek-V4.1-Flash-1017': 'deepseek-flash',
    'deepseek-ai/DeepSeek-V4-Pro-0813': 'deepseek-v4-pro',
    'ByteDance/Seed-2.0-pro': 'doubao-seed-2-0-pro-260215',
}
# Same id as a maker alias but older weights (DeepSeek's own alias now routes to V4.1 Flash).
EXCLUDE = {'deepseek-ai/DeepSeek-V4-Flash', 'deepseek-ai/DeepSeek-V4-Flash-0731'}


def get(url, path):
    if path:
        return json.load(open(path))
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    return json.load(urllib.request.urlopen(req, timeout=60))


def main():
    lst = get(LIST, a[0])
    oai = {m['id']: (m.get('metadata') or {}) for m in get(OAI, a[1])['data']}
    makers = maker_ids()
    models = []
    for m in sorted(lst, key=lambda m: m['model_name']):
        name = m['model_name']
        p = m.get('pricing') or {}
        if m.get('type') != 'text-generation' or p.get('type') != 'tokens' or m.get('private'):
            continue
        dep = m.get('deprecated')
        if dep and dep <= NOW:
            continue
        if name in EXCLUDE or p.get('cents_per_input_token') is None:
            continue
        org, _, rest = name.partition('/')
        canonical = resolve(name, makers, MANUAL)
        if not canonical:
            continue
        inp = per_m(p['cents_per_input_token'], 10000)   # cents/token -> USD per 1M
        out = per_m(p['cents_per_output_token'], 10000)
        row = {'currency': 'USD', 'input': inp, 'output': out}
        if p.get('rate_per_input_token_cached') is not None:
            cr = (Decimal(str(p['cents_per_input_token'])) * Decimal(str(p['rate_per_input_token_cached'])) * 10000)
            row['cache_read'] = cr.quantize(Decimal('1e-6')).normalize()
        if p.get('rate_per_input_token_cache_write') is not None:
            cw = Decimal(str(p['cents_per_input_token'])) * Decimal(str(p['rate_per_input_token_cache_write'])) * 10000
            row['cache_write'] = cw.quantize(Decimal('1e-6')).normalize()
        prices = [row]
        for tier, key in (('flex', 'rate_per_service_tier_flex'), ('priority', 'rate_per_service_tier_priority')):
            r = p.get(key)
            if r is not None:
                k = Decimal(str(r))
                tr = {'tier': tier, 'currency': 'USD', 'input': (inp * k).normalize(), 'output': (out * k).normalize()}
                if 'cache_read' in row: tr['cache_read'] = (row['cache_read'] * k).quantize(Decimal('1e-6')).normalize()
                tr['note'] = f'{tier} service tier: API rate multiplier {r} x standard.'
                prices.append(tr)
        e = {'id': name, 'name': rest, 'canonical': canonical,
             'status': 'deprecated' if dep else ('preview' if 'preview' in rest.lower() else 'active')}
        md = oai.get(name, {})
        ctx = md.get('context_length') or m.get('max_tokens')
        if ctx: e['context_window'] = int(ctx)
        e['prices'] = prices
        e['sources'] = {'pricing': f'https://deepinfra.com/{name}'}
        e['verified'] = VERIFIED
        notes = ['Prices from the DeepInfra model list API (cents per token, converted to USD per 1M tokens);'
                 ' cache_read = input price x the API cached-input rate.']
        if m.get('quantization'): notes.append(f'Quantization: {m["quantization"]}.')
        if dep:
            notes.append('DeepInfra marks it deprecated on ' + datetime.datetime.fromtimestamp(dep, datetime.timezone.utc).date().isoformat()
                         + (f', replaced by {m["replaced_by"]}.' if m.get('replaced_by') else '.'))
        e['notes'] = ' '.join(notes)
        models.append(e)
    doc = {'provider': {
        'id': 'deepinfra', 'name': 'DeepInfra', 'region': 'intl', 'kind': 'router',
        'website': 'https://deepinfra.com', 'domains': ['deepinfra.com'],
        'pricing_pages': [{'url': LIST, 'note': 'Official JSON model list; pricing in cents per token'},
                          {'url': 'https://deepinfra.com/pricing'}]},
        'models': models}
    write_yaml(OUT, doc, header=f'Generated from {LIST} by gen_deepinfra.py.')
    print(f'{len(models)} models -> {OUT}')


main()
