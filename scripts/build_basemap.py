"""Build public/map/gta.pmtiles from Overture Maps extracts (OpenStreetMap-derived, ODbL).

Inputs are the parquet files written by scripts/fetch_overture.py.
usage: python scripts/build_basemap.py <parquet dir> <work dir> <out.pmtiles>
"""
import json, subprocess, sys
import pyarrow.parquet as pq
from shapely import wkb
from shapely.geometry import box, mapping

src, work, out = sys.argv[1:4]
BOX = box(-80.75, 42.95, -78.55, 44.3)


def write(layer, rows):
    path = f"{work}/{layer}.geojsonl"
    n = 0
    with open(path, "w") as f:
        for geom, props, mz in rows:
            g = geom if BOX.covers(geom) else geom.intersection(BOX)
            if g.is_empty:
                continue
            f.write(json.dumps({"type": "Feature", "tippecanoe": {"minzoom": mz}, "properties": props,
                                "geometry": mapping(g)}, separators=(",", ":")) + "\n")
            n += 1
    print(layer, n)
    return path


def table(name):
    return pq.read_table(f"{src}/{name}.parquet").to_pylist()


def nm(r):
    return (r.get("names") or {}).get("primary")


ROAD = {"motorway": ("motorway", 5), "trunk": ("trunk", 7), "primary": ("primary", 8),
        "secondary": ("secondary", 9), "tertiary": ("tertiary", 10), "residential": ("street", 11)}


def roads():
    for r in table("segment"):
        k, mz = ROAD[r["class"]]
        if k == "motorway" and r["subclass"] == "link":
            k, mz = "link", 10
        yield wkb.loads(r["geometry"]), {"k": k}, mz


def water():
    for r in table("water"):
        g = wkb.loads(r["geometry"])
        if "Polygon" in g.geom_type:
            if r["class"] in ("swimming_pool", "wastewater", "sewage") or g.area < 2e-7:
                continue
            yield g, {"k": "area"}, 5 if g.area > 1e-3 else 9 if g.area > 1e-5 else 11
        elif r["class"] in ("river", "canal") and "Line" in g.geom_type:
            yield g, {"k": "line"}, 9


def aero():
    for r in table("infrastructure"):
        g = wkb.loads(r["geometry"])
        if r["class"] in ("runway", "taxiway", "taxilane", "apron"):
            yield g, {"k": r["class"], "p": int("Polygon" in g.geom_type)}, 9 if r["class"] == "runway" else 11
        elif "Polygon" in g.geom_type:
            yield g, {"k": "aerodrome", "p": 1}, 8


def green():
    for r in table("land_use"):
        if r["class"] not in ("park", "golf_course", "nature_reserve", "national_park", "state_park"):
            continue
        g = wkb.loads(r["geometry"])
        if "Polygon" in g.geom_type and g.area > 2e-6:
            yield g, {"k": "park"}, 8 if g.area > 2e-4 else 11


layers = {"roads": roads, "water": water, "aero": aero, "green": green}
args = []
for name, fn in layers.items():
    args += ["-L", f"{name}:{write(name, fn())}"]
subprocess.run(["tippecanoe", "-q", "-o", out, "--force", "-Z5", "-z12", "-P", "--simplification=4",
                "--drop-densest-as-needed", "--coalesce", "--reorder", "-x", "id", "-M", "350000",
                "-A", "© OpenStreetMap contributors, Overture Maps Foundation", *args], check=True)
