# Supabase Postgres (live mock DB)

Mock/synthetic data only. No real census data.

## 1. Create project
Supabase > New project > copy `Project URL` + `postgres` DB password.
Get connection string: Project Settings > Database > Connection string > .NET / URI.
Format: `Host=db.xxxxx.supabase.co;Port=5432;Database=postgres;Username=postgres;Password=YOUR-MOCK-PASSWORD;SSL Mode=Require;Trust Server Certificate=true;`

## 2. Create tables + seed (once)
Supabase > SQL Editor > run in order:
1. `database/supabase/001_schema.sql`
2. `database/supabase/002_seed.sql`
3. Set demo admin: run locally `python database/tools/make_admin_update.py`, paste printed `UPDATE accounts...` into SQL Editor and run.

Verify: `select count(*) from households where address like '%Tabangao Ambulong%';` should be 45. `select * from households where address like '%Naga%'` should be 0 rows.

## 3. Run API against Supabase (each mate, no local MariaDB)
```powershell
$env:SUPABASE_DB_URL="Host=db.xxxxx.supabase.co;Port=5432;Database=postgres;Username=postgres;Password=PASTE-HERE;SSL Mode=Require;Trust Server Certificate=true;"
$env:Admin__TokenSecret="long-random-32-chars-min-shared-privately"
dotnet run --project backend-api/backend-api.csproj --urls http://0.0.0.0:5123
```
Never commit the URL/password. Share privately.

Photos still on API host local disk (`backend-api/uploads/`). Broadcasts stay `Queued` mock.
