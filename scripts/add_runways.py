"""Add the longest open runway to public/world/airports.json, from OurAirports (public domain).

usage: python -I scripts/add_runways.py runways.csv
Column 9 becomes the length in feet: positive for a paved runway, negative when only unpaved ones exist, 0 when unknown.
"""
import csv, json, pathlib, re, sys

OUT = pathlib.Path(__file__).resolve().parent.parent / "public/world/airports.json"
HARD = re.compile(r"ASP|CON|PEM|BIT|TAR|PAV|MAC|HARD|^BRI", re.I)
best = {}
for r in csv.DictReader(open(sys.argv[1], encoding="utf-8")):
    if r["closed"] == "1" or not r["length_ft"].isdigit() or r["le_ident"].startswith("H"):
        continue
    n = int(r["length_ft"])
    if not 800 <= n <= 20000:
        continue
    k = (bool(HARD.search(r["surface"])), n)
    best[r["airport_ident"]] = max(best.get(r["airport_ident"], (False, 0)), k)
rows = json.loads(OUT.read_text())
got = 0
for a in rows:
    hard, n = best.get(a[0], (False, 0))
    a[9:] = [n if hard else -n]
    got += n > 0
OUT.write_text(json.dumps(rows, ensure_ascii=False, separators=(",", ":")))
print(got, "of", len(rows))
