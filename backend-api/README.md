# Backend API (.NET 8)

The API provides health checks, Supabase Postgres-backed household and member data, and casualty report retrieval and submission.

## Run locally (Supabase)

```powershell
$env:SUPABASE_DB_URL = "Host=db.xxxxx.supabase.co;Port=5432;Database=postgres;Username=postgres;Password=paste-here;SSL Mode=Require;Trust Server Certificate=true;"
$env:Admin__TokenSecret = "long-random-32-chars-min"
dotnet run --project backend-api/backend-api.csproj --urls http://0.0.0.0:5123
```

Or use `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` instead of `SUPABASE_DB_URL`. The committed configuration contains a placeholder only; do not commit real passwords. See `database/supabase/README.md` for table + mock seed setup.

## API routes

In Development, Swagger UI is available at `http://localhost:5123/swagger`.

- `GET /api/health`
- `GET /api/households`
- `GET /api/members`
- `GET /api/members/{id}`
- `GET /api/reports`
- `GET /api/reports/{id}`
- `POST /api/reports`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/admin-login`
- `GET /api/admin/reports`
- `PATCH /api/admin/reports/{id}/status`
- `GET /api/admin/clusters`
- `GET /api/admin/clusters/{clusterId}`
- `PATCH /api/admin/clusters/{clusterId}/status`
- `GET /api/admin/census`
- `GET /api/admin/summary`
- `GET /api/admin/official-report`
- `POST /api/admin/situation-report`
- `GET /api/admin/broadcasts`
- `POST /api/admin/broadcasts`
- `POST /api/admin/broadcasts/preview`
- `POST /api/uploads/photo`

The dashboard origin defaults to `http://localhost:3000`. Configure `Cors:AllowedOrigins` in local or deployment settings for any other browser origin; do not use a wildcard for credentialed production traffic.

The API applies a per-client limit of 120 requests per minute. Configure forwarded headers before using a reverse proxy or public tunnel so client IPs and HTTPS scheme are handled correctly.

For a new Supabase database, run `database/supabase/001_schema.sql` then `database/supabase/002_seed.sql` once in the SQL Editor. Legacy MariaDB files under `database/schema/` are not used on this branch.

### AI situation report

`POST /api/admin/situation-report` (admin token required) gathers the same
figures as the official report — report totals, zone/disaster/priority
breakdowns, active clusters, recent report descriptions, census totals and
vulnerable-resident counts — posts that context to the FastAPI ai-service, and
returns its brief:

```json
{ "mode": "ai", "model": "openai/gpt-oss-120b", "brief": "...", "generatedAt": "...", "note": null }
```

- `mode: "ai"` — brief written by the configured language model.
- `mode: "fallback"` — deterministic data draft (no API key, or the model was
  unreachable); `note` explains why.

Configuration: `AiService:BaseUrl` (default `http://localhost:8000`, env
`AiService__BaseUrl`) points at the ai-service; start it with `./dev-ai.ps1`.
`Barangay:Name/City/Province` set the barangay shown in the prompt. If the
ai-service is not running the route answers `503` with instructions. Only
synthetic demo data is sent to third-party model endpoints — set `LLM_API_KEY`
in the ai-service, never in this repository.

Admin API routes require a bearer token from `/api/auth/admin-login`. Set `Admin__TokenSecret` to a long random value so issued tokens remain valid across API restarts. For a fresh demo database, the admin seed account has a placeholder password hash; run `python database/tools/make_admin_update.py` and execute its generated SQL locally to assign an official ID and password.

Resident auth remains prototype-level: the API does not issue tokens or authorize resident data routes. Photo uploads are unauthenticated and stored on the API host's local disk. Broadcasts are stored as `Queued`; no SMS/push delivery worker exists. Do not use real resident data or deploy publicly until authorization, upload validation, and durable storage are added.
