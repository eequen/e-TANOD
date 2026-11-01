# Geodata

Boundary reference files for Barangay Tabangao Ambulong, Batangas City.

The synthetic seed coordinates are only valid if every point lies inside the
barangay boundary. Any coordinate added to the synthetic data (households,
reports, map defaults) must pass a point-in-polygon check against the boundary
stored here before it is saved.

## Expected file

- `tabangao-ambulong.kml` — official barangay boundary (KML; GeoJSON or
  shapefile also accepted).

Until the boundary file is added here, do **not** generate new synthetic
coordinates: use only verified house points provided by the barangay/localizer.

## Validation rules

1. Every household/report coordinate must be strictly inside the polygon.
2. Extra points must be placed in inhabited areas only — never in the
   oil-tank farm (northwest) or the uninhabited forest.
3. The final audit re-extracts every coordinate from the seed files and runs
   them all through the point-in-polygon check; nothing is committed until all
   points pass.
