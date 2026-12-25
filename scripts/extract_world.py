"""Stream one day of the adsb.lol archive (ODbL 1.0) and write a thinned path for every aircraft on Earth.

usage: python -I scripts/extract_world.py 2026-12-22 out.jsonl
Needs orjson and numpy. Reads several GB, stores none of it. Each output line is one aircraft:
{h, r, y, f (database flags), c (category), s: [[callsign, [[t, lat, lon, alt] ...]] ...], q: [[squawk, t0, t1, lat, lon, alt, callsign] ...]}
"""
import gzip, http.client, multiprocessing as mp, sys, tarfile, time, urllib.request
import numpy as np
import orjson

TOL = 1.6  # nautical miles between the thinned path and the real position at the same moment
GAP = 900  # seconds without a report before the path is broken
EMERGENCY = {"7500", "7600", "7700"}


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


def thin(p):
    """Douglas-Peucker against time: every dropped point must be close to where interpolation would put it."""
    a = np.array(p, dtype=float)
    k = 60 * np.cos(np.radians(a[:, 1].mean()))
    x = np.column_stack((a[:, 1] * 60, a[:, 2] * k, a[:, 3] / 1000))
    keep, st = {0, len(a) - 1}, [(0, len(a) - 1)]
    while st:
        i, j = st.pop()
        if j - i < 2:
            continue
        w = ((a[i + 1 : j, 0] - a[i, 0]) / max(1, a[j, 0] - a[i, 0]))[:, None]
        e = np.abs(x[i + 1 : j] - (x[i] + (x[j] - x[i]) * w))
        d = np.maximum(np.hypot(e[:, 0], e[:, 1]), e[:, 2])
        m = int(d.argmax())
        if d[m] > TOL:
            m += i + 1
            keep.add(m)
            st += [(i, m), (m, j)]
    return [p[i] for i in sorted(keep)]


def one(raw):
    try:
        d = orjson.loads(gzip.decompress(raw) if raw[:2] == b"\x1f\x8b" else raw)
    except Exception:
        return None
    base = d.get("timestamp", 0)
    day0 = base - base % 86400
    segs, pts, cs, cat, last, sq, events = [], [], "", "", -99, None, []

    def close():
        nonlocal pts
        if len(pts) > 2 and pts[-1][0] - pts[0][0] > 120:
            segs.append([cs, thin(pts)])
        pts = []

    for q in d.get("trace", []):
        t, lat, lon, alt = base - day0 + q[0], q[1], q[2], q[3]
        info = q[8] if len(q) > 8 and isinstance(q[8], dict) else None
        if info:
            c = (info.get("flight") or "").strip()
            cat = info.get("category") or cat
            s = info.get("squawk")
            if s in EMERGENCY:
                if sq and sq[0] == s and t - sq[2] < 600:
                    sq[2] = t
                else:
                    sq = [s, t, t, round(lat, 3), round(lon, 3), alt if isinstance(alt, (int, float)) else 0, c or cs]
                    events.append(sq)
            if c and c != cs:
                if cs:
                    close()
                cs = c
        if t - last > GAP:
            close()
        if alt == "ground" or lat is None:
            if pts:
                close()
            last = t
            continue
        if alt is None:
            alt = pts[-1][3] if pts else 0
        if not pts or t - pts[-1][0] >= 12:
            pts.append([round(t), round(lat, 4), round(lon, 4), alt])
        last = t
    close()
    if not segs and not events:
        return None
    return orjson.dumps({"h": d.get("icao"), "r": d.get("r") or "", "y": d.get("t") or "", "f": d.get("dbFlags", 0), "c": cat, "s": segs, "q": events})


def files(day, only=None):
    """Raw trace files of a day, or just those of the aircraft in `only`."""
    tag = f"v{day.replace('-', '.')}-planes-readsb-prod-0"
    base = f"https://github.com/adsblol/globe_history_{day[:4]}/releases/download/{tag}/{tag}.tar."
    with tarfile.open(fileobj=Parts([base + "aa", base + "ab"]), mode="r|") as tar:
        for m in tar:
            if m.isfile() and "trace_full_" in m.name and (only is None or m.name[-11:-5] in only):
                yield tar.extractfile(m).read()


def main(day, out):
    n = k = 0
    with open(out, "wb") as f, mp.Pool() as pool:
        for r in pool.imap_unordered(one, files(day), chunksize=16):
            n += 1
            if r:
                k += 1
                f.write(r + b"\n")
            if n % 5000 == 0:
                print(n, k, flush=True)
    print("done", n, k)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
