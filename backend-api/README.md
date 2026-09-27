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
