# Family Headcount: Call + Safe Status + Head Verification

## Overview
- One head per household (from `households.head_of_family_id`)
- Everyone can call every member with a contact number
- Everyone can mark themselves safe/unsafe (server-persisted, not AsyncStorage)
- Head can verify a member's self-report → shows "Verified by head" badge
- Head can also set a member's status on their behalf (members without accounts)

## Steps

### 1. Database
- [x] `member_safe_status` table added to `001_schema.sql` (fresh installs)
- [x] `database/supabase/009_member_safe_status.sql` (idempotent, existing DBs)
- [x] `009` added to the `dev-local.ps1` incremental migration list

### 2. Backend
- [x] `MemberSafeStatus` entity + `AppDbContext` mapping
- [x] `IsHead` on `HouseholdMemberDto` (computed from `households.head_of_family_id`)
- [x] `MemberSafeStatusDto`, `SafeStatusUpdate`, `VerifyStatusRequest`
- [x] `GET  /api/members/safe-status?householdId=` — household statuses
- [x] `POST /api/members/{id}/safe-status` — self-mark, or head marks a member
- [x] `PUT  /api/members/{id}/safe-status/verify` — head verifies/un-verifies

Authorization rules:
- self-mark only allowed for the signed-in member's own `member_id`
- head-mark allowed only for the head of that member's household
- verify allowed only for the head of that member's household
- a new self-report clears any earlier head verification; a head-set status counts as verified

### 3. Mobile
- [x] `isHead` on `HouseholdMember`, `MemberSafeStatus` type
- [x] `membersApi.safeStatus` / `setSafeStatus` / `verifySafeStatus`
- [x] `FamilyHeadcountScreen`: call button for every member with a number,
      self safe toggle, head verify button, head mark-on-behalf button,
      "Verified by head" badge, Safe/Unsafe/Not marked pills, head label
- [x] AsyncStorage safe-status storage removed

### 4. Verify
- [x] `dotnet build backend-api/backend-api.csproj` — succeeded, 0 warnings/errors
- [x] `cd mobile-app && npm run typecheck` — passed
- [ ] Runtime smoke test (needs local `DB_PASSWORD` / live Supabase; not available here)
- [ ] Run `009_member_safe_status.sql` on the live Supabase database
