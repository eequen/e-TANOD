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

1. Apply `database/schema/005_admin_dashboard.sql` to the `barangay_reporting` database.
2. In the backend terminal, set `Admin__TokenSecret` to a long random value before starting the API. Keep it private and stable across restarts.
3. From the repository root, run `python database/tools/make_admin_update.py`, enter the official ID/display name/position/password, and execute the generated `UPDATE` in MariaDB. The password is entered without echo and only its PBKDF2 hash is stored. Never commit the generated SQL/password/hash.
4. Start the API, then start this dashboard and sign in at `http://localhost:3000/login` using the official ID and password.

Broadcast creation currently records a `Queued` alert only; it does not send SMS or push notifications to phones.
