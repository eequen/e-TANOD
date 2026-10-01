# Backend API (.NET 8)

The API provides health checks, MariaDB-backed household and member data, and casualty report retrieval and submission.

## Run locally

Set the database password in the current terminal session before starting the API:

```powershell
$env:DB_PASSWORD = "your-local-password"
dotnet run --project backend-api/backend-api.csproj --urls http://0.0.0.0:5123
```

Optional variables are `DB_HOST`, `DB_NAME`, and `DB_USER`. The committed configuration contains a placeholder only; do not commit a real password.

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
- `GET /api/admin/broadcasts`
- `POST /api/admin/broadcasts`
- `POST /api/admin/broadcasts/preview`
- `POST /api/uploads/photo`

The dashboard origin defaults to `http://localhost:3000`. Configure `Cors:AllowedOrigins` in local or deployment settings for any other browser origin; do not use a wildcard for credentialed production traffic.

The API applies a per-client limit of 120 requests per minute. Configure forwarded headers before using a reverse proxy or public tunnel so client IPs and HTTPS scheme are handled correctly.

For a new empty database, use `database/schema/001_schema.sql` for tables and indexes, or `seed_data.sql` once for a destructive rebuild with demo data. Existing databases may need `002_add_disaster_type.sql`, `003_add_placeholder_residents.sql`, `004_add_query_indexes.sql`, and `005_admin_dashboard.sql`; inspect schema/IDs first. Do not rerun the destructive seed script on data you want to retain.

Admin API routes require a bearer token from `/api/auth/admin-login`. Set `Admin__TokenSecret` to a long random value so issued tokens remain valid across API restarts. For a fresh demo database, the admin seed account has a placeholder password hash; run `python database/tools/make_admin_update.py` and execute its generated SQL locally to assign an official ID and password.

Resident auth remains prototype-level: the API does not issue tokens or authorize resident data routes. Photo uploads are unauthenticated and stored on the API host's local disk. Broadcasts are stored as `Queued`; no SMS/push delivery worker exists. Do not use real resident data or deploy publicly until authorization, upload validation, and durable storage are added.
