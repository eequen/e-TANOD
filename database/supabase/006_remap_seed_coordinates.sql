-- Remap the OLD mock-data coordinates (seeded before the geodata work)
-- onto the point-in-polygon validated coordinates from 002_seed.sql.
-- Idempotent: only touches latitude/longitude; addresses, zones, statuses,
-- accounts and member data are left untouched. See database/geodata/README.md.
BEGIN;

UPDATE households h
SET latitude = v.latitude, longitude = v.longitude
FROM (VALUES
  (1, 13.718990::numeric, 121.075556::numeric),
  (2, 13.718632::numeric, 121.073919::numeric),
  (3, 13.718162::numeric, 121.073335::numeric),
  (4, 13.717905::numeric, 121.072949::numeric),
  (5, 13.717629::numeric, 121.074747::numeric),
  (6, 13.717381::numeric, 121.075048::numeric),
  (7, 13.716038::numeric, 121.080637::numeric),
  (8, 13.715366::numeric, 121.078699::numeric),
  (9, 13.714529::numeric, 121.079226::numeric),
  (10, 13.714134::numeric, 121.081343::numeric),
  (11, 13.718819::numeric, 121.075541::numeric),
  (12, 13.718850::numeric, 121.073633::numeric),
  (13, 13.718225::numeric, 121.073534::numeric),
  (14, 13.718063::numeric, 121.072861::numeric),
  (15, 13.717541::numeric, 121.075145::numeric),
  (16, 13.717242::numeric, 121.075136::numeric),
  (17, 13.715965::numeric, 121.080754::numeric),
  (18, 13.715408::numeric, 121.078960::numeric),
  (19, 13.714540::numeric, 121.078788::numeric),
  (20, 13.713758::numeric, 121.081172::numeric),
  (21, 13.719141::numeric, 121.075746::numeric),
  (22, 13.718481::numeric, 121.074042::numeric),
  (23, 13.718290::numeric, 121.073267::numeric),
  (24, 13.717642::numeric, 121.072974::numeric),
  (25, 13.717864::numeric, 121.074592::numeric),
  (26, 13.717158::numeric, 121.075250::numeric),
  (27, 13.715875::numeric, 121.080409::numeric),
  (28, 13.715652::numeric, 121.078886::numeric),
  (29, 13.714252::numeric, 121.079317::numeric),
  (30, 13.714201::numeric, 121.081092::numeric),
  (31, 13.719231::numeric, 121.075754::numeric),
  (32, 13.718353::numeric, 121.073999::numeric),
  (33, 13.717850::numeric, 121.073057::numeric),
  (34, 13.717773::numeric, 121.072914::numeric),
  (35, 13.717749::numeric, 121.074888::numeric),
  (36, 13.717199::numeric, 121.075052::numeric),
  (37, 13.715960::numeric, 121.080917::numeric),
  (38, 13.715386::numeric, 121.078504::numeric),
  (39, 13.714822::numeric, 121.079293::numeric),
  (40, 13.714489::numeric, 121.081553::numeric),
  (41, 13.719176::numeric, 121.075314::numeric),
  (42, 13.718819::numeric, 121.073580::numeric),
  (43, 13.718308::numeric, 121.073239::numeric),
  (44, 13.718320::numeric, 121.072943::numeric),
  (45, 13.717908::numeric, 121.074604::numeric)
) AS v(household_id, latitude, longitude)
WHERE h.household_id = v.household_id;

UPDATE casualty_reports r
SET latitude = v.latitude, longitude = v.longitude
FROM (VALUES
  (1, 13.719141::numeric, 121.075746::numeric),
  (2, 13.714134::numeric, 121.081343::numeric),
  (3, 13.717158::numeric, 121.075250::numeric),
  (4, 13.717905::numeric, 121.072949::numeric),
  (5, 13.717629::numeric, 121.074747::numeric),
  (6, 13.715875::numeric, 121.080409::numeric),
  (7, 13.715408::numeric, 121.078960::numeric),
  (8, 13.717850::numeric, 121.073057::numeric),
  (9, 13.718850::numeric, 121.073633::numeric),
  (10, 13.714540::numeric, 121.078788::numeric),
  (11, 13.718632::numeric, 121.073919::numeric),
  (12, 13.715965::numeric, 121.080754::numeric),
  (13, 13.716038::numeric, 121.080637::numeric),
  (14, 13.717773::numeric, 121.072914::numeric),
  (15, 13.718162::numeric, 121.073335::numeric),
  (16, 13.718063::numeric, 121.072861::numeric),
  (17, 13.717199::numeric, 121.075052::numeric),
  (18, 13.718481::numeric, 121.074042::numeric),
  (19, 13.715960::numeric, 121.080917::numeric),
  (20, 13.715386::numeric, 121.078504::numeric),
  (21, 13.714822::numeric, 121.079293::numeric),
  (22, 13.714489::numeric, 121.081553::numeric),
  (23, 13.719176::numeric, 121.075314::numeric),
  (24, 13.718819::numeric, 121.073580::numeric)
) AS v(report_id, latitude, longitude)
WHERE r.report_id = v.report_id;

-- Reports added after the seed (e.g. demo submissions) are snapped to their
-- household's validated coordinates so no stray marker falls outside.
UPDATE casualty_reports r
SET latitude = h.latitude, longitude = h.longitude
FROM households h
WHERE r.household_id = h.household_id
  AND NOT EXISTS (SELECT 1 FROM (VALUES
  (1),
  (2),
  (3),
  (4),
  (5),
  (6),
  (7),
  (8),
  (9),
  (10),
  (11),
  (12),
  (13),
  (14),
  (15),
  (16),
  (17),
  (18),
  (19),
  (20),
  (21),
  (22),
  (23),
  (24)
) AS s(report_id) WHERE s.report_id = r.report_id);

COMMIT;
