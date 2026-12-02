"""One-off clean-up of a signals file (news/data/signals.json, and the server's live copy) for the 2026-12-02 reader
change: day-only dates move to the end of their day, future times to the time the post was seen, and community posts
that are about shopping or not about AI models are dropped. Usage: python3 fix-signals-2026-12-02.py <signals.json>"""
import importlib.util
import json
import os
import sys

here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("al", os.path.join(here, "almanac-live.py"))
al = importlib.util.module_from_spec(spec)
spec.loader.exec_module(al)

path = sys.argv[1]
doc = json.load(open(path))
v2ex_nodes = {"openai", "claude", "gemini", "deepseek", "grok", "localllm"}
keep, dropped, moved = [], 0, 0
for p in doc["posts"]:
    if p["class"] == "forum":
        t = p["title"]
        if al.SHOPPING.search(t) or (p["source"] == "v2ex" and not (al.MAKERS.search(t) or al.AI_TOPIC.search(t))):
            dropped += 1
            continue
    seen = al.parse_time(p["seen_at"])
    pub = al.parse_time(p["published_at"])
    new = pub
    if p["published_at"].endswith("T00:00:00Z") and p["type"] != "discussion":
        new = pub + 86400 - 1 - 8 * 3600
        p["date_only"] = True
    new = min(new, seen)
    if new != pub:
        p["published_at"] = al.iso(new)
        moved += 1
    keep.append(p)
doc["posts"] = keep
al.save_json(path, doc, compact="/live/" in path)
print("%s: %d dropped, %d re-timed" % (path, dropped, moved))
