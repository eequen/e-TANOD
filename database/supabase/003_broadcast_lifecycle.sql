-- Broadcast delivery lifecycle: scheduled publishing and sent timestamps.
-- Idempotent: dev-local.ps1 runs this on every start; safe on fresh and existing
-- databases. The one-time backfill only runs when the columns are first added.

do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'broadcasts' and column_name = 'scheduled_at'
  ) then
    alter table broadcasts add column scheduled_at timestamptz;
    alter table broadcasts add column sent_at timestamptz;
    create index if not exists idx_broadcasts_status_scheduled on broadcasts (status, scheduled_at);

    -- Records created before this change were already visible in the resident
    -- feed, so keep them visible by marking them sent at creation time.
    update broadcasts set status = 'Sent', sent_at = created_at where status = 'Queued';
  end if;
end $$;
