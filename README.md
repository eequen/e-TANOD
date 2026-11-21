# e-TANOD

**Every-home Tracking and Alert Network for Disaster Casualty Reporting**

A development-stage resident casualty-reporting app and API using synthetic
data for Barangay Tabangao Ambulong, Batangas City.

## Class presentation materials

The written report, 16-slide deck, PDF export, and speaker/demo guide are in
[`docs/`](docs/README.md).

## Components

| Folder | Stack | Purpose |
|---|---|---|
| `mobile-app/` | Expo SDK 57, React Native | Resident registration/login, casualty reports, report status, household view, preparedness checklist, and map screens |
| `admin-dashboard/` | Next.js | Admin login, live map, reports, clusters, census, queued broadcasts, AI situation brief, and print-ready official report screens |
| `backend-api/` | ASP.NET Core .NET 8 | Resident and admin APIs, MariaDB data, report clustering, and local photo uploads |
| `ai-service/` | Python (FastAPI) | Writes the AI situation brief for the official report (AI when an LLM key is set, otherwise a labelled data draft) |
| `database/` | MariaDB | Schema and synthetic development data |

## AI situation report

The Official Reports screen can generate a situation brief with one click:

1. Start the AI service: `./dev-ai.ps1` (port 8000).
2. In the dashboard, open Official Reports and press **Generate AI brief**.

Without any API key the service returns a **data draft** built from the same
figures and the dashboard labels it as such, so the demo still works offline of
the model. For AI-written text, set a free-tier key before starting the service
(see [`ai-service/README.md`](ai-service/README.md)):

```powershell
$env:LLM_API_KEY = "your-free-key"
./dev-ai.ps1
```

The brief only ever receives synthetic demo figures from the local database;
never point it at real resident data while a third-party model key is set.

## Database setup

For an empty development database with synthetic data, run `database/schema/seed_data.sql` once. **That legacy script drops and recreates the project tables; do not rerun it on a database with data you want to keep.**

For a new empty database where you only want the tables and indexes, run `database/schema/001_schema.sql`. It does not insert demo rows or delete tables.

For existing databases, inspect the schema and apply only the relevant one-time scripts:

- `002_add_disaster_type.sql` adds the report disaster type column to older databases.
- `003_add_placeholder_residents.sql` adds the three demo residents only if household IDs 43–45 and member IDs 173–175 are unused. Fresh seed data already includes them.
- `004_add_query_indexes.sql` adds query indexes only when they are not present.
- `005_admin_dashboard.sql` adds admin display fields and the broadcasts table; required before using the admin dashboard.

The CSVs in `database/mock-data/` mirror the SQL demo seed for export/reference and are not loaded by the application. All names, phone numbers, addresses, and coordinates in the seed are synthetic placeholders, not verified census or GPS data.

## Current implementation limits

Emergency hotline numbers need verified local data. Broadcasts are recorded as queued but are not delivered to phones; chatbot and SOS dispatch are not implemented. Admin endpoints use expiring tokens, but resident endpoints are not protected. Uploaded photos are stored on the API host's local disk. Do not deploy publicly or use real resident data until authorization, data protection, and durable file storage are implemented.
