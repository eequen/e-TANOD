# Backend API (.NET 8)

The API provides health checks, MariaDB-backed household and member data, and casualty report retrieval and submission.

## Run locally

Set the database password in the current terminal session before starting the API:

```powershell
$env:DB_PASSWORD = "your-local-password"
dotnet run --project backend-api/backend-api.csproj --urls http://localhost:5123
```

Optional variables are `DB_HOST`, `DB_NAME`, and `DB_USER`. The committed configuration contains a placeholder only; do not commit a real password.

## Demo routes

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

Existing databases need the additive migration in `database/schema/002_add_disaster_type.sql` before accepting reports with a disaster type. Do not rerun `seed_data.sql` for this upgrade; it drops and recreates the tables.

The auth endpoints currently provide census-matched registration and password verification but do not issue tokens or authorize protected routes. Photo uploads are also currently unauthenticated and stored on the API host's local disk. These are prototype features; do not use them with real resident data or deploy publicly until authentication, authorization, upload validation, and durable storage are added.
