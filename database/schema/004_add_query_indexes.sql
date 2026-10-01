-- Apply once to an older database that does not already have these indexes.
USE barangay_reporting;

CREATE INDEX idx_households_zone ON households (zone);
CREATE INDEX idx_members_household ON members (household_id);
CREATE INDEX idx_reports_account_created ON casualty_reports (account_id, created_at);
CREATE INDEX idx_reports_household_created ON casualty_reports (household_id, created_at);
CREATE INDEX idx_reports_status_created ON casualty_reports (status, created_at);
CREATE INDEX idx_reports_location ON casualty_reports (latitude, longitude);