# Barangay-Based Casualty Reporting System

A disaster casualty reporting platform built around a moderate-to-severe flooding
scenario, where telecom infrastructure stays intact but ground-level impact is
still significant. Residents submit severity-tagged reports; officials see them
clustered on a live map for faster dispatch decisions.

## Components

| Folder | Stack | Purpose |
|---|---|---|
| `mobile-app/` | React Native | Resident app: registration, casualty reports, SOS, chatbot |
| `admin-dashboard/` | Next.js | Official dashboard: ticket table, cluster map, broadcast |
| `backend-api/` | C# (.NET Core) | Auth, business logic, DB transactions |
| `ai-service/` | Python (FastAPI) | DBSCAN clustering, chatbot NLP |
| `database/` | MariaDB | Schema + synthetic seed data (see below) |

## Getting started

Each component folder has its own setup once code is added. For now:

1. Import `database/schema/seed_data.sql` into a local MariaDB instance.
2. Expose your local backend via Cloudflare Tunnel or Ngrok during development/demo.
3. Point `admin-dashboard` and `mobile-app` at that tunnel URL.

## Data note

All resident/household data in `database/mock-data/` is **synthetic** — generated
for development and defense purposes, not sourced from a real barangay census.
