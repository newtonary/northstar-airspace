"""Download Wikimedia Commons photos, resize to WebP and record author and licence.

usage: python scripts/fetch_photos.py <cache dir>
Writes public/photos/*.webp and src/data/photos.json
"""
import html, io, json, os, re, sys, time, urllib.parse, urllib.request
from PIL import Image, ImageOps

UA = {"User-Agent": "airspace-static-site-build/0.1"}
LIST = json.load(open(os.path.join(os.path.dirname(__file__), "photos.list.json")))
cache = sys.argv[1]
os.makedirs(cache, exist_ok=True)
os.makedirs("public/photos", exist_ok=True)


def get(url):
    for i in range(6):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()
        except urllib.error.HTTPError as e:
            if e.code != 429:
                raise
            wait = int(e.headers.get("Retry-After") or 60)
            print("asked to wait", wait, flush=True)
            time.sleep(wait + 5)
    raise RuntimeError("rate limited " + url)


def strip(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", s))).strip()


out = {}
for slug, name in LIST.items():
    q = urllib.parse.quote(name.replace(" ", "_"))
    page_f, img_f = f"{cache}/{slug}.html", f"{cache}/{slug}.img"
    try:
        if not os.path.exists(page_f):
            data = get(f"https://commons.wikimedia.org/wiki/File:{q}")
            open(page_f, "wb").write(data)
            time.sleep(25)
        page = open(page_f, encoding="utf8").read()
        if not os.path.exists(img_f):
            m = re.search(r'https://upload\.wikimedia\.org/wikipedia/commons/thumb/[^"\s]+/1280px-[^"\s,]+', page)
            full = re.search(r'class="fullMedia".*?href="([^"]+)"', page, re.S)
            url = html.unescape(m.group(0) if m else full.group(1))
            data = get(url)
            open(img_f, "wb").write(data)
            time.sleep(25)
        lic = re.search(r'class="licensetpl_short"[^>]*>(.*?)<', page)
        licurl = re.search(r'class="licensetpl_link"[^>]*>(.*?)<', page)
        au = re.search(r'id="fileinfotpl_aut".*?<td[^>]*>(.*?)</td>', page, re.S)
        im = ImageOps.exif_transpose(Image.open(img_f))
        icc = im.info.get("icc_profile")
        im = im.convert("RGB")
        im.thumbnail((1280, 960))
        im.save(f"public/photos/{slug}.webp", quality=76, icc_profile=icc)
        u = strip(licurl.group(1)) if licurl else ""
        out[slug] = {"file": name, "author": strip(au.group(1))[:90] if au else "", "license": strip(lic.group(1)) if lic else "",
                     "licenseUrl": "https:" + u if u.startswith("//") else u, "w": im.width, "h": im.height}
        print(slug, out[slug]["license"], "|", out[slug]["author"][:60], im.size, flush=True)
    except Exception as e:
        print("FAIL", slug, repr(e), flush=True)
json.dump(out, open("src/data/photos.json", "w"), indent=1, ensure_ascii=False)
