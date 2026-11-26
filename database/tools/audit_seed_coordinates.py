"""Audit seed coordinates against the barangay boundary (ray casting).

Reads the KML polygon and the repo seed's household/report coordinates,
verifies every point is strictly inside, and emits the UPDATE SQL that
remaps the live (old) mock data onto these validated coordinates.
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
KML = ROOT / "database" / "geodata" / "tabangao_ambulong_boundary.kml"
SEED = ROOT / "database" / "supabase" / "002_seed.sql"
OUT = ROOT / "database" / "supabase" / "006_remap_seed_coordinates.sql"

# --- boundary polygon ------------------------------------------------------
kml = KML.read_text(encoding="utf-8")
blocks = re.findall(r"<coordinates>(.*?)</coordinates>", kml, re.S)
rings = []
for b in blocks:
    pts = [
        (float(lon), float(lat))
        for lon, lat in re.findall(r"(-?\d+\.\d+),(-?\d+\.\d+)", b)
    ]
    if len(pts) >= 4:
        rings.append(pts)
if not rings:
    sys.exit("no polygon ring found in KML")
ring = max(rings, key=len)
if ring[0] != ring[-1]:
    ring.append(ring[0])
print(f"boundary ring: {len(ring) - 1} vertices, {len(rings)} ring block(s)")


def inside(x: float, y: float, poly) -> bool:
    """Ray casting; returns True when (x, y) is strictly inside poly."""
    # exclude points sitting exactly on an edge
    for i in range(len(poly) - 1):
        x1, y1 = poly[i]
        x2, y2 = poly[i + 1]
        if min(x1, x2) <= x <= max(x1, x2) and min(y1, y2) <= y <= max(y1, y2):
            dx, dy = x2 - x1, y2 - y1
            if abs(dx * (y - y1) - dy * (x - x1)) < 1e-12:
                return False
    inside_flag = False
    j = len(poly) - 1
    for i in range(len(poly)):
        xi, yi = poly[i]
        xj, yj = poly[j]
        if (yi > y) != (yj > y):
            if x < (xj - xi) * (y - yi) / (yj - yi) + xi:
                inside_flag = not inside_flag
        j = i
    return inside_flag


# --- seed coordinates ------------------------------------------------------
seed = SEED.read_text(encoding="utf-8")
hh = re.findall(
    r"\((\d+), '(?:[^']*)', (?:NULL|'[^']*'), (-?\d+\.\d+), (-?\d+\.\d+),",
    seed,
)
rep = re.findall(
    r"\((\d+), \d+, \d+, '[^']*', '[^']*', '[^']*', (-?\d+\.\d+), (-?\d+\.\d+),",
    seed,
)
print(f"household coords in seed: {len(hh)}; report coords in seed: {len(rep)}")

failures = 0
for hid, lat, lon in hh:
    if not inside(float(lon), float(lat), ring):
        print(f"FAIL household {hid}: {lat},{lon}")
        failures += 1
for rid, lat, lon in rep:
    if not inside(float(lon), float(lat), ring):
        print(f"FAIL report {rid}: {lat},{lon}")
        failures += 1
print(f"point-in-polygon audit: {len(hh) + len(rep) - failures}/{len(hh) + len(rep)} inside")
if failures:
    sys.exit("audit failed - not writing SQL")

# --- emit UPDATE SQL -------------------------------------------------------
lines = [
    "-- Remap the OLD mock-data coordinates (seeded before the geodata work)",
    "-- onto the point-in-polygon validated coordinates from 002_seed.sql.",
    "-- Idempotent: only touches latitude/longitude; addresses, zones, statuses,",
    "-- accounts and member data are left untouched. See database/geodata/README.md.",
    "BEGIN;",
    "",
    "UPDATE households h",
    "SET latitude = v.latitude, longitude = v.longitude",
    "FROM (VALUES",
]
for i, (hid, lat, lon) in enumerate(hh):
    tail = "," if i < len(hh) - 1 else ""
    lines.append(f"  ({hid}, {lat}::numeric, {lon}::numeric){tail}")
lines += [
    ") AS v(household_id, latitude, longitude)",
    "WHERE h.household_id = v.household_id;",
    "",
    "UPDATE casualty_reports r",
    "SET latitude = v.latitude, longitude = v.longitude",
    "FROM (VALUES",
]
for i, (rid, lat, lon) in enumerate(rep):
    tail = "," if i < len(rep) - 1 else ""
    lines.append(f"  ({rid}, {lat}::numeric, {lon}::numeric){tail}")
lines += [
    ") AS v(report_id, latitude, longitude)",
    "WHERE r.report_id = v.report_id;",
    "",
    "-- Reports added after the seed (e.g. demo submissions) are snapped to their",
    "-- household's validated coordinates so no stray marker falls outside.",
    "UPDATE casualty_reports r",
    "SET latitude = h.latitude, longitude = h.longitude",
    "FROM households h",
    "WHERE r.household_id = h.household_id",
    "  AND NOT EXISTS (SELECT 1 FROM (VALUES",
]
for i, (rid, _lat, _lon) in enumerate(rep):
    tail = "," if i < len(rep) - 1 else ""
    lines.append(f"  ({rid}){tail}")
lines += [
    ") AS s(report_id) WHERE s.report_id = r.report_id);",
    "",
    "COMMIT;",
    "",
]
OUT.write_text("\n".join(lines), encoding="utf-8")
print(f"wrote {OUT}")
