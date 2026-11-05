# e-TANOD Presentation Package

This folder contains the written report and the class presentation materials for
**e-TANOD — Every-home Tracking and Alert Network for Disaster Casualty Reporting**
(Barangay Tabangao Ambulong, Batangas City).

All demonstration data in the project is **synthetic**. The prototype is not deployed
publicly and must not be used with real resident data until the security and
data-protection gaps documented in the report are addressed.

## Files

| File | What it is | Use it for |
| --- | --- | --- |
| [`PROJECT_REPORT.md`](PROJECT_REPORT.md) | Full written report: problem, objectives, scope, architecture, ERD, implementation, API, security, testing, limitations, references, appendices. | Submission and answering detailed panel questions. |
| [`PRESENTATION_GUIDE.md`](PRESENTATION_GUIDE.md) | Time plan, slide-by-slide speaker notes, demo runbook, 20 anticipated Q&A answers, speaker assignments, checklist, and one-page cheat sheet. | Rehearsal and the actual presentation. |
| [`presentation.html`](presentation.html) | Self-contained 16-slide browser deck (no internet required). | Live presentation. |
| [`e-TANOD-slides.pdf`](e-TANOD-slides.pdf) | 16-page print export of the deck. | Backup copy, printing, or submitting the slides. |

## Opening the deck

1. Open `presentation.html` in Chrome or Edge.
2. Press `F` for fullscreen.
3. Navigate with `←` / `→` or `Space`.
4. Press `N` to show speaker notes.
5. Press `P` to open the print dialog (the PDF was produced this way).

Keep the PDF as a fallback in case the browser, fonts, or projector misbehave.

## Fill these in before submitting

The deck and report intentionally contain placeholders that only your group can complete:

- Course code and course title
- Group number and member names/roles
- Instructor name and school
- Presentation date
- Screenshots of the running mobile app and dashboard (the report has marked slots)
- Actual results for the 26 manual test cases after the final demo run

Search the files for `[` to find the remaining placeholders.

## Current verification status

Verified during preparation:

- Backend API build: 0 warnings, 0 errors.
- Mobile app: `tsc --noEmit` passed.
- Admin dashboard: Next.js production build passed (11 routes, 87.8 kB shared JS).
- Deck PDF: 16 pages, generated from `presentation.html`.

**Not yet verified:** the 26 manual test cases in the report. Their "Actual result"
columns are deliberately blank until the group runs them. Do not claim they passed
before running them.

## Key numbers used in the materials

These come from the synthetic seed in `database/supabase/002_seed.sql`:

- 45 households
- 175 household members
- 25 accounts (1 admin + 24 residents)
- 21 casualty reports

## Project layout (for live demo)

| Path | Purpose |
| --- | --- |
| `backend-api/` | ASP.NET Core .NET 8 Web API |
| `admin-dashboard/` | Next.js 14 admin dashboard |
| `mobile-app/` | Expo / React Native resident app |
| `database/supabase/` | Active PostgreSQL schema and seed scripts |
| `ai-service/` | FastAPI situation-brief service used by Official Reports |

Startup scripts are documented in the report appendix (`dev.ps1` and `dev-local.ps1`).
See the root [`README.md`](../README.md) for the project overview. Note that the root
README still contains legacy MariaDB references; the active database is PostgreSQL /
Supabase.
