# Shared helpers for platform price generators (llm-pricebook data/platforms/*.yaml).
import json, re, subprocess
from decimal import Decimal

import os
REPO = os.environ.get('PRICEBOOK_ROOT') or os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))

def maker_ids(repo=REPO):
    """{maker: {id_or_alias_lower: exact_id_or_alias}} read from data/providers/*.yaml and data/open-weights.yaml."""
    js = ("const fs=require('fs'),Y=require('yaml');const o={};"
          "for(const f of fs.readdirSync('data/providers').sort()){const d=Y.parse(fs.readFileSync('data/providers/'+f,'utf8'));"
          "o[d.provider.id]=d.models.flatMap(m=>[m.id,...(m.aliases||[])])}"
          # Open-weight models without a maker API count as maker models for matching.
          "if(fs.existsSync('data/open-weights.yaml'))for(const m of Y.parse(fs.readFileSync('data/open-weights.yaml','utf8')).models){"
          "const [k,...r]=m.key.split('/');(o[k]=o[k]||[]).push(r.join('/'))}"
          "console.log(JSON.stringify(o))")
    out = subprocess.run(['node', '-e', js], cwd=repo, capture_output=True, text=True, check=True).stdout
    return {k: {x.lower(): x for x in v} for k, v in json.loads(out).items()}

def per_m(v, scale=1000000):
    """Exact decimal conversion (string or number) -> int/float-like Decimal per 1M tokens."""
    d = Decimal(str(v)) * scale
    d = d.quantize(Decimal('1e-10')).normalize() if d != 0 else Decimal(0)
    return d

def num(d):
    s = format(d, 'f')
    if '.' in s:
        s = s.rstrip('0').rstrip('.')
    return s or '0'

_plain = re.compile(r'^[A-Za-z0-9][A-Za-z0-9 ._/@()+:,;=-]*$')
def q(s):
    s = str(s)
    if re.match(r'^\d{4}-\d{2}-\d{2}$', s): return s
    if _plain.match(s) and not re.match(r'^(true|false|null|yes|no|on|off|[0-9.e+-]+)$', s, re.I) and ' #' not in s and ': ' not in s and not s.endswith(':'):
        return s
    return json.dumps(s, ensure_ascii=False)

def scalar(v):
    if isinstance(v, bool): return 'true' if v else 'false'
    if v is None: return 'null'
    if isinstance(v, Decimal): return num(v)
    if isinstance(v, int): return str(v)
    if isinstance(v, float): return num(Decimal(repr(v)))
    return q(v)

def emit(obj, ind=0):
    """Minimal block-style YAML emitter (dicts keep insertion order; short scalar lists go inline)."""
    sp = '  ' * ind
    lines = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            if isinstance(v, dict):
                lines.append(f'{sp}{k}:'); lines += emit(v, ind + 1)
            elif isinstance(v, list):
                if all(not isinstance(x, (dict, list)) for x in v):
                    lines.append(f'{sp}{k}: [' + ', '.join(scalar(x) for x in v) + ']')
                else:
                    lines.append(f'{sp}{k}:')
                    for x in v:
                        sub = emit(x, ind + 2)
                        sub[0] = '  ' * (ind + 1) + '- ' + sub[0].lstrip()
                        lines += sub
            else:
                lines.append(f'{sp}{k}: {scalar(v)}')
    return lines

def write_yaml(path, doc, header=''):
    out = []
    if header:
        out += ['# ' + l for l in header.splitlines()]
    out += emit({'provider': doc['provider']})
    out.append('')
    out.append('models:')
    for m in doc['models']:
        sub = emit(m, 2)
        sub[0] = '  - ' + sub[0].lstrip()
        out += sub
        out.append('')
    with open(path, 'w') as f:
        f.write('\n'.join(out).rstrip() + '\n')

# Org / author slug (lowercased) -> pricebook maker id. Whether a maker is "covered" is decided at run time:
# covered = data/providers/<maker>.yaml exists; then the model must match an id or alias there exactly.
ORG_MAKER = {'anthropic': 'anthropic', 'openai': 'openai', 'google': 'google', 'deepseek-ai': 'deepseek', 'deepseek': 'deepseek',
             'qwen': 'alibaba', 'zai-org': 'zhipu', 'z-ai': 'zhipu', 'thudm': 'zhipu', 'moonshotai': 'moonshot',
             'minimaxai': 'minimax', 'minimax': 'minimax', 'bytedance': 'bytedance', 'bytedance-seed': 'bytedance',
             'stepfun-ai': 'stepfun', 'stepfun': 'stepfun', 'mistralai': 'mistral', 'xai': 'xai', 'x-ai': 'xai',
             'meta-llama': 'meta', 'meta-models': 'meta', 'meta': 'meta', 'nvidia': 'nvidia', 'microsoft': 'microsoft',
             'tencent': 'tencent', 'xiaomimimo': 'xiaomi', 'xiaomi': 'xiaomi', 'baidu': 'baidu', 'cohere': 'cohere',
             'coherelabs': 'cohere', 'amazon': 'amazon', 'inclusionai': 'ant', 'meituan-longcat': 'meituan', 'meituan': 'meituan'}
# Makers without a data/providers file that are still worth listing (well-known open-weight / major labs)
UNCOVERED_OK = {'meta', 'nvidia', 'microsoft', 'cohere', 'amazon', 'tencent', 'xiaomi', 'baidu'}
SKIP_WORDS = ('guard', 'ocr', 'safety', 'embed', 'rerank', 'whisper', 'tts', 'hunyuan-mt', 'hy-mt', 'switchyard')
# Platform model names that need a manual pointer (key: lowercased model part after the org)
MANUAL_BY_NAME = {
    'deepseek-v4.1-flash': 'deepseek-flash', 'deepseek-v4.1-flash-1017': 'deepseek-flash', 'deepseek-v4.1-flash-1017-fast': 'deepseek-flash',
    'deepseek-v4-pro-0813': 'deepseek-v4-pro', 'seed-2.0-pro': 'doubao-seed-2-0-pro-260215',
}
# Older weights that share a name with a maker alias (DeepSeek's own deepseek-v4-flash alias now routes to V4.1 Flash)
EXCLUDE_BY_NAME = {'deepseek-v4-flash', 'deepseek-v4-flash-0731'}

def canon(maker, model, makers, target=None):
    """canonical 'maker/id' or None. target = manual maker model id."""
    r = model.lower()
    if maker in makers:
        ids = makers[maker]
        t = target or MANUAL_BY_NAME.get(r)
        cands = [t] if t else [r, r.replace('.', '-')]
        for c in cands:
            if c and c.lower() in ids:
                return f'{maker}/{ids[c.lower()]}'
        return None
    if maker in UNCOVERED_OK and not any(w in r for w in SKIP_WORDS):
        return f'{maker}/{r}'
    return None

def resolve(api_id, makers, extra_manual=None):
    """canonical for an HF-style id like 'deepseek-ai/DeepSeek-V4-Pro', or None."""
    org, _, rest = api_id.partition('/')
    if not rest or rest.lower() in EXCLUDE_BY_NAME:
        return None
    mk = ORG_MAKER.get(org.lower())
    if not mk:
        return None
    return canon(mk, rest, makers, (extra_manual or {}).get(api_id))
