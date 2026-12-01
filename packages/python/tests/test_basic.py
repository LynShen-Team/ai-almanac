import re

import ai_almanac_data as aa


def test_data():
    assert re.match(r"^\d{4}\.\d{1,2}\.\d{1,2}$", aa.meta["version"])
    assert len(aa.models()) > 50
    assert len(aa.plans()) > 20


def test_lookup():
    m = aa.models()[0]
    assert aa.model(m["key"]) is m
    assert aa.model(m["id"].upper()) is m
    assert aa.model("no-such-model") is None


def test_cost_matches_price():
    m = next(x for x in aa.models() if (aa.price(x) or {}).get("input") and (aa.price(x) or {}).get("output"))
    p = aa.price(m)
    c = aa.cost(m["key"], input=2_000_000, output=1_000_000)
    assert c["currency"] == p["currency"]
    assert abs(c["total"] - (2 * p["input"] + p["output"])) < 1e-6


def test_convert():
    assert abs(aa.convert(aa.convert(10, "USD", "CNY"), "CNY", "USD") - 10) < 1e-9


def test_cheapest_sorted():
    rows = aa.cheapest(limit=5)
    assert len(rows) == 5
    assert all(rows[i]["value"] <= rows[i + 1]["value"] for i in range(4))


def test_plan():
    p = aa.plans()[0]
    assert aa.plan(p["key"]) is p
