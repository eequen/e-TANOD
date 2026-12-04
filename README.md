# e-TANOD

**Every-home Tracking and Alert Network for Disaster Casualty Reporting**

A development-stage resident casualty-reporting and preparedness system for Barangay Tabangao Ambulong, Batangas City. The project uses synthetic data only. Do not deploy it publicly or use it with real resident data.

## How the system flows

```text
mobile-app (Expo)  ──┐
                     ├──►  backend-api (.NET 8)  ──►  PostgreSQL (database/supabase/)
admin-dashboard ─────┘              │
(Next.js)                           └──►  ai-service (FastAPI, port 8000)
```

- **Resident** registers or logs in through the mobile app, submits casualty reports with photos and incident locations, and follows report status. Reports can be saved offline and synced later.
- **Resident app** also provides household safe-status reporting, bulletins, broadcast safety zones, nearby evacuation centers, emergency contacts, and preparedness tools.
- **Admin** uses the dashboard to review reports, manage clusters and responders, view the map and household census, publish or schedule broadcasts, and prepare official reports. The dashboard also notifies admins about incoming reports.
- **backend-api** handles authentication, resident and admin APIs, report processing, clustering, push notifications, and protected photo access.
- **ai-service** generates situation briefs and broadcast drafts. If a configured language model is unavailable, it can return a labelled data draft instead.

Reports are clustered when they are within 50 meters and share the same disaster type and status category. Priority tags are supplied by the reporting client; they are not automatic triage.

## Run locally

```powershell
./dev-local.ps1   # backend (5123) + admin dashboard (3000) + mobile app
./dev-ai.ps1      # AI service (8000), needed for AI briefs and broadcast drafts
```

`dev-local.ps1` uses local PostgreSQL on `localhost:5432`, prompts for the database password, and sets up the schema and synthetic demo data on a fresh or empty database when `psql` is available. It also applies the feature migrations supported by the script and opens separate windows for the backend, dashboard, and mobile app.

For manual startup:

```powershell
# Backend (port 5123)
$env:SUPABASE_DB_URL = "Host=...;Port=5432;Database=...;Username=...;Password=...;SSL Mode=Require;Trust Server Certificate=true;"
$env:Admin__TokenSecret = "long-random-secret-stable-across-restarts"
dotnet run --project backend-api/backend-api.csproj --urls http://0.0.0.0:5123

# Admin dashboard (port 3000)
cd admin-dashboard
npm ci
$env:NEXT_PUBLIC_API_URL = "http://localhost:5123"
npm run dev

# Mobile app
cd mobile-app
npm ci
$env:EXPO_PUBLIC_API_URL = "http://localhost:5123"
npm start
```

For a physical phone, point `EXPO_PUBLIC_API_URL` at the computer’s LAN IP. For an Android emulator, use `http://10.0.2.2:5123`. The app can remember a working API address and retry its connection if the server is temporarily unreachable.

### Useful URLs

- API health: `http://localhost:5123/api/health`
- Swagger: `http://localhost:5123/swagger`
- Admin login: `http://localhost:3000/login`
- AI service health: `http://localhost:8000/health`

### Database

The active database is PostgreSQL, accessed through Npgsql. Schema and synthetic seed data live in `database/supabase/`:

1. `001_schema.sql` — tables and indexes
2. `002_seed.sql` — demo rows (**truncates and reloads; never run on data you want to keep**)
3. Additional one-time migrations cover broadcast lifecycle, zones, report severity and responders, seed data, push tokens, safe status, evacuation centers, and report-submission idempotency.

`dev-local.ps1` handles database setup for a fresh or empty local database where possible. For an existing database, inspect the schema and apply only the migrations it needs. The admin seed account uses a placeholder password until you run `python database/tools/make_admin_update.py` and execute the generated `UPDATE` statement. All bundled seed data is synthetic.

### AI service

The AI service is optional for the main app. Without `LLM_API_KEY`, AI features can return a data draft. To enable AI-written text, configure `LLM_API_KEY` and, if needed, `LLM_BASE_URL` and `LLM_MODEL` before starting `dev-ai.ps1`. Never commit API keys or other secrets.

When an external model is configured, aggregate report context may be sent to that provider. Resident identifiers and free-text report descriptions are excluded, and the dashboard asks an administrator to confirm before generation.

## Verify changes

```powershell
dotnet build backend-api/backend-api.csproj   # Backend
cd admin-dashboard
npm run build                                  # Dashboard + type check
cd mobile-app
npm run typecheck                              # Mobile
python -m compileall -q ai-service/app         # AI service
```

There is no automated test project; build and type-check results do not replace a manual smoke test.

## Project layout

| Folder | Stack | Purpose |
|---|---|---|
| `mobile-app/` | Expo SDK 57, React Native 0.86, React 19 | Resident app: reporting, report status, household safe status, maps, bulletins, evacuation centers, and preparedness tools |
| `admin-dashboard/` | Next.js 14, React 18, TypeScript | Admin app: reports, live map, clusters, census, responders, broadcasts, and official reports |
| `backend-api/` | ASP.NET Core .NET 8, EF Core, Npgsql | Resident/admin APIs, authentication, report processing, clustering, notifications, and protected photo access |
| `ai-service/` | Python, FastAPI | Situation briefs and broadcast drafts for the dashboard |
| `database/` | PostgreSQL SQL | Schema, synthetic seed data, migrations, and barangay boundary data |

## Current implementation limits

This is a development prototype, not a production emergency-response service. Resident registration matches census name and mobile number without OTP, so it does not independently verify identity. Photos are stored on the API host’s local disk. Push notifications use Expo; SMS is not implemented. Priority tags are client-supplied. Chatbot and SOS dispatch are not implemented. Use verified local emergency contacts and do not rely on the app as a substitute for official emergency services.
