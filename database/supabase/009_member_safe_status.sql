-- Family headcount safety flags: a resident marks themselves safe/unsafe and
-- the family head verifies that report ("Verified by head" badge in the app).
-- Idempotent: safe to re-run on fresh and existing databases.

CREATE TABLE IF NOT EXISTS member_safe_status (
    member_id integer primary key references members (member_id) on delete cascade,
    is_safe boolean not null default false,
    marked_at timestamptz,
    marked_by_self boolean not null default true,
    verified_by_head boolean not null default false,
    verified_at timestamptz,
    verified_by_member_id integer references members (member_id) on delete set null
);
