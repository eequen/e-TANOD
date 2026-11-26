-- Census demo-household cleanup (live data edit; idempotent, coordinates untouched):
--  * Jeo Ong becomes the head of household 44; Faith and Alyzza Monique take
--    the Ong surname and live in that single household as his daughters.
--  * Zairen Rose Ilao joins Kent Patrick Ilao's household 43 as spouse.
--  * The "DEMO" label is dropped from the surviving demo addresses.
--  * Household 45 is dissolved once it is empty (no reports reference it).

BEGIN;

-- 1) Strip the DEMO label from the surviving demo addresses.
UPDATE households
SET address = replace(address, 'DEMO household', 'Household')
WHERE household_id IN (43, 44);

-- 2) New head for household 44: Jeo Ong.
INSERT INTO members (member_id, household_id, first_name, last_name, sex, age, birthdate, contact_number, relationship_to_head)
VALUES (176, 44, 'Jeo', 'Ong', 'M', 48, DATE '1978-03-15', '09931578590', 'Head')
ON CONFLICT (member_id) DO NOTHING;

UPDATE households SET head_of_family_id = 176 WHERE household_id = 44;

-- 3) Faith (174) and Alyzza Monique (175): surname Ong, members of household 44.
UPDATE members
SET last_name = 'Ong', relationship_to_head = 'Daughter'
WHERE member_id = 174;

UPDATE members
SET last_name = 'Ong', relationship_to_head = 'Daughter', household_id = 44
WHERE member_id = 175;

-- 4) Zairen Rose Ilao joins Kent Patrick Ilao's household 43.
INSERT INTO members (member_id, household_id, first_name, last_name, sex, age, birthdate, contact_number, relationship_to_head)
VALUES (177, 43, 'Zairen Rose', 'Ilao', 'F', 26, DATE '2000-04-18', '09931578591', 'Spouse')
ON CONFLICT (member_id) DO NOTHING;

-- 5) Recompute household sizes from the member list.
UPDATE households h
SET num_members = (SELECT count(*) FROM members m WHERE m.household_id = h.household_id)
WHERE h.household_id IN (43, 44);

-- 6) Dissolve the now-empty household 45 (nothing references it anymore).
DELETE FROM households
WHERE household_id = 45
  AND NOT EXISTS (SELECT 1 FROM members WHERE household_id = 45);

COMMIT;
