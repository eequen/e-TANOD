-- Apply once to databases created before disaster_type was added to casualty_reports.
USE barangay_reporting;

ALTER TABLE casualty_reports
    ADD COLUMN disaster_type VARCHAR(30) NULL AFTER household_id;