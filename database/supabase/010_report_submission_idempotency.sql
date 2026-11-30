-- Safe to apply to an existing database; supports retrying queued mobile reports
-- without creating duplicate casualty_reports rows.
alter table casualty_reports add column if not exists client_submission_id uuid;
create unique index if not exists ux_reports_client_submission_id
    on casualty_reports (client_submission_id) where client_submission_id is not null;
