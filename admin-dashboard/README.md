# Admin Dashboard (Next.js)

Admin interface for reports, proximity clusters, household census, broadcast zone planning, and print-ready official reports.

## Run locally

```powershell
cd admin-dashboard
npm ci
$env:NEXT_PUBLIC_API_URL = "http://localhost:5123"
npm run dev
```

The API URL defaults to `http://localhost:5123`; set `NEXT_PUBLIC_API_URL` for another host. The backend permits browser requests from `http://localhost:3000` by default. Configure `Cors:AllowedOrigins` for other dashboard origins.

Before using the admin area:

1. Apply `database/supabase/001_schema.sql` then `database/supabase/002_seed.sql` to a fresh Supabase/Postgres database (see `backend-api/README.md`).
2. In the backend terminal, set `Admin__TokenSecret` to a long random value before starting the API. Keep it private and stable across restarts.
3. From the repository root, run `python database/tools/make_admin_update.py`, enter the official ID/display name/position/password, and execute the generated `UPDATE` in the same database. The password is entered without echo and only its PBKDF2 hash is stored. Never commit the generated SQL/password/hash.
4. Start the API, then start this dashboard and sign in at `http://localhost:3000/login` using the official ID and password.

## AI situation brief

The Official Reports screen has a **Generate AI brief** button that calls
`POST /api/admin/situation-report`; the backend gathers the report figures and
forwards them to the ai-service. Start it first with `./dev-ai.ps1` from the
repository root. Without `LLM_API_KEY` the brief comes back as a **data draft**
(labelled in the preview); with a free-tier key it is AI-written. If the service
is not running the button shows a 503 message with instructions.

Broadcast creation currently records a `Queued` alert only; it does not send SMS or push notifications to phones.
