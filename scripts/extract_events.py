"""Pull the full-detail tracks behind the emergency codes of a recorded day out of the adsb.lol archive (ODbL 1.0).

usage: python -I scripts/extract_events.py public/world/2026-12-22 (needs its summary.json; writes events.json beside it)
Streams the whole archive and keeps only the listed aircraft, from 25 min before the code to 45 min after it.
"""
import importlib.util, json, pathlib, sys

HERE = pathlib.Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("extract_world", HERE / "extract_world.py")
W = importlib.util.module_from_spec(spec)
spec.loader.exec_module(W)

BEFORE, AFTER = 1500, 2700


def main():
    out = pathlib.Path(sys.argv[1])
    s = json.loads((out / "summary.json").read_text())
    want = {e["hex"] for e in s["events"]}
    raw = {}
    for b in W.files(s["day"], want):
        d = json.loads(W.gzip.decompress(b) if b[:2] == b"\x1f\x8b" else b)
        raw[d["icao"]] = d
        print(d["icao"], len(d["trace"]), flush=True)
        if len(raw) == len(want):
            break
    res = []
    for e in s["events"]:
        d = raw.get(e["hex"])
        if not d:
            continue
        pts = []
        for p in d["trace"]:
            t = d["timestamp"] + p[0] - s["d0"]
            if e["t0"] - BEFORE <= t <= e["t1"] + AFTER and p[1] is not None:
                g = p[3] == "ground"
                # time, lat, lon, altitude ft, ground speed kt, track, vertical rate ft/min
                pts.append([round(t), round(p[1], 5), round(p[2], 5), 0 if g else p[3], p[4], p[5], p[7]])
        keep = pts[:1] + [b for a, b in zip(pts, pts[1:]) if b[0] > a[0]]
        res.append({**e, "p": keep})
        print(e["code"], e["cs"], len(keep), flush=True)
    (out / "events.json").write_text(json.dumps(res, separators=(",", ":")))


if __name__ == "__main__":
    main()
