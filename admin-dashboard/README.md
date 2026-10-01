# Admin Dashboard (Next.js)

Official-facing dashboard scaffold. The report-management UI is not implemented yet.

## Run locally

```powershell
cd admin-dashboard
npm install
npm run dev
```

The API URL defaults to `http://localhost:5123`; override it with `NEXT_PUBLIC_API_URL` when needed. Browser API calls are allowed from `http://localhost:3000` by default. The backend CORS allowlist must be configured for any other dashboard origin.
