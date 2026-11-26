# AGENTS.md

Instructions for AI coding agents working in this repository.

## Project snapshot

e-TANOD is a development-stage barangay casualty-reporting system for
Barangay Tabangao Ambulong, Batangas City. It contains:

| Path | Stack | Purpose |
|---|---|---|
| `mobile-app/` | Expo SDK 57, React Native 0.86, React 19 | Resident registration/login, casualty reports, household view, preparedness tools, maps |
| `admin-dashboard/` | Next.js 14 App Router, React 18, TypeScript | Admin login, live map, reports, clusters, census, broadcasts, print-ready official reports |
| `backend-api/` | ASP.NET Core .NET 8, EF Core, Npgsql | Resident/admin APIs, authentication, report clustering, local photo uploads |
| `database/` | PostgreSQL/Supabase SQL | Schema, synthetic seed data, admin password tool |
| `ai-service/` | FastAPI | AI text service (port 8000): situation briefs and compose-alert drafts, called by the backend for `POST /api/admin/situation-report` and `POST /api/admin/broadcasts/draft` |
| `docs/` | Markdown, HTML, PDF | Class report, presentation deck, speaker guide |

This is a Windows/PowerShell workspace. Prefer the existing scripts and
commands below over inventing a new dev workflow.

## Source-of-truth notes

- **The current runtime database is PostgreSQL/Supabase**, accessed through
  Npgsql. Use `database/supabase/001_schema.sql` and
  `database/supabase/002_seed.sql` for a fresh database.
- The MariaDB files under `database/schema/` are legacy and are **not** used by
  the current backend. Some older README text still mentions MariaDB; trust the
  .NET/Npgsql code and `database/supabase/` instead.
- There are no EF Core migrations in use. If you change a table, update the SQL
  schema **and** `backend-api/Data/AppDbContext.cs` / the matching model.
- `database/supabase/002_seed.sql` starts with `TRUNCATE ... RESTART IDENTITY`.
  Never run it on a database whose data you want to keep.
- `database/schema/seed_data.sql` is destructive: it drops and recreates tables.
  Do not run it unless the user explicitly asks for a disposable reset.
- All seed data is synthetic. Never add real resident names, phone numbers,
  addresses, or coordinates.

## Run locally

### Recommended: one script

From the repository root:

```powershell
./dev-local.ps1
```

This checks the toolchain, uses local PostgreSQL on `localhost:5432`, prompts
for the local DB password, applies the schema and demo seed automatically on a
fresh or empty database (when `psql` is available), optionally sets the admin
account, and opens three windows: backend, dashboard, and mobile.

Use `./dev.ps1` instead when connecting to a shared Supabase database.

### Manual startup

Backend API (port `5123`):

```powershell
$env:SUPABASE_DB_URL = "Host=...;Port=5432;Database=postgres;Username=...;Password=...;SSL Mode=Require;Trust Server Certificate=true;"
$env:Admin__TokenSecret = "long-random-secret-stable-across-restarts"
dotnet run --project backend-api/backend-api.csproj --urls http://0.0.0.0:5123
```

Alternatively set `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and
`DB_PASSWORD`. Do not commit real connection strings or secrets.

Admin dashboard (port `3000`):

```powershell
cd admin-dashboard
npm ci
$env:NEXT_PUBLIC_API_URL = "http://localhost:5123"
npm run dev
```

Mobile app (Expo/Metro):

```powershell
cd mobile-app
npm ci
$env:EXPO_PUBLIC_API_URL = "http://localhost:5123"
npm start
```

For a physical phone, set `EXPO_PUBLIC_API_URL` to the computer's LAN IP, not
`localhost`. For the Android emulator, use `http://10.0.2.2:5123`. The app
resolves the API URL at runtime instead of trusting the bundle: it probes
`/api/health` across candidates (last-known-working URL stored on the device →
`EXPO_PUBLIC_API_URL` → the Metro host from `Constants.expoConfig.hostUri` →
platform defaults), remembers the first URL that answers, and re-probes with
one automatic retry when a request cannot reach the server. Once a device
connects successfully, later Metro restarts without the env var keep working.
`dev-local.ps1` runs the backend in an
auto-restart loop and self-repairs the Windows Firewall rule for port 5123
(one UAC prompt) so phones on any network profile can connect.

AI text service (port `8000`; required for Official Reports →
**Generate AI brief** and Broadcast → **Generate with AI**):

```powershell
./dev-ai.ps1
```

The script creates `ai-service/.venv` on first run. Without `LLM_API_KEY` it
answers with a data draft and says so in `note`; set a free-tier key for
AI-written text (see `ai-service/README.md`; never commit the key).

### Database and admin setup

`./dev-local.ps1` handles steps 1–2 automatically when the database is fresh
or empty (it never reseeds a database that already has households). The manual
sequence, for reference or for a shared server:

1. `database/supabase/001_schema.sql`
2. `database/supabase/002_seed.sql` (truncates and reloads demo rows)
3. `python database/tools/make_admin_update.py`, then execute the generated
   `UPDATE` in the same database.

The admin seed account uses a placeholder password until step 3. Residents
register through the mobile app; seed resident accounts are placeholders.

### Useful URLs

- API health: `http://localhost:5123/api/health`
- Swagger: `http://localhost:5123/swagger`
- Admin login: `http://localhost:3000/login`
- AI service health: `http://localhost:8000/health`
- Expo: the QR code / `W` for web in the Metro terminal

## Build and verify

There is no automated test project. Verify changes with builds and a manual
smoke test.

```powershell
# Backend
dotnet build backend-api/backend-api.csproj

# Admin dashboard (includes Next.js type checking)
cd admin-dashboard
npm run build

# Mobile
cd mobile-app
npm run typecheck

# AI service (Python syntax check)
python -m compileall -q ai-service/app
```

Minimum smoke test after a functional change:

1. `GET /api/health` returns success.
2. Admin can sign in and load reports/clusters.
3. Resident can register or log in and submit a report with a photo.
4. The new report appears in the dashboard and, if location/type overlap, in a
   cluster.
5. With `./dev-ai.ps1` running, Official Reports → **Generate AI brief**
   returns a paragraph-and-bullets situation report (AI-written when
   `LLM_API_KEY` is set, otherwise the data draft); with the service stopped
   it shows the 503 instruction message.
6. With `./dev-ai.ps1` running, Broadcast → Compose → **Generate with AI**
   fills an editable title and message for the selected zone; with the service
   stopped it shows the 503 instruction message.

Do not claim tests passed unless you actually ran them. If a check is
impossible in the current environment, say so.

## Architecture and conventions

### Backend (`backend-api/`)

- Controllers live in `Controllers/`; EF models in `Models/`; services in
  `Services/`; the EF context is `Data/AppDbContext.cs`.
- Use file-scoped namespaces and nullable reference types (`Nullable` is
  enabled).
- Admin-only endpoints use `[AdminAuthorize]` from `Filters/`. Resident data
  endpoints require the expiring bearer token issued at registration/login and
  scope reads and writes to the authenticated resident and household.
- Admin tokens are custom HMAC tokens from `AdminTokenService`, valid for 8
  hours. A stable `Admin__TokenSecret` is required or sessions reset on API
  restart.
- API-wide rate limit: 120 requests/minute per client IP.
- Report statuses: `Submitted`, `Verified`, `Resolved`, `Rejected`. Reports
  whose incident coordinates fall outside the barangay boundary
  (`Barangay:Boundary` in `appsettings.json`, sourced from
  `database/geodata/tabangao_ambulong_boundary.kml`) are set to `Rejected`
  automatically at creation — admins do not review them.
- Priority tags: `Red`, `Orange`, `Green`. Priority is currently supplied by the
  client and defaults to `Green`; do not describe it as automatic triage.
- Disaster types: `Fire`, `Typhoon`, `Landslide`, `Flood`.
- Each report stores the reporter's `householdId` plus incident `latitude`/
  `longitude`. The mobile app asks per report whether the incident is at the
  resident's household (household coordinates, usable from anywhere) or at the
  resident's live GPS position (reporting from the scene).
- `ClusterService` groups reports within **50 meters** and only when disaster
  types match **and** both reports are in the same status category — open
  (`Submitted`/`Verified`) reports are never grouped with `Resolved`/`Rejected`
  ones, so a new report near an already-resolved one forms its own cluster.
  It uses union-find; cluster IDs are `C-{smallestReportId:D3}`. Cluster
  lookups go through `ClusterService.FindByClusterId`: when a status change
  merges a cluster under a smaller neighbour's id (renaming it), the
  addressed report's current group is returned so open pages and old links
  keep working, and the dashboard follows the rename.
- Photos are written under `backend-api/uploads/` and served through the
  authenticated `/api/uploads/{fileName}` endpoint only when linked to a report
  the signed-in resident owns or an admin can access. The directory is gitignored.

### Admin dashboard (`admin-dashboard/`)

- Next.js App Router. Authenticated pages live in `app/(dashboard)/` and are
  wrapped by `components/AuthGate.tsx`.
- Styling is global CSS in `app/globals.css`, not Tailwind. Reuse existing
  classes such as `page-header`, `shell`, `card`, `table`, and `doc`.
- Icons come from `lucide-react`.
- API calls and admin session storage are in `lib/api.ts`. The session is kept
  in `sessionStorage` under `etanod.admin.session`.
- The dashboard sends `Authorization: Bearer <token>` automatically. A 401
  clears the session and redirects to `/login`.
- New API fields should be reflected in `lib/types.ts` and the relevant page.
- `npm run build` is the main verification step; there is no lint script.

### Mobile app (`mobile-app/`)

- Entry point: `App.tsx`; navigation: `src/navigation/RootNavigator.tsx`.
- Use the shared components instead of raw primitives where possible:
  `Txt`, `Button`, `ScreenHeader`, `ResidentBottomBar`, `ErrorBanner`,
  `BrandLogo`.
- Use `colors` and `fonts` from `src/theme.ts`; avoid new hardcoded palette
  values.
- Use `useSafeAreaInsets` for screens with custom headers/footers.
- API client and TypeScript response types are in `src/services/api.ts`.
- Resident sessions use expiring API bearer tokens. On iOS/Android, opting into
  persistent sign-in stores the session with Expo SecureStore; otherwise it
  remains in memory. Browser sessions are memory-only and never use web storage.
- Run `npm run typecheck` after TypeScript changes. There is no mobile test
  suite.

### AI service (`ai-service/`)

- FastAPI service on port 8000, started with `./dev-ai.ps1`. The backend posts
  the situation context to `POST /brief` and the compose-alert target to
  `POST /broadcast` (`AiBriefService` in `backend-api/Services/`); the
  dashboard never calls it directly.
- `app/llm.py` holds the OpenAI-compatible client (`LLM_API_KEY`,
  `LLM_BASE_URL`, `LLM_MODEL`); `app/brief.py` and `app/broadcast.py` hold each
  prompt and its deterministic data-draft fallback. `app/schemas.py` mirrors the
  backend's `SituationContext`/`BroadcastContext` with camelCase aliases —
  change both sides together.
- A failed or missing model must fall back to the data draft, never an error;
  the dashboard surfaces `note` when the draft is used, and the pre-generation
  confirm discloses the AI provider.
- The runtime needs only `fastapi` + `uvicorn` (installed into
  `ai-service/.venv` by `dev-ai.ps1`). Do not describe DBSCAN/chatbot features
  as implemented; `app/services/clustering.py` is still a placeholder.

## Branding

The e-TANOD logo is implemented in the app UI only:

- `assets/etanod png.png` — original uploaded source.
- `admin-dashboard/public/logos/etanod-wordmark.png` — white/light wordmark for
  dark backgrounds.
- `admin-dashboard/public/logos/etanod-wordmark-ink.png` — maroon wordmark for
  light backgrounds.
- `admin-dashboard/public/logos/etanod-logo-ink.png` — full logo with tagline.
- `mobile-app/assets/etanod-wordmark.png` and
  `mobile-app/assets/etanod-wordmark-ink.png` — mobile variants.
- `admin-dashboard/components/Logo.tsx` and
  `mobile-app/src/components/BrandLogo.tsx` select the correct variant.

Preserve the logo aspect ratio; never stretch it. Use the light wordmark on
maroon/dark surfaces and the ink wordmark on cream/white surfaces. The current
project direction is to keep the class deck/report unbranded; do not add the
logo to `docs/` unless the user asks.

## Data safety and security

- This project is **not production-ready**. Do not deploy it publicly or use
  real resident data.
- Resident registration still matches census name + mobile number without OTP,
  so the prototype does not independently verify identity. Resident data APIs
  require account-scoped bearer authorization; photo uploads and reads require
  authorization and photos are not served as public static files.
- Broadcasts are published to the in-app `GET /api/broadcasts` feed and pushed
  to resident devices through Expo's push service (no API key involved). Push
  covers published bulletins, responder assignments, and report status changes;
  there is no SMS delivery. Alert preferences are stored per device in the
  mobile app.
- Chatbot/SOS dispatch are not implemented.
- Never commit `.env` files, connection strings, passwords, admin hashes, or
  generated admin `UPDATE` statements.
- Do not weaken CORS or add wildcard origins for convenience.
- Treat `backend-api/uploads/` and other generated output as disposable.
- Situation-report generation excludes resident identifiers and free-text
  report descriptions before sending context to the configured AI provider.

## Change checklist

Before finishing a change:

1. Keep runtime behavior honest with the current implementation limits.
2. Update every layer when a field or contract changes: SQL schema, EF model/
   `AppDbContext`, API DTO/controller, dashboard types/UI, mobile types/UI.
3. Run the relevant build/typecheck commands.
4. Check `git diff` for secrets and accidental edits to generated folders.
5. If the relevant checks pass and the diff looks clean, **commit the changes**
   with a concise message. If anything is broken, unverified, or contains
   secrets, leave the work uncommitted and tell the user what is wrong.

Generated or vendor directories to avoid editing: `node_modules/`, `.next/`,
`dist/`, `.expo/`, `bin/`, `obj/`, and `backend-api/uploads/`.
