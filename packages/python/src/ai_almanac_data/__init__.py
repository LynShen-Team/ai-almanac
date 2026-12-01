"""Official LLM API prices and AI subscription plans, with a few lookup and cost helpers.

Prices are per 1M tokens, in the currency each provider publishes. Data: AI Almanac (CC BY 4.0).
"""

import json
from importlib import resources
from typing import Any, Dict, List, Optional

__all__ = [
    "meta", "providers", "vendors", "models", "model", "price", "cost", "cheapest", "convert", "plans", "plan",
]


def _load(name: str) -> Any:
    return json.loads(resources.files(__name__).joinpath("data", name).read_text(encoding="utf-8"))


_models = _load("models.json")
_plans = _load("plans.json")
meta: Dict[str, Any] = _load("meta.json")
providers: List[Dict[str, Any]] = _models["providers"]
vendors: List[Dict[str, Any]] = _plans["vendors"]
__version__ = meta["version"]

_CURRENT = {"active", "preview"}
_FIELDS = ["input", "output", "cache_read", "cache_write", "cache_write_long", "cache_storage_per_hour"]

_index: Dict[str, Dict[str, Any]] = {}
for _m in _models["models"]:
    for _k in [_m["key"], _m["id"], *_m["aliases"], *("%s/%s" % (_m["provider"], a) for a in _m["aliases"])]:
        _index.setdefault(_k.strip().lower(), _m)


def models(provider: Optional[str] = None, capability: Optional[str] = None, all: bool = False) -> List[Dict[str, Any]]:
    """All models, optionally filtered. Legacy and deprecated models are left out unless all=True."""
    return [
        m for m in _models["models"]
        if (all or m["status"] in _CURRENT)
        and (provider is None or m["provider"] == provider)
        and (capability is None or bool(m.get("capabilities") and m["capabilities"].get(capability) is True))
    ]


def model(name: str) -> Optional[Dict[str, Any]]:
    """One model by key ("anthropic/claude-opus-5-5"), id or alias, case-insensitive. None if not found."""
    return _index.get(str(name).strip().lower())


def convert(amount: Optional[float], src: str, dst: str) -> Optional[float]:
    """Convert an amount between USD, CNY and EUR with the ECB rate in meta["fx"]."""
    if amount is None or src == dst:
        return amount
    r = meta["fx"]["per_usd"]
    if src not in r or dst not in r:
        raise ValueError("no rate for %s -> %s" % (src, dst))
    return amount / r[src] * r[dst]


def _resolve(name: Any) -> Optional[Dict[str, Any]]:
    return model(name) if isinstance(name, str) else name


def price(name: Any, tier: str = "standard", region: Optional[str] = None, currency: Optional[str] = None) -> Optional[Dict[str, Any]]:
    """The price row of a model. Default: its main price (standard tier, no region, first row)."""
    m = _resolve(name)
    if not m:
        return None
    row = next((r for r in m["prices"] if r["tier"] == tier and r.get("region") == region), None)
    if row is None and tier == "standard" and region is None and m["prices"]:
        row = m["prices"][0]
    if row is None:
        return None
    out = dict(row)
    if currency and currency != row["currency"]:
        out["currency"] = currency
        out["original_currency"] = row["currency"]
        for f in _FIELDS:
            if row.get(f) is not None:
                out[f] = round(convert(row[f], row["currency"], currency), 6)
    return out


def cost(name: Any, input: int = 0, output: int = 0, cache_read: int = 0, cache_write: int = 0,
         tier: str = "standard", region: Optional[str] = None, currency: Optional[str] = None) -> Optional[Dict[str, Any]]:
    """Cost of a token volume on one model. Cached tokens are counted at their own prices (pass input without
    them); a model without a cache price is charged its input price for them. None if a needed price is missing."""
    p = price(name, tier=tier, region=region, currency=currency)
    if not p:
        return None

    def part(n: int, f: str) -> Optional[float]:
        if not n:
            return 0.0
        v = p.get(f)
        if v is None and f in ("cache_read", "cache_write"):
            v = p.get("input")
        return None if v is None else n * v / 1e6

    parts = {"input": part(input, "input"), "output": part(output, "output"),
             "cache_read": part(cache_read, "cache_read"), "cache_write": part(cache_write, "cache_write")}
    if any(v is None for v in parts.values()):
        return None
    out: Dict[str, Any] = {k: round(v, 6) for k, v in parts.items()}
    out["total"] = round(sum(parts.values()), 6)
    out["currency"] = p["currency"]
    return out


def cheapest(by: str = "blended", currency: str = "USD", provider: Optional[str] = None,
             capability: Optional[str] = None, limit: int = 10) -> List[Dict[str, Any]]:
    """Cheapest current models by blended price (3 parts input, 1 part output), or by "input" / "output"."""
    rows = []
    for m in models(provider=provider, capability=capability):
        p = price(m, currency=currency)
        if not p or p.get("input") is None or p.get("output") is None:
            continue
        v = p["input"] if by == "input" else p["output"] if by == "output" else (3 * p["input"] + p["output"]) / 4
        rows.append({"key": m["key"], "name": m["name"], "value": round(v, 6), "currency": currency})
    rows.sort(key=lambda x: x["value"])
    return rows[:limit]


def plans(vendor: Optional[str] = None, product: Optional[str] = None, audience: Optional[str] = None) -> List[Dict[str, Any]]:
    """Subscription plans, optionally filtered by vendor ("openai"), product ("chatgpt") or audience."""
    return [
        p for p in _plans["plans"]
        if (vendor is None or p["vendor"] == vendor)
        and (product is None or p["product"] == product)
        and (audience is None or p["audience"] == audience)
    ]


def plan(key: str) -> Optional[Dict[str, Any]]:
    """One plan by key, e.g. "openai/chatgpt/plus"."""
    k = str(key).strip().lower()
    return next((p for p in _plans["plans"] if p["key"] == k), None)
