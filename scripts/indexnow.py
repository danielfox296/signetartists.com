#!/usr/bin/env python3
"""Tell IndexNow (Bing and others) which pages changed, from page-dates.json.

    python3 ../scripts/indexnow.py --baseline /tmp/live-page-dates.json [--dry-run]

Run in the built site. The build writes page-dates.json: each indexed page's
content hash and date. A page is sent when it is new, when its hash differs
from the baseline's (the live site's file, saved before the deploy), or when it
was in the baseline and is gone. With no baseline every page is sent.
"""

import json
import sys
import time
import urllib.request

SITE = "signetartists.com"
KEY = "54d6215e56b1e0da9b42f82791b125b0"
ENDPOINT = "https://api.indexnow.org/indexnow"
PAGES = "page-dates.json"
TRIES = 3


def changed_urls(new, old):
    """(urls, reason): the URLs to submit and a one-line why."""
    if not old:
        return sorted(new), f"no baseline to compare with, sending all {len(new)} pages"
    changed = [u for u, p in new.items() if (old.get(u) or {}).get("hash") != p["hash"]]
    gone = [u for u in old if u not in new]
    return sorted(changed + gone), f"{len(changed)} of {len(new)} pages new or changed, {len(gone)} removed"


def read(path):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError) as e:
        print(f"indexnow: {path} not read ({e.__class__.__name__})")
        return {}


def submit(urls):
    payload = {
        "host": SITE,
        "key": KEY,
        "keyLocation": f"https://{SITE}/{KEY}.txt",
        "urlList": urls,
    }
    for n in range(1, TRIES + 1):
        req = urllib.request.Request(
            ENDPOINT,
            data=json.dumps(payload).encode(),
            headers={"Content-Type": "application/json; charset=utf-8"},
        )
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                print(f"indexnow: submitted {len(urls)} URLs, HTTP {resp.status}")
                return
        except Exception as e:  # noqa: BLE001
            if n == TRIES:
                raise
            print(f"indexnow: try {n} failed ({e}), trying again")
            time.sleep(10 * n)


def main(argv):
    baseline_path, dry_run = None, False
    args = list(argv)
    while args:
        arg = args.pop(0)
        if arg == "--baseline" and args:
            baseline_path = args.pop(0)
        elif arg == "--dry-run":
            dry_run = True
        else:
            print(f"indexnow: unknown argument {arg!r} ignored", file=sys.stderr)

    new = read(PAGES)
    if not new:
        print("indexnow: no pages found, skipping")
        return
    urls, reason = changed_urls(new, read(baseline_path) if baseline_path else {})
    print(f"indexnow: {reason}")
    if not urls:
        return
    for url in urls:
        print(f"  {url}")
    if dry_run:
        print(f"indexnow: dry run, {len(urls)} URL(s), nothing sent")
        return
    submit(urls)


if __name__ == "__main__":
    try:
        main(sys.argv[1:])
    except Exception as e:  # noqa: BLE001
        print(f"::warning::indexnow: ping failed ({e}), deploy unaffected")
