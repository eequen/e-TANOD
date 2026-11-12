-- Purok (zone) labels for households. Reports, census purok filters, the
-- situation brief, and purok-targeted broadcasts all read household.zone,
-- but the Supabase seed inserts NULL everywhere. Idempotent: only fills
-- households that are still unzoned, so re-running never overwrites edits.
-- Distribution mirrors the project report (sample reports across Purok 1-3).
UPDATE households
SET zone = 'Purok ' || (((household_id - 1) % 3) + 1)::text
WHERE zone IS NULL;
