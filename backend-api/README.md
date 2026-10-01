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
- `POST /api/uploads/photo`

The dashboard origin defaults to `http://localhost:3000`. Configure `Cors:AllowedOrigins` in local or deployment settings for any other browser origin; do not use a wildcard for credentialed production traffic.

The API applies a per-client limit of 120 requests per minute. Configure forwarded headers before using a reverse proxy or public tunnel so client IPs and HTTPS scheme are handled correctly.

For a new empty database, use `database/schema/001_schema.sql` for tables and indexes, or `seed_data.sql` once for a destructive rebuild with demo data. Existing databases may need the one-time migrations `002_add_disaster_type.sql`, `003_add_placeholder_residents.sql`, or `004_add_query_indexes.sql`; inspect IDs/schema first. Do not rerun the destructive seed script on data you want to retain.

The auth endpoints currently provide census-matched registration and password verification but do not issue tokens or authorize protected routes. Photo uploads are also currently unauthenticated and stored on the API host's local disk. These are prototype features; do not use them with real resident data or deploy publicly until authentication, authorization, upload validation, and durable storage are added.
