# Geodata

Boundary reference files for Barangay Tabangao Ambulong, Batangas City.

The synthetic seed coordinates are only valid if every point lies inside the
barangay boundary. Any coordinate added to the synthetic data (households,
reports, map defaults) must pass a point-in-polygon check against the boundary
stored here before it is saved.

## Boundary file

- `tabangao_ambulong_boundary.kml` — barangay boundary traced from a
  user-provided outline and georeferenced with 4 control points (approximate
  accuracy: tens of meters; not an official survey boundary). Single closed
  polygon, no holes.

## Validation rules

1. Every household/report coordinate must be strictly inside the polygon.
2. Extra points must be placed in inhabited areas only — never in the
   oil-tank farm (northwest) or the uninhabited forest.
3. The final audit re-extracts every coordinate from the seed files and runs
   them all through the point-in-polygon check; nothing is committed until all
   points pass.

## Note on the seed coordinates

Households 1–10 use real house locations inside the barangay (provided by the
barangay/localizer for the demo); the remaining households are small generated
offsets (15–50 m) around them, each point-in-polygon validated. Names,
addresses and phone numbers in the seed remain synthetic. Because the
coordinates are real-world points, do not publish this repository publicly.
