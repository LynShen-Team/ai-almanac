#!/usr/bin/env python3
"""Live reader for AI Almanac: official status pages, new-model signals and livestream checks.

Standard library only (Python 3.8+), so it runs on the web server without installing anything, and in GitHub
Actions for the durable copy. Every run reads only the sources that are due (each source has its own interval),
one request at a time per host, with conditional requests, robots.txt checks and exponential back-off.

Server (systemd timer every 30 s, see almanac-live.service / .timer):
  almanac-live.py --config /srv/loop-firmiana/current/news/v1/sources.json \
                  --known  /srv/loop-firmiana/current/api/v1/models.json \
                  --events /srv/loop-firmiana/current/news/v1/events.json \
                  --state  /srv/loop-firmiana/live/.state/state.json \
                  --out    /srv/loop-firmiana/live
  writes  <out>/status/live.json   current state per provider (served at /api/v1/status/live.json)
          <out>/news/live.json     model signals, posts and live events found by this server (/api/v1/news/live.json)
  keeps   <state dir>/state.json, signals.json   validators, back-off, ids already seen (not to be served)

GitHub Actions (news-signals.yml, every 15 min), durable copy committed to the repository:
  almanac-live.py --config news/data/sources.json --known known.json --state news/data/detector-state.json \
                  --signals news/data/signals.json --only signals --ignore-intervals --budget 600

Rules: a model seen on an official source is "confirmed"; seen only on aggregator or forum sources it stays
"unconfirmed" until an official source lists it. Only names, times and links are stored, never article text.
"""
import argparse
import gzip
import hashlib
import html
import json
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import urllib.robotparser
import zlib
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime

UA_DEFAULT = "Loop/1.0 (+https://loop.firmiana.si/)"
# Some status pages answer only to a browser user agent; the existing GitHub reader uses the same one for them.
BROWSER_UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36"
MAX_BYTES = 12 * 1024 * 1024
HOST_GAP = 1.0  # seconds between two requests to the same host
POST_DAYS = 14  # on a source's first read, keep posts from the last two weeks
FRESH_DAYS = 7  # a model a source dates within this many days counts as new even on the source's first read
KEEP_POST_DAYS = 120
STATUS_EVERY = {"statuspage": 60, "incidentio": 60, "gcp": 120, "xai": 120, "volcengine": 180, "aliyun": 300, "flashduty": 180}

# ------------------------------------------------------------------------------------------------ small helpers


def now_ts():
    return time.time()


def iso(ts):
    if ts is None:
        return None
    return datetime.fromtimestamp(ts, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def parse_time(s):
    """Parse ISO 8601, RFC 822 or epoch into a unix timestamp; None when unknown."""
    if s is None or s == "":
        return None
    if isinstance(s, (int, float)):
        return float(s) / (1000.0 if s > 1e11 else 1.0)
    s = str(s).strip()
    try:
        return parsedate_to_datetime(s).timestamp()
    except Exception:
        pass
    try:
        t = s.replace("Z", "+00:00")
        t = re.sub(r"\.(\d{6})\d+", r".\1", t)
        d = datetime.fromisoformat(t)
        if d.tzinfo is None:
            d = d.replace(tzinfo=timezone.utc)
        return d.timestamp()
    except Exception:
        return None


def load_json(path, default):
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return default


def save_json(path, data, compact=False):
    d = os.path.dirname(path)
    if d:
        os.makedirs(d, exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        if compact:
            json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
        else:
            json.dump(data, f, ensure_ascii=False, indent=1)
            f.write("\n")
    os.replace(tmp, path)


def short_hash(s, n=10):
    return hashlib.sha1(s.encode("utf-8")).hexdigest()[:n]


def strip_tags(s):
    s = re.sub(r"<!\[CDATA\[|\]\]>", "", s or "")
    s = re.sub(r"<[^>]+>", " ", s)
    return re.sub(r"\s+", " ", html.unescape(s)).strip()


def first_sentence(s, limit=180):
    """A short source-provided description: first sentence, capped. Never the article body."""
    s = strip_tags(s)
    if not s:
        return None
    m = re.match(r"(.+?[.!?。！？])(\s|$)", s)
    s = m.group(1) if m else s
    return s if len(s) <= limit else s[: limit - 1].rstrip() + "…"


QUANT = r"(?:gguf|fp8|fp4|nvfp4|mxfp4|awq|gptq|int4|int8|w4a16|w8a8|mlx|bf16|4bit|8bit|onnx|hf|instruct|chat|base|it)"


def canon(name):
    """Normalise a model name or id so the same model from several sources compares equal."""
    s = str(name).strip().lower()
    s = s.split("/")[-1]
    s = re.sub(r":(free|beta|extended|thinking|online|nitro|floor|exacto)$", "", s)
    s = re.sub(r"[\s_]+", "-", s)
    for _ in range(4):
        s2 = re.sub(r"-(?:latest|preview|exp|experimental|\d{8}|\d{6}|\d{4}-\d{2}-\d{2}|\d{4})$", "", s)
        s2 = re.sub(r"-" + QUANT + r"$", "", s2)
        if s2 == s:
            break
        s = s2
    return re.sub(r"[^a-z0-9]", "", s)


def tidy_name(name):
    name = re.sub(r"\s+", " ", str(name)).strip().strip(".,;:()[]`*")
    return name.split("/")[-1]


# ------------------------------------------------------------------------------------------------ HTTP


class Redirect308(urllib.request.HTTPRedirectHandler):
    """Python before 3.11 does not follow 308 Permanent Redirect."""

    def http_error_308(self, req, fp, code, msg, headers):
        return self.http_error_302(req, fp, 302, msg, headers)

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        new = urllib.request.HTTPRedirectHandler.redirect_request(self, req, fp, 302 if code == 308 else code, msg, headers, newurl)
        if new is not None:
            for k in ("If-None-Match", "If-Modified-Since"):
                new.remove_header(k)
        return new


class Fetcher:
    def __init__(self, state, ua):
        self.state = state
        self.ua = ua
        self.lock = threading.Lock()
        self.host_last = {}
        self.opener = urllib.request.build_opener(Redirect308())  # honours HTTP(S)_PROXY from the environment

    def _wait_host(self, host):
        with self.lock:
            last = self.host_last.get(host, 0)
            wait = last + HOST_GAP - now_ts()
            self.host_last[host] = max(now_ts(), last + HOST_GAP)
        if wait > 0:
            time.sleep(wait)

    def _raw(self, url, headers, timeout=25, data=None):
        host = urllib.parse.urlsplit(url).hostname
        self._wait_host(host)
        req = urllib.request.Request(url, headers=headers, data=data)
        try:
            res = self.opener.open(req, timeout=timeout)
        except urllib.error.HTTPError as e:
            if e.code == 304:
                return 304, {}, b""
            raise
        body = res.read(MAX_BYTES + 1)
        if len(body) > MAX_BYTES:
            raise RuntimeError("response larger than %d bytes" % MAX_BYTES)
        enc = (res.headers.get("Content-Encoding") or "").lower()
        if enc == "gzip":
            body = gzip.decompress(body)
        elif enc == "deflate":
            body = zlib.decompress(body)
        return res.status, res.headers, body

    def robots_ok(self, url):
        parts = urllib.parse.urlsplit(url)
        host = parts.hostname
        robots = self.state.setdefault("robots", {})
        r = robots.get(host)
        if not r or now_ts() - r.get("fetched", 0) > 86400:
            text = ""
            try:
                status, _, body = self._raw("%s://%s/robots.txt" % (parts.scheme, parts.netloc), {"User-Agent": self.ua}, timeout=15)
                text = body.decode("utf-8", "replace") if status == 200 else ""
            except urllib.error.HTTPError as e:
                text = "User-agent: *\nDisallow: /\n" if e.code in (401, 403) else ""
            except Exception:
                text = r.get("text", "") if r else ""
            r = {"fetched": now_ts(), "text": text[:50000]}
            robots[host] = r
        rp = urllib.robotparser.RobotFileParser()
        rp.parse(r["text"].splitlines())
        return rp.can_fetch(self.ua, url)

    def get(self, url, as_json=True, browser=False, conditional=True, documented=None, body=None):
        """Returns (changed, data). changed is False on 304 Not Modified (data is None then).
        documented: why this URL is a published machine interface although robots.txt keeps crawlers out of it
        (only for status APIs and feeds the provider documents for public use; recorded in the state).
        body: a JSON object to POST (for public list APIs that take their query as a JSON body); never conditional."""
        if body is not None:
            conditional = False
        if not self.robots_ok(url):
            if not documented:
                raise RuntimeError("robots.txt does not allow %s" % url)
            self.state.setdefault("robots_overrides", {})[urllib.parse.urlsplit(url).hostname] = documented
        headers = {"User-Agent": BROWSER_UA if browser else self.ua, "Accept-Encoding": "gzip"}
        headers["Accept"] = "application/json" if as_json else "*/*"
        validators = self.state.setdefault("http", {})
        v = validators.get(url) if conditional else None
        if v:
            if v.get("etag"):
                headers["If-None-Match"] = v["etag"]
            if v.get("last_modified"):
                headers["If-Modified-Since"] = v["last_modified"]
        data = None
        if body is not None:
            data = json.dumps(body).encode("utf-8")
            headers["Content-Type"] = "application/json"
        status, h, body = self._raw(url, headers, data=data)
        if status == 304:
            return False, None
        if conditional:
            nv = {"etag": h.get("ETag"), "last_modified": h.get("Last-Modified")}
            if nv["etag"] or nv["last_modified"]:
                validators[url] = nv
            else:
                validators.pop(url, None)
        text = body.decode("utf-8", "replace")
        if not as_json:
            return True, text
        try:
            return True, json.loads(text)
        except ValueError:
            raise RuntimeError("not JSON: %s (%s)" % (url, re.sub(r"\s+", " ", text[:80])))


# ------------------------------------------------------------------------------------------------ status pages

RANK = {"none": 0, "unknown": 0, "minor": 1, "major": 2, "critical": 3}
# Atlassian Statuspage pages keep crawlers out of /api/ in robots.txt but document that same Status API for public
# programmatic use at /api on every page; the Volcengine dashboard offers its RSS feed for subscription.
SP_DOC = "Statuspage Status API, documented for public use at /api on the same status page"
RSS_DOC = "RSS subscription feed offered on the official health dashboard"
SP_COMPONENT = {"degraded_performance": "minor", "partial_outage": "major", "major_outage": "critical"}


def worst(a, b):
    return b if RANK.get(b, 0) > RANK.get(a, 0) else a


def api_test(src):
    rx = re.compile(src.get("api") or ".", re.I)

    def test(components, title):
        return any(rx.search(c) for c in components) if components else bool(rx.search(title or ""))

    return test


def status_statuspage(f, src):
    base = "https://%s" % src["host"]
    _, s = f.get(base + "/api/v2/summary.json", conditional=False, documented=SP_DOC)
    test = api_test(src)
    groups = {c["id"]: c["name"] for c in s.get("components", []) if c.get("group")}
    comp_sev = "none"
    for c in s.get("components", []):
        if c.get("group"):
            continue
        name = (groups.get(c.get("group_id")) + " · " + c["name"]) if c.get("group_id") in groups else c["name"]
        if test([name], None):
            comp_sev = worst(comp_sev, SP_COMPONENT.get(c.get("status"), "none"))
    incidents = []
    for x in s.get("incidents", []):
        comps = [c.get("name", "") for c in x.get("components", [])]
        incidents.append({
            "id": str(x.get("id")),
            "title": (x.get("name") or "").strip(),
            "severity": {"none": "none", "minor": "minor", "major": "major", "critical": "critical"}.get(x.get("impact"), "unknown"),
            "started_at": iso(parse_time(x.get("started_at") or x.get("created_at"))),
            "url": x.get("shortlink") or "%s/incidents/%s" % (base, x.get("id")),
            "api": test(comps, x.get("name")),
        })
    maint = any(m.get("status") == "in_progress" for m in s.get("scheduled_maintenances", []))
    return incidents, comp_sev, maint


def status_incidentio(f, src):
    host = src["host"]
    _, page = f.get("https://%s/proxy/%s" % (host, host), conditional=False)
    s = page.get("summary") or {}
    names = {c["id"]: c["name"] for c in s.get("components", [])}
    group_of = {}
    for it in (s.get("structure") or {}).get("items", []):
        g = it.get("group")
        if g:
            for c in g.get("components", []):
                group_of[c.get("component_id")] = g.get("name")
    label = lambda cid: (group_of[cid] + " · " + names.get(cid, cid)) if cid in group_of else names.get(cid, cid)
    test = api_test(src)
    sev_of = {"degraded_performance": "minor", "partial_outage": "major", "full_outage": "critical"}
    comp_sev = "none"
    for ac in s.get("affected_components", []):
        cid = ac.get("component_id")
        if test([label(cid)], None):
            comp_sev = worst(comp_sev, sev_of.get(ac.get("status"), "minor"))
    incidents = []
    for x in s.get("ongoing_incidents", []):
        comps = [label(c.get("component_id")) for c in x.get("affected_components", [])]
        sev = "unknown"
        for c in x.get("affected_components", []):
            sev = worst(sev, sev_of.get(c.get("status"), "unknown"))
        if sev == "unknown":
            sev = sev_of.get(x.get("current_worst_impact"), "unknown")
        incidents.append({
            "id": str(x.get("id")),
            "title": (x.get("name") or "").strip(),
            "severity": sev,
            "started_at": iso(parse_time(x.get("published_at") or x.get("created_at"))),
            "url": "https://%s/incidents/%s" % (host, x.get("id")),
            "api": test(comps, x.get("name")),
        })
    maint = bool(s.get("scheduled_maintenances")) and any(m.get("status") == "maintenance_in_progress" for m in s.get("scheduled_maintenances", []))
    return incidents, comp_sev, maint


def status_gcp(f, src):
    _, lst = f.get("https://status.cloud.google.com/incidents.json", conditional=False)
    keep = re.compile(src.get("keep") or ".", re.I)
    incidents = []
    for x in lst:
        if x.get("end"):
            continue
        prods = [p.get("title", "") for p in x.get("affected_products", []) if keep.search(p.get("title", ""))]
        if not prods:
            continue
        incidents.append({
            "id": str(x.get("id")),
            "title": (x.get("external_desc") or "").strip(),
            "severity": {"low": "minor", "medium": "major", "high": "critical"}.get(x.get("severity"), "unknown"),
            "started_at": iso(parse_time(x.get("begin"))),
            "url": "https://status.cloud.google.com/" + (x.get("uri") or "incidents/%s" % x.get("id")),
            "api": True,
        })
    return incidents, "none", False


def rss_items(xml):
    out = []
    for m in re.finditer(r"<item\b[^>]*>([\s\S]*?)</item>", xml):
        body = m.group(1)

        def tag(t):
            r = re.search(r"<%s\b[^>]*>([\s\S]*?)</%s>" % (t, t), body)
            return html.unescape(re.sub(r"^<!\[CDATA\[|\]\]>$", "", r.group(1).strip())) if r else None

        out.append({"title": strip_tags(tag("title") or ""), "link": strip_tags(tag("link") or ""), "guid": tag("guid"),
                    "description": tag("description") or "", "date": tag("pubDate") or tag("dc:date"),
                    "categories": [strip_tags(c) for c in re.findall(r"<category\b[^>]*>([\s\S]*?)</category>", body)]})
    return out


def atom_entries(xml):
    out = []
    for m in re.finditer(r"<entry\b[^>]*>([\s\S]*?)</entry>", xml):
        body = m.group(1)

        def tag(t):
            r = re.search(r"<%s\b[^>]*>([\s\S]*?)</%s>" % (t, t), body)
            return html.unescape(re.sub(r"^<!\[CDATA\[|\]\]>$", "", r.group(1).strip())) if r else None

        link = re.search(r"<link\b[^>]*href=\"([^\"]+)\"", body)
        out.append({"title": strip_tags(tag("title") or ""), "link": html.unescape(link.group(1)) if link else None, "guid": tag("id"),
                    "description": tag("summary") or tag("content") or "", "date": tag("published") or tag("updated"), "categories": []})
    return out


def feed_items(xml):
    return atom_entries(xml) if re.search(r"<feed\b", xml[:2000]) else rss_items(xml)


def status_xai(f, src):
    _, xml = f.get("https://status.x.ai/feed.xml", as_json=False, browser=True, conditional=False)
    test = api_test(src)
    sevmap = {"info": "none", "degraded": "minor", "degradation": "minor", "disruption": "major", "partial": "major",
              "partial outage": "major", "outage": "critical", "major outage": "critical"}
    seen = {}
    for it in rss_items(xml):
        desc = strip_tags(it["description"])
        status = (re.search(r"Status:\s*([A-Za-z ]+)", desc) or [None, ""])[1].strip().lower()
        if "resolved" in status or re.search(r"Resolved:", desc) or "maintenance" in status:
            seen[it.get("guid") or it["link"]] = None
            continue
        key = it.get("guid") or it["link"]
        if key in seen:
            continue
        t = parse_time(it["date"])
        if t and now_ts() - t > 3 * 86400:
            continue
        m = re.match(r"^\[([^\]]+)\]\s*(.*)$", it["title"])
        comp = m.group(1) if m else ""
        sev = (re.search(r"Severity:\s*([A-Za-z ]+)", desc) or [None, ""])[1].strip().lower()
        seen[key] = {"id": str(key), "title": m.group(2) if m else it["title"], "severity": sevmap.get(sev, "unknown"),
                     "started_at": iso(t), "url": it["link"], "api": test([comp] if comp else [], it["title"])}
    return [x for x in seen.values() if x], "none", False


def status_volcengine(f, src):
    incidents = []
    for feed in src.get("feeds", []):
        _, xml = f.get(feed, as_json=False, browser=True, conditional=False, documented=RSS_DOC)
        items = rss_items(xml)
        items.sort(key=lambda i: parse_time(i["date"]) or 0)
        last = {}
        for it in items:
            base = re.sub(r"[（(](已恢复|处理中|已解决|恢复中|观察中|进行中)[)）]\s*$", "", it["title"]).strip()
            last[base] = it
        for base, it in last.items():
            t = parse_time(it["date"]) or 0
            if re.search(r"[（(](已恢复|已解决)[)）]", it["title"]) or now_ts() - t > 3 * 86400:
                continue
            incidents.append({"id": "%s-%s" % (feed.rsplit("/", 1)[-1], short_hash(base)), "title": base, "severity": "unknown",
                              "started_at": iso(t), "url": src.get("status_page"), "api": True})
    return incidents, "none", False


def status_aliyun(f, src):
    _, lst = f.get("https://status.aliyun.com/api/status/listHistoryEvent?pageNumber=1&currentPage=1&pageSize=20", browser=True, conditional=False)
    test = api_test(src)
    incidents = []
    for x in lst.get("data") or []:
        if x.get("endTime"):
            continue
        title = (x.get("title") or "").strip()
        incidents.append({"id": str(x.get("id")), "title": title, "severity": "unknown", "started_at": iso(parse_time(x.get("startTime"))),
                          "url": "https://status.aliyun.com/#/eventDetail?eventId=%s" % x.get("id"), "api": test([], title)})
    return incidents, "none", False


def _flight(page):
    s = ""
    for m in re.finditer(r'self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)', page):
        s += json.loads(m.group(1))
    return s


def _json_at(s, key):
    i = s.find(key)
    if i < 0:
        return None
    j = i + len(key)
    depth, k = 0, j
    while k < len(s):
        c = s[k]
        if c == '"':
            k += 1
            while k < len(s) and s[k] != '"':
                k += 2 if s[k] == "\\" else 1
        elif c in "[{":
            depth += 1
        elif c in "]}":
            depth -= 1
            if depth == 0:
                break
        k += 1
    try:
        return json.loads(s[j : k + 1])
    except ValueError:
        return None


def status_flashduty(f, src):
    host = src["host"]
    _, page = f.get("https://%s/" % host, as_json=False, browser=True, conditional=False)
    s = _flight(page)
    if len(s) < 1000:
        raise RuntimeError("%s: no embedded page data found" % host)
    changes = _json_at(s, '"changes":') or []
    test = api_test(src)
    incidents = []
    sev_of = {"degraded": "minor", "partial_outage": "major", "full_outage": "critical"}
    for c in changes:
        if c.get("type") == "maintenance" or c.get("status") == "resolved":
            continue
        sev = "unknown"
        for u in c.get("updates") or []:
            for cc in u.get("component_changes") or []:
                sev = worst(sev, sev_of.get(cc.get("status"), "unknown"))
        title = (c.get("title") or "").strip()
        incidents.append({"id": str(c.get("change_id")), "title": title, "severity": sev,
                          "started_at": iso(c.get("start_at_seconds")), "url": "https://%s/incidents/%s" % (host, c.get("change_id")),
                          "api": test([], title)})
    return incidents, "none", False


STATUS_READERS = {"statuspage": status_statuspage, "incidentio": status_incidentio, "gcp": status_gcp, "xai": status_xai,
                  "volcengine": status_volcengine, "aliyun": status_aliyun, "flashduty": status_flashduty}


def state_of(incidents, comp_sev, maint):
    sev = comp_sev
    for i in incidents:
        if i["api"] and i["severity"] != "none":
            sev = worst(sev, i["severity"] if i["severity"] != "unknown" else "minor")
    if sev in ("major", "critical"):
        return "outage"
    if sev == "minor":
        return "degraded"
    return "maintenance" if maint else "ok"


# ------------------------------------------------------------------------------------------------ model signals


class Signals:
    def __init__(self, doc, known, providers):
        self.doc = doc
        doc.setdefault("models", [])
        doc.setdefault("posts", [])
        self.by_canon = {m["canon"]: m for m in doc["models"]}
        self.posts = {p["id"]: p for p in doc["posts"]}
        self.known = known
        self.providers = providers
        self.changed = False

    def model(self, src, name, provider, url, when, baseline, seen_before):
        c = canon(name)
        if len(c) < 3:
            return
        official = src["class"] == "official"
        m = self.by_canon.get(c)
        hit = {"source": src["id"], "class": src["class"], "url": url, "seen_at": iso(when)}
        if m:
            if not any(h["source"] == src["id"] for h in m["sources"]):
                m["sources"].append(hit)
                self.changed = True
            if official and m["status"] != "confirmed":
                m["status"] = "confirmed"
                m["confirmed_at"] = iso(when)
                self.changed = True
            return
        if baseline or c in self.known or c in seen_before:
            return
        m = {"id": "news:new-model:%s/%s" % (provider, c), "canon": c, "name": tidy_name(name), "provider": provider,
             "status": "confirmed" if official else "unconfirmed", "first_seen": iso(when),
             "confirmed_at": iso(when) if official else None, "sources": [hit]}
        self.doc["models"].append(m)
        self.by_canon[c] = m
        self.changed = True

    def post(self, src, title, url, published, summary=None, provider=None, kind="release-note", metrics=None, date_only=False):
        """date_only: the source gives a day but no time. Such a post is placed at the end of that day (15:59:59 UTC,
        23:59:59 Beijing) so no clock time is invented. A time in the future is moved back to now."""
        if not title or not url:
            return
        if date_only:
            published = int(published // 86400 * 86400 + 86400 - 1 - 8 * 3600)
        published = min(published, now_ts())
        pid = "news:%s:%s" % (kind, short_hash(url + "|" + title))
        if pid in self.posts:
            return
        p = {"id": pid, "type": kind, "title": title[:200], "summary": summary, "provider": provider or src.get("provider"),
             "published_at": iso(published), "source_url": url, "source": src["id"], "class": src["class"], "seen_at": iso(now_ts())}
        if date_only:
            p["date_only"] = True
        if metrics:
            p["metrics"] = metrics
        self.doc["posts"].append(p)
        self.posts[pid] = p
        self.changed = True

    def prune(self):
        cut = now_ts() - KEEP_POST_DAYS * 86400
        before = len(self.doc["posts"])
        self.doc["posts"] = [p for p in self.doc["posts"] if (parse_time(p.get("published_at")) or now_ts()) >= cut]
        self.doc["posts"].sort(key=lambda p: p.get("published_at") or "", reverse=True)
        self.doc["models"].sort(key=lambda m: m.get("first_seen") or "", reverse=True)
        if len(self.doc["posts"]) != before:
            self.changed = True


def extract(text, providers, which=("ids", "names"), only=None):
    """Model names found in text, as (provider, name) pairs."""
    out = []
    for pid, p in providers.items():
        if only and pid != only:
            continue
        for k in which:
            rx = p.get("_rx_" + k)
            if rx is None:
                continue
            for m in rx.finditer(text):
                n = m.group(0).rstrip(".-")
                if not re.search(r"\d", n):
                    continue
                out.append((pid, n))
    return out


DATE_LINE = re.compile(
    r"(\d{4})-(\d{1,2})-(\d{1,2})|(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日|"
    r"(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),\s*(\d{4})")
MONTHS = {m: i + 1 for i, m in enumerate("January February March April May June July August September October November December".split())}


def changelog_posts(md, bullets=False):
    """Dated entries of a Markdown change log: (date, title). Titles are headings or one-line entry names.
    bullets: also take plain bullet lines (first sentence), for logs that list each change as a bullet under a date."""
    out = []
    cur = None
    taken = 0
    for raw in md.splitlines():
        line = raw.strip()
        if not line:
            continue
        m = DATE_LINE.search(line)
        if m and len(line) < 70 and (line.startswith("#") or line.startswith("**") or line.lower().startswith("date")):
            g = m.groups()
            if g[0]:
                y, mo, d = int(g[0]), int(g[1]), int(g[2])
            elif g[3]:
                y, mo, d = int(g[3]), int(g[4]), int(g[5])
            else:
                y, mo, d = int(g[8]), MONTHS[g[6]], int(g[7])
            try:
                cur = datetime(y, mo, d, tzinfo=timezone.utc).timestamp()
            except ValueError:
                cur = None
            taken = 0
            continue
        if cur is None or taken >= 6:
            continue
        title = None
        if bullets:
            if taken < 3 and re.match(r"^[*-]\s+\S", line):
                title = first_sentence(re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", line[1:].strip()), 140)
        elif re.match(r"^#{2,5}\s", line):
            title = re.sub(r"^#+\s*", "", line)
        elif re.match(r"^[*-]\s+\*\*[^*]{3,}\*\*", line):
            title = re.match(r"^[*-]\s+\*\*([^*]+)\*\*", line).group(1)
        elif re.match(r"^>?\s*\[card\]\s*\[([^\]]+)\]", line):
            title = re.match(r"^>?\s*\[card\]\s*\[([^\]]+)\]", line).group(1)
        elif taken == 0 and not re.match(r"^[*>|<!`-]|^\d+\.", line) and len(line) <= 120 and not line.startswith("{%"):
            title = line
        if title:
            title = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", title)
            title = re.sub(r"[*`]|\{%.*?%\}", "", title).strip().rstrip(":：")
            if 3 <= len(title) <= 140:
                out.append((cur, title))
                taken += 1
    return out


def day_of(raw):
    """Midnight UTC of the feed's own calendar day when a feed date carries no real time (missing, or 00:00:00), else None."""
    if not raw:
        return None
    s = raw.strip()
    m = re.match(r"^(\d{4})-(\d{2})-(\d{2})(?:T00:00(?::00(?:\.0+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$", s)
    if m:
        y, mo, d = int(m.group(1)), int(m.group(2)), int(m.group(3))
    else:
        m = re.match(r"^(?:\w{3},\s*)?(\d{1,2})\s+(\w{3})\w*\s+(\d{4})(?:\s+00:00(?::00)?(?:\s+\S+)?)?$", s)
        if not m:
            return None
        mon = {k[:3]: v for k, v in MONTHS.items()}.get(m.group(2)[:3].title())
        if not mon:
            return None
        y, mo, d = int(m.group(3)), mon, int(m.group(1))
    try:
        return int(datetime(y, mo, d, tzinfo=timezone.utc).timestamp())
    except ValueError:
        return None


HEADING_SKIP = re.compile(r"^(changelog|release notes|what'?s new|updates?|bug fixes|improvements|deprecations?|new features|"
                          r"documentation index|overview|summary|january|february|march|april|may|june|july|august|september|"
                          r"october|november|december|\d{4}|[a-z]+ \d{4}|版本记录|更新日志|发布记录)$", re.I)


def headings(md):
    """Entry titles of a change log without reliable dates: Markdown headings and whole-line bold lines."""
    out = []
    for raw in md.splitlines():
        line = raw.strip()
        m = re.match(r"^#{1,4}\s+(.+)$", line) or re.match(r"^\*\*([^*]{4,160})\*\*$", line)
        if not m:
            continue
        t = re.sub(r"([A-Za-z])\[", r"\1: [", m.group(1))
        t = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", t)
        t = re.sub(r"[*`\\]", "", t).strip().rstrip(":：")
        if len(t) < 4 or len(t) > 160 or HEADING_SKIP.match(t) or DATE_LINE.search(t):
            continue
        if t not in out:
            out.append(t)
    return out


def post_filter(src, providers):
    """(keep(title, text), exclude) for sources that publish more than AI model news: match is a regex, or "makers"."""
    m = src.get("match")
    if not m:
        return lambda title, text: True
    if m == "makers":
        return lambda title, text: bool(MAKERS.search(title) or extract(title, providers, ("names",)))
    rx = re.compile(m)
    return lambda title, text: bool(rx.search(title) or rx.search(text[:2000]))


def room_today(sig, src):
    """How many more posts this source may add today (max_per_day keeps busy feeds from flooding the page)."""
    cap = src.get("max_per_day")
    if not cap:
        return 10 ** 6
    cut = now_ts() - 86400
    return cap - sum(1 for p in sig.doc["posts"] if p["source"] == src["id"] and (parse_time(p.get("seen_at")) or 0) >= cut)


# Community sources: a post is kept when it passes the source's popularity threshold (min_points: points, replies,
# reactions or views, whichever the site counts best) and names a tracked model or maker. topical: true keeps every
# post over the threshold, for boards that are about AI models already (V2EX's openai, claude... nodes).
MAKERS = re.compile(r"\b(OpenAI|Anthropic|Claude|Gemini|DeepMind|xAI|Grok|DeepSeek|Qwen|Alibaba Cloud|Kimi|Moonshot|Zhipu|GLM|MiniMax|Mistral|Llama|NVIDIA|ChatGPT|Codex|LLMs?)\b"
                    r"|大模型|豆包|通义|千问|文心|混元|智谱|月之暗面|阶跃|百川|零一万物|火山方舟|百炼")


# On boards that are about AI already, a topic still has to be about models, APIs, prices or accounts ...
AI_TOPIC = re.compile(r"\bAPI\b|模型|价格|涨价|降价|封号|风控|额度|限额|限速|降智|[Tt]oken|订阅|会员|Plus\b|Pro\b|Max\b|Cursor|"
                      r"Agent|编程|代码|上下文|推理|部署|显卡|GPU|量化|微调|开源|发布|更新|基准|评测|跑分|\bvs\b|对比")
# ... and shopping, top-ups and account trading never count.
SHOPPING = re.compile(r"礼品卡|充值|代充|支付宝|微信支付|信用卡|虚拟卡|拼车|合租|车位|出售|转让|求购|收购|代购|出号|买号|卖号|发卡|"
                      r"\b(?:gift card|for sale|WTS|WTB)\b", re.I)


def community_post(sig, src, providers, found, title, url, when, metrics, topical=False, text=None):
    title = (title or "").strip()
    if not title or not url or SHOPPING.search(title):
        return
    names = extract(title + " " + (text or ""), providers, ("names",))
    for pid, n in names:
        found.append((pid, n, url, when))
    if names or MAKERS.search(title) or (topical and AI_TOPIC.search(title)):
        sig.post(src, title, url, when, None, names[0][0] if names else None, "discussion", metrics)


def read_signal_source(f, src, cfg, sig, sstate, baseline):
    providers = cfg["providers"]
    seen = set(sstate.get("seen", []))
    seen_before = sig.global_seen
    found = []  # (provider, name, url, when)
    t = now_ts()
    kind = src["kind"]
    if kind == "page":
        changed, text = f.get(src["url"], as_json=False)
        if not changed:
            return False
        if src.get("models") is not False:
            for pid, n in extract(text, providers, ("ids",), only=src.get("provider")):
                found.append((pid, n, src["url"], t))
        ptype = src.get("type", "release-note")
        if src.get("posts") == "diff":
            # No reliable dates: a heading that was not there on the last read is a new entry, dated now.
            hs = headings(text)
            old = set(sstate.get("headings", []))
            if "headings" in sstate:
                for title in [h for h in hs if h not in old][:max(0, min(5, room_today(sig, src)))]:
                    sig.post(src, title, src.get("page") or src["url"], t, None, kind=ptype)
            if sstate.get("headings") != hs[:300]:
                sstate["headings"] = hs[:300]
                sig.changed = True
        elif src.get("posts"):
            room = room_today(sig, src)
            for when, title in changelog_posts(text, src.get("bullets", False)):
                if room <= 0:
                    break
                if baseline and t - when > POST_DAYS * 86400:
                    continue
                if when > t + 86400:
                    continue
                before = len(sig.doc["posts"])
                sig.post(src, title, src.get("page") or src["url"], when, None, kind=ptype, date_only=True)
                room -= len(sig.doc["posts"]) - before
    elif kind == "feed":
        changed, xml = f.get(src["url"], as_json=False)
        if not changed:
            return False
        keep = post_filter(src, providers)
        skip = re.compile(src["exclude"]) if src.get("exclude") else None
        room = room_today(sig, src)
        for it in feed_items(xml)[:60]:
            dated = parse_time(it["date"])
            when = dated or t
            day_only = day_of(it["date"])
            if day_only is not None:
                when = day_only
            text = it["title"] + " " + strip_tags(it["description"])[:20000]
            if src.get("models") is not False:
                names = extract(text, providers, ("ids", "names"), only=src.get("provider"))
                for pid, n in names:
                    found.append((pid, n, it["link"] or src["url"], when))
            if src.get("posts") and it["link"] and it["title"] and dated:
                if t - when > POST_DAYS * 86400 or (skip and skip.search(it["title"])) or not keep(it["title"], text):
                    continue
                before = len(sig.doc["posts"])
                if room <= 0:
                    break
                summary = None if src.get("type") == "sdk-release" else first_sentence(it["description"])  # release bodies are commit lists
                sig.post(src, it["title"], it["link"], when, summary, kind=src.get("type", "release-note"), date_only=day_only is not None)
                room -= len(sig.doc["posts"]) - before
    elif kind == "openrouter":
        changed, d = f.get(src["url"])
        if not changed:
            return False
        for m in d.get("data", []):
            author, _, mid = m.get("id", "").partition("/")
            pid = src["map"].get(author)
            if not pid:
                continue
            created = m.get("created") or t
            if providers[pid].get("_rx_ids") and not providers[pid]["_rx_ids"].search(mid) and not providers[pid]["_rx_names"].search(m.get("name", "")):
                continue
            found.append((pid, mid, "https://openrouter.ai/" + m["id"], created))
    elif kind == "modelsdev":
        changed, d = f.get(src["url"])
        if not changed:
            return False
        for key, pid in src["map"].items():
            for mid, m in ((d.get(key) or {}).get("models") or {}).items():
                if providers[pid].get("_rx_ids") and not providers[pid]["_rx_ids"].search(mid):
                    continue
                found.append((pid, mid, "https://models.dev/", t))
    elif kind == "hf":
        any_changed = False
        for org, pid in src["orgs"].items():
            url = "%s?author=%s&sort=createdAt&direction=-1&limit=30" % (src["url"], urllib.parse.quote(org))
            try:
                changed, lst = f.get(url)
            except Exception as e:
                sstate.setdefault("org_errors", {})[org] = str(e)[:200]
                continue
            if not changed:
                continue
            any_changed = True
            p = providers[pid]
            for m in lst:
                rid = m.get("id", "")
                name = rid.split("/")[-1]
                if not (p["_rx_ids"].search(name.lower()) or (p.get("_rx_names") and p["_rx_names"].search(name.replace("-", " ")))):
                    continue
                found.append((pid, name, "https://huggingface.co/" + rid, parse_time(m.get("createdAt")) or t))
        if not any_changed:
            return False
    elif kind == "hn":
        since = int(t - (3 if baseline else 2) * 86400)
        url = "%s?tags=story&hitsPerPage=200&numericFilters=created_at_i>%d,points>=%d" % (src["url"], since, src.get("min_points", 50))
        changed, d = f.get(url, conditional=False)
        maker = re.compile(r"\b(OpenAI|Anthropic|Claude|Gemini|DeepMind|xAI|Grok|DeepSeek|Qwen|Alibaba Cloud|Kimi|Moonshot|Zhipu|GLM|MiniMax|Mistral|Llama|NVIDIA|ChatGPT|LLM)\b")
        for h in d.get("hits", []):
            title = h.get("title") or ""
            when = h.get("created_at_i") or t
            names = extract(title, providers, ("names",))
            for pid, n in names:
                found.append((pid, n, "https://news.ycombinator.com/item?id=%s" % h.get("objectID"), when))
            if names or maker.search(title):
                link = h.get("url") or "https://news.ycombinator.com/item?id=%s" % h.get("objectID")
                prov = names[0][0] if names else None
                sig.post(src, title, "https://news.ycombinator.com/item?id=%s" % h.get("objectID"), when, None, prov, "discussion",
                         {"points": h.get("points"), "comments": h.get("num_comments"), "link": link})
    elif kind == "v2ex":
        # V2EX public API v1 (no token): the newest topics of each AI node, and the site-wide hot list.
        lim = src.get("min_points", 20)
        errs = {}
        lists = [("hot", "%shot.json" % src["url"], False)] + [(n, "%sshow.json?node_name=%s" % (src["url"], urllib.parse.quote(n)), True) for n in src.get("nodes", [])]
        ok = 0
        for key, url, topical in lists:
            try:
                _, lst = f.get(url, conditional=False)
            except Exception as e:
                errs[key] = str(e)[:200]
                continue
            if not isinstance(lst, list):
                errs[key] = "not a list: %s" % str(lst)[:120]
                continue
            ok += 1
            for tp in lst:
                if (tp.get("replies") or 0) < lim:
                    continue
                node = (tp.get("node") or {}).get("name")
                community_post(sig, src, providers, found, tp.get("title"), tp.get("url"), tp.get("created") or t,
                               {"replies": tp.get("replies"), "node": node}, topical or node in src.get("nodes", []))
        sstate["list_errors"] = errs
        if not ok:
            raise RuntimeError("; ".join("%s: %s" % kv for kv in errs.items()) or "no list read")
    elif kind == "devto":
        # DEV Community public API: the day's top articles per tag.
        lim = src.get("min_points", 30)
        for tag in src.get("tags", ["ai"]):
            _, lst = f.get("%s?tag=%s&top=2&per_page=50" % (src["url"], urllib.parse.quote(tag)), conditional=False)
            for a in lst or []:
                if (a.get("positive_reactions_count") or 0) < lim:
                    continue
                community_post(sig, src, providers, found, a.get("title"), a.get("url"), parse_time(a.get("published_at")) or t,
                               {"reactions": a.get("positive_reactions_count"), "comments": a.get("comments_count")}, text=a.get("description"))
    elif kind == "juejin":
        # Juejin's public list API for the AI category (the same JSON the site's own list uses, no login): hot in 3 days.
        lim = src.get("min_points", 800)  # views: likes on Juejin are few even on widely read articles
        _, d = f.get(src["url"], body={"id_type": 2, "sort_type": 3, "cate_id": src["category"], "cursor": "0", "limit": 50})
        if not isinstance(d, dict) or d.get("err_no") not in (0, None):
            raise RuntimeError("juejin: %s" % (d.get("err_msg") if isinstance(d, dict) else "bad response"))
        for x in d.get("data") or []:
            a = x.get("article_info") or {}
            if int(a.get("view_count") or 0) < lim or not a.get("article_id"):
                continue
            community_post(sig, src, providers, found, a.get("title"), "https://juejin.cn/post/%s" % a["article_id"],
                           int(a.get("ctime") or t), {"likes": a.get("digg_count"), "comments": a.get("comment_count"), "views": a.get("view_count")},
                           text=a.get("brief_content"))
    else:
        raise RuntimeError("unknown source kind %s" % kind)

    new_seen = set(seen)
    for pid, name, url, when in found:
        c = canon(name)
        is_new = c not in seen
        new_seen.add(c)
        # The first read of a source only records what is there, except models the source itself dates within the
        # last week (catalogue 'created', feed dates): those are new whenever this source was first read.
        fresh = baseline and when and when != t and 0 <= t - when < FRESH_DAYS * 86400
        if is_new or c in sig.by_canon:
            sig.model(src, name, pid, url, when if (fresh or not baseline) else t, (baseline and not fresh) or not is_new, seen_before)
    if new_seen != seen:
        sstate["seen"] = sorted(new_seen)
        sig.changed = True
    return True


# ------------------------------------------------------------------------------------------------ livestreams


def check_events(f, events, st, out_events):
    """Read each upcoming event's official page hourly, and every five minutes from two hours before the start until
    the end. The live flag comes from the official schedule (start and end time); the check reports whether the
    watch page is up and when it last changed."""
    t = now_ts()
    for ev in events:
        s, e = parse_time(ev.get("starts_at")), parse_time(ev.get("ends_at"))
        if s is None:
            continue
        e = e or s + 2 * 3600
        live = s <= t <= e
        state = "live" if live else ("upcoming" if t < s else "ended")
        rec = {"id": ev["id"], "state": state, "checked_at": None, "page_ok": None}
        near = s - 2 * 3600 <= t <= e
        if near or (t < s and s - t < 60 * 86400):
            es = st.setdefault(ev["id"], {})
            if t - es.get("last", 0) >= (300 if near else 3600):
                url = ev.get("watch_url") or ev.get("source_url")
                try:
                    changed, _ = f.get(url, as_json=False)
                    es.update({"last": t, "ok": True, "changed_at": iso(t) if changed else es.get("changed_at")})
                except Exception as ex:
                    es.update({"last": t, "ok": False, "error": str(ex)[:200]})
            rec.update({"checked_at": iso(es.get("last")), "page_ok": es.get("ok")})
        if state != "ended" or t - e < 86400:
            out_events.append(rec)


# ------------------------------------------------------------------------------------------------ main


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", required=True)
    ap.add_argument("--state", required=True)
    ap.add_argument("--known")
    ap.add_argument("--events")
    ap.add_argument("--out", help="directory for live files (server)")
    ap.add_argument("--signals", help="durable signals file (GitHub)")
    ap.add_argument("--only", choices=["status", "signals", "events"])
    ap.add_argument("--ignore-intervals", action="store_true")
    ap.add_argument("--budget", type=float, default=25.0, help="seconds after which no new request is started")
    ap.add_argument("--github-output")
    ap.add_argument("--report", help="JSON report of sources that could not be read (with --github-output)")
    a = ap.parse_args()

    start = now_ts()
    cfg = load_json(a.config, None)
    if not cfg:
        print("cannot read config %s" % a.config, file=sys.stderr)
        return 1
    ua = cfg.get("user_agent") or UA_DEFAULT
    state = load_json(a.state, {})
    state.setdefault("sources", {})
    providers = cfg.get("providers", {})
    for p in providers.values():
        p["_rx_ids"] = re.compile(p["ids"], re.I) if p.get("ids") else None
        p["_rx_names"] = re.compile(p["names"]) if p.get("names") else None

    known = set()
    kd = load_json(a.known, None) if a.known else None
    if isinstance(kd, dict):
        for m in kd.get("models", []):
            for n in [m.get("id"), m.get("name")] + list(m.get("aliases") or []):
                if n:
                    known.add(canon(n))
    elif isinstance(kd, list):
        known.update(canon(n) for n in kd if n)

    sig_path = a.signals or (os.path.join(os.path.dirname(os.path.abspath(a.state)), "signals.json") if a.out else None)
    sig_doc = load_json(sig_path, {"version": 1, "models": [], "posts": []}) if sig_path else {"models": [], "posts": []}
    content_before = json.dumps([sig_doc.get("models"), sig_doc.get("posts")], sort_keys=True)
    sig = Signals(sig_doc, known, providers)
    sig.global_seen = set()
    for s in state["sources"].values():
        sig.global_seen.update(s.get("seen", []))

    f = Fetcher(state, ua)
    tasks = []  # (host, fn)
    t0 = now_ts()

    def due(sid, every):
        s = state["sources"].setdefault(sid, {})
        if t0 < s.get("backoff_until", 0):
            return False
        return a.ignore_intervals or t0 - s.get("last", 0) >= every - 2

    def run(sid, every, fn):
        s = state["sources"][sid]
        if now_ts() - start > a.budget:
            return
        try:
            fn(s)
            s.update({"last": now_ts(), "fails": 0, "ok": True, "error": None})
            s.pop("backoff_until", None)
        except Exception as e:
            fails = s.get("fails", 0) + 1
            s.update({"last": now_ts(), "fails": fails, "ok": False, "error": str(e)[:300]})
            s["backoff_until"] = now_ts() + min(every * (2 ** fails), 6 * 3600)
            print("x %s: %s" % (sid, e), file=sys.stderr)

    status_sources = [] if a.only in ("signals", "events") else [s for s in cfg.get("status", []) if s.get("adapter") in STATUS_READERS]
    live_status = state.setdefault("status", {})
    for src in status_sources:
        sid = "status:" + src["id"]
        every = src.get("every") or STATUS_EVERY.get(src["adapter"], 120)
        if not due(sid, every):
            continue

        def job(s, src=src):
            incidents, comp, maint = STATUS_READERS[src["adapter"]](f, src)
            live_status[src["id"]] = {"state": state_of(incidents, comp, maint), "checked_at": iso(now_ts()),
                                      "incidents": [i for i in incidents if i["severity"] != "none"][:10]}

        host = src.get("host") or urllib.parse.urlsplit(src.get("status_page") or "https://x/").hostname
        tasks.append((host, sid, every, job))

    if a.only in (None, "signals"):
        for src in cfg.get("signals", []):
            if a.out and src.get("server") is False:
                continue
            sid = "signal:" + src["id"]
            every = src.get("every", 900)
            if not due(sid, every):
                continue

            def job(s, src=src):
                baseline = "seen" not in s
                read_signal_source(f, src, cfg, sig, s, baseline)

            tasks.append((urllib.parse.urlsplit(src["url"]).hostname, sid, every, job))

    by_host = {}
    for host, sid, every, job in tasks:
        by_host.setdefault(host, []).append((sid, every, job))

    def host_worker(items):
        for sid, every, job in items:
            run(sid, every, job)

    with ThreadPoolExecutor(max_workers=6) as ex:
        list(ex.map(host_worker, by_host.values()))

    events_out = []
    if a.events and a.only in (None, "events"):
        ev = load_json(a.events, {})
        check_events(f, ev.get("events", []), state.setdefault("events", {}), events_out)

    sig.prune()
    gen = iso(now_ts())
    if a.out:
        if a.only in (None, "status"):
            provs = []
            for src in cfg.get("status", []):
                if src.get("adapter") not in STATUS_READERS:
                    continue
                ls = live_status.get(src["id"])
                s = state["sources"].get("status:" + src["id"], {})
                provs.append({"id": src["id"], "name": src.get("name"), "status_page": src.get("status_page"),
                              "state": ls["state"] if ls else "unknown", "checked_at": ls["checked_at"] if ls else None,
                              "fetch_ok": s.get("ok"), "incidents": ls["incidents"] if ls else []})
            save_json(os.path.join(a.out, "status", "live.json"),
                      {"version": 1, "generated_at": gen, "note": "Read from each official status page every 1 to 5 minutes. Build-time data: /status/v1/incidents.json", "providers": provs}, compact=True)
        cut = now_ts() - 7 * 86400
        save_json(sig_path, sig_doc, compact=True)
        save_json(os.path.join(a.out, "news", "live.json"), {
            "version": 1, "generated_at": gen,
            "models": [m for m in sig_doc["models"] if (parse_time(m.get("first_seen")) or 0) >= cut],
            "posts": [p for p in sig_doc["posts"] if (parse_time(p.get("published_at")) or 0) >= cut][:60],
            "events": events_out,
        }, compact=True)
    elif sig_path and sig.changed:
        sig_doc["updated_at"] = gen
        save_json(sig_path, sig_doc)

    for p in providers.values():
        p.pop("_rx_ids", None)
        p.pop("_rx_names", None)
    state["updated_at"] = gen
    if not a.out:
        state.pop("robots", None)  # the durable copy in git keeps only what is needed to spot new ids
        state.pop("status", None)
    save_json(a.state, state, compact=bool(a.out))
    failed = [k for k, v in state["sources"].items() if v.get("ok") is False]
    print("%d tasks, %d failing (%s), signals changed: %s, %.1fs" % (len(tasks), len(failed), ", ".join(failed[:8]), sig.changed, now_ts() - start))
    if a.github_output:
        content = json.dumps([sig_doc.get("models"), sig_doc.get("posts")], sort_keys=True) != content_before
        errors = {k.split(":", 1)[1]: v.get("error") for k, v in state["sources"].items() if v.get("ok") is False}
        with open(a.github_output, "a") as fh:
            fh.write("changed=%d\ncontent=%d\nfailed=%s\n" % (1 if sig.changed else 0, 1 if content else 0, ",".join(sorted(errors))))
        if a.report:
            save_json(a.report, {"date": gen, "checked": len(tasks), "failed": [{"source": k, "error": v} for k, v in sorted(errors.items())]})
    return 0


if __name__ == "__main__":
    sys.exit(main())
