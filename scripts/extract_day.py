"""Stream one day of the adsb.lol archive (ODbL 1.0) and keep only aircraft that
came low over the Toronto-Hamilton area.

usage: python -I scripts/extract_day.py 2026-12-22 out.jsonl
Source: https://github.com/adsblol/globe_history_2026 (daily releases)
Nothing is stored except the points inside the GTA box.
"""
import gzip, http.client, json, sys, tarfile, time, urllib.request

BOX = (42.95, 44.15, -80.6, -78.7)  # lat min, lat max, lon min, lon max


class Parts:
    """Concatenate split release assets into one stream, resuming after dropped connections."""

    def __init__(self, urls):
        self.urls, self.i, self.pos, self.cur, self.fails = list(urls), 0, 0, None, 0

    def read(self, n=-1):
        while self.i < len(self.urls):
            try:
                if self.cur is None:
                    req = urllib.request.Request(self.urls[self.i], headers={"Range": f"bytes={self.pos}-"})
                    self.cur = urllib.request.urlopen(req, timeout=60)
                    self.size = self.pos + int(self.cur.headers["Content-Length"])
                b = self.cur.read(n)
                if not b and self.pos < self.size:
                    raise ConnectionError("short read")
            except (OSError, http.client.HTTPException) as e:
                self.cur, self.fails = None, self.fails + 1
                if self.fails > 50:
                    raise
                print("resuming after", repr(e), "at", self.pos, flush=True)
                time.sleep(2)
                continue
            if b:
                self.pos += len(b)
                return b
            self.cur, self.pos, self.i = None, 0, self.i + 1
        return b""


def main(day, out):
    tag = f"v{day.replace('-', '.')}-planes-readsb-prod-0"
    base = f"https://github.com/adsblol/globe_history_{day[:4]}/releases/download/{tag}/{tag}.tar."
    kept = seen = 0
    with open(out, "w") as f, tarfile.open(fileobj=Parts([base + "aa", base + "ab"]), mode="r|") as tar:
        for m in tar:
            if not m.isfile() or "trace_full_" not in m.name:
                continue
            seen += 1
            raw = tar.extractfile(m).read()
            try:
                d = json.loads(gzip.decompress(raw) if raw[:2] == b"\x1f\x8b" else raw)
            except Exception:
                continue
            pts = [p for p in d.get("trace", []) if BOX[0] < p[1] < BOX[1] and BOX[2] < p[2] < BOX[3]]
            if len(pts) < 5:
                continue
            kept += 1
            json.dump({"hex": d.get("icao"), "r": d.get("r"), "t": d.get("t"), "desc": d.get("desc"),
                       "ts": d.get("timestamp"), "trace": pts}, f, separators=(",", ":"))
            f.write("\n")
            if kept % 200 == 0:
                print(seen, kept, m.name, flush=True)
    print("done", seen, kept)


main(sys.argv[1], sys.argv[2])
