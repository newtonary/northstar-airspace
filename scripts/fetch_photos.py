"""Download the Wikimedia Commons photos named in photos.list.json, resize to WebP and record author and licence.

usage: python -I scripts/fetch_photos.py <cache dir>
Writes public/photos/*.webp and src/data/photos.json. Waits as long as Wikimedia asks between requests. Finished files are kept
in the cache dir, so it can be stopped and run again.
"""
import html, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request
from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = {"User-Agent": "airspace-static-site-build/0.2"}
LIST = json.load(open(f"{ROOT}/scripts/photos.list.json"))
cache = sys.argv[1]
os.makedirs(cache, exist_ok=True)
os.makedirs(f"{ROOT}/public/photos", exist_ok=True)


def get(url):
    for i in range(12):
        try:
            data = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()
            time.sleep(3)
            return data
        except urllib.error.HTTPError as e:
            if e.code != 429:
                raise
            wait = max(int(e.headers.get("Retry-After") or 60), 15) * (1 + i / 2)
            print("asked to wait", e.headers.get("Retry-After"), flush=True)
            time.sleep(wait)
    raise RuntimeError("rate limited " + url)


def text(m, k):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", m.get(k, {}).get("value", "")))).strip()


names = list(LIST.items())
meta_f = f"{cache}/meta.json"
meta = json.load(open(meta_f)) if os.path.exists(meta_f) else {}
for i in range(0, len(names), 25):
    part = [n for _, n in names[i:i + 25] if n not in meta]
    if not part:
        continue
    q = urllib.parse.urlencode({"action": "query", "format": "json", "formatversion": 2, "prop": "imageinfo", "iiprop": "extmetadata|url|size",
                                "iiurlwidth": 1280, "titles": "|".join("File:" + n for n in part)})
    r = json.loads(get("https://commons.wikimedia.org/w/api.php?" + q))["query"]
    back = {x["to"]: x["from"] for x in r.get("normalized", [])}
    for p in r["pages"]:
        if "imageinfo" in p:
            meta[back.get(p["title"], p["title"])[5:]] = p["imageinfo"][0]
        else:
            print("MISSING", p["title"], flush=True)
    json.dump(meta, open(meta_f, "w"))

out = {}
for slug, name in names:
    try:
        info, f = meta[name], f"{cache}/{slug}.img"
        if not os.path.exists(f):
            data = get(info.get("thumburl") or info["url"])
            open(f, "wb").write(data)
        m = info["extmetadata"]
        im = ImageOps.exif_transpose(Image.open(f))
        icc = im.info.get("icc_profile")
        im = im.convert("RGB")
        im.thumbnail((1280, 960))
        im.save(f"{ROOT}/public/photos/{slug}.webp", quality=76, icc_profile=icc)
        out[slug] = {"file": name, "author": text(m, "Artist")[:90], "license": text(m, "LicenseShortName"), "licenseUrl": text(m, "LicenseUrl"), "w": im.width, "h": im.height}
        json.dump(out, open(f"{ROOT}/src/data/photos.json", "w"), indent=1, ensure_ascii=False)
        print(slug, out[slug]["license"], "|", out[slug]["author"][:60], im.size, flush=True)
    except Exception as e:
        print("FAIL", slug, repr(e), flush=True)
print("done", len(out), "of", len(names), flush=True)
