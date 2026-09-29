-- One-time additive seed for the three placeholder residents.
-- Run only if household IDs 43-45 and member IDs 173-175 are unused.
-- These records are synthetic demo data, not verified census records.
USE barangay_reporting;

START TRANSACTION;

INSERT INTO households (household_id, address, zone, latitude, longitude, head_of_family_id, num_members) VALUES
(43, 'DEMO household A, Purok 1, Barangay Tabangao Ambulong, Batangas City', 'Purok 1', 13.760900, 121.058900, 173, 1),
(44, 'DEMO household B, Purok 2, Barangay Tabangao Ambulong, Batangas City', 'Purok 2', 13.762100, 121.061200, 174, 1),
(45, 'DEMO household C, Purok 3, Barangay Tabangao Ambulong, Batangas City', 'Purok 3', 13.763800, 121.063500, 175, 1);

INSERT INTO members (member_id, household_id, first_name, last_name, sex, age, birthdate, contact_number, relationship_to_head, is_senior_citizen, is_pwd) VALUES
(173, 43, 'Kent Patrick', 'Ilao', 'M', 28, '1998-06-14', '09931578588', 'Head', 0, 0),
(174, 44, 'Faith', 'Gonzales', 'F', 25, '2001-09-03', '09931578589', 'Head', 0, 0),
(175, 45, 'Alyzza Monique', 'Aragon', 'F', 25, '2000-12-12', '09931578587', 'Head', 0, 0);

COMMIT;