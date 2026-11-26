# Presentation Guide — e-TANOD

This guide turns `docs/PROJECT_REPORT.md` into a class presentation. It includes a slide-by-slide
plan, speaker notes, a demo runbook, a Q&A bank, and a submission checklist.

**Recommended length:** 12–15 minutes (10 minutes talking + 3–5 minutes demo/Q&A)

**Deck file:** `docs/presentation.html` — open in any browser, use `→`/`Space` to advance,
`←` to go back, `N` for speaker notes, and `Ctrl+P` to export to PDF.

---

## 1. The One-Sentence Pitch

> **e-TANOD lets residents report a disaster incident with a photo and exact location, and lets
> barangay officials turn duplicate reports into one verified cluster they can act on and print.**

Use this sentence in the opening, the abstract, and the closing. Repetition makes the purpose stick.

---

## 2. Time Plan

| Time | Section | Slides | Speaker |
|---|---|---|---|
| 0:00–0:45 | Hook and title | 1 | [Member 1] |
| 0:45–2:00 | Problem and objectives | 2–3 | [Member 1] |
| 2:00–4:00 | Architecture and resident flow | 4–5 | [Member 2] |
| 4:00–6:00 | Report submission and admin dashboard | 6–7 | [Member 2/3] |
| 6:00–8:00 | Clustering and status workflow | 8–9 | [Member 3] |
| 8:00–9:30 | Official report, broadcast, database | 10–11 | [Member 3/4] |
| 9:30–11:00 | Security, testing, limitations | 12–13 | [Member 4] |
| 11:00–13:00 | Live demo | 14 | [All / demo lead] |
| 13:00–14:00 | Conclusion and future work | 15 | [Member 1] |
| 14:00–15:00 | Q&A | 16 | [All] |

**If you only have 10 minutes:** skip slides 5, 11, and the live demo; show 3 screenshots and keep
slides 2, 3, 4, 6, 8, 9, 12, 15.

---

## 3. Slide-by-Slide Plan

### Slide 1 — Title

**On screen**

> **e-TANOD**
> Every-home Tracking and Alert Network for Disaster Casualty Reporting
> Barangay Tabangao Ambulong, Batangas City
> [Course] · [Group Name] · [Date]

**Say**

> "Good morning. We are Group [X]. Our project is e-TANOD — Every-home Tracking and Alert Network for
> Disaster Casualty Reporting. It is a mobile app for residents and a web dashboard for barangay
> officials, built for Barangay Tabangao Ambulong in Batangas City."

**Do not** read the names of every member. Introduce the group once; let each member speak when their
section comes.

---

### Slide 2 — The Problem

**On screen**

- Reports arrive through calls, texts, radio, and walk-ins.
- "Near the basketball court" is not a dispatchable location.
- Ten neighbours report the same flood → ten tickets, one incident.
- Residents cannot see whether help is coming.
- Officials rebuild the same list by hand for the official report.

**Say**

> "During a disaster, the barangay is the first responder. But reports arrive through several
> channels, locations are vague, and the same incident gets reported many times. Officials then have
> to merge everything by hand. The result is slower response and an official report that is hard to
> defend."

**Hook option:** ask the class, "If three of your neighbours texted you 'flooded here' with no
address, how would you know it is one street or three?"

---

### Slide 3 — Objectives and Scope

**On screen**

- **Goal:** structured, location-aware, traceable casualty reporting.
- Resident: register → report → track.
- Official: review → cluster → verify/resolve → print.
- **Scope:** 4 disaster types, 50 m clustering, photo + GPS, official report.
- **Not yet:** SMS delivery, responder dispatch, real census data.

**Say**

> "Our goal is a single flow from resident to official. The resident registers against the census,
> submits a report with a photo and coordinates, and tracks it. The official sees it on a map, groups
> it with nearby reports of the same disaster, and updates the case. We deliberately limited the
> prototype to four disaster types and a 50-metre clustering rule so the behaviour is explainable."

**Be upfront:** saying what is not included makes the rest of the presentation more credible.

---

### Slide 4 — Architecture

**On screen**

```
Resident App (Expo/React Native)      Admin Dashboard (Next.js)
              \                        /
               \                      /
            ASP.NET Core .NET 8 Web API
             /          |           \
     PostgreSQL      Clustering     Photo upload
     (Supabase)      + GeoMath      (local disk)
```

**Say**

> "There are three applications and one database. The mobile app and dashboard never talk to the
> database directly; they go through the API. The API owns validation, authentication, clustering,
> and report generation. PostgreSQL stores households, members, accounts, reports, and broadcasts.
> Administrators can request an AI situation brief; descriptions and resident identifiers are
> excluded, and the dashboard asks before sending the remaining context to a configured provider."

**If asked "why three apps?"** Because residents need a phone-first form, officials need a desktop
table and map, and both need one consistent source of truth.

---

### Slide 5 — Resident Journey

**On screen**

1. Register with census name + mobile.
2. Log in with username, mobile, or member ID.
3. Submit report: disaster → photo → description.
4. Get reference `RPT-000xx`.
5. Track `Submitted → Verified → Resolved`.
6. Extra: family headcount, go-bag checklist, map, phonebook.

**Say**

> "Registration is matched to the barangay census, so every account belongs to a real household in
> the record. That link is what lets us validate that a resident reports for their own household and
> estimate affected persons later."

**Demo cue:** show the registration screen and point out the "Census-Verified Account" card. Do not
type a real name or number on screen.

---

### Slide 6 — Report Submission (Deep Dive)

**On screen**

- Disaster type: Fire · Typhoon · Landslide · Flood
- Photo: camera or gallery, compressed, max 10 MB
- Description: required, max 1,000 characters
- Location: GPS with 8-second timeout → household fallback
- Server checks: account exists, household exists, same household, valid coordinates
- Result: status forced to `Submitted`, priority defaults to `Green`

**Say**

> "The form is intentionally short. The app asks for location permission, waits up to eight seconds
> for GPS, and falls back to the registered household coordinates if the device cannot get a fix.
> That is important because GPS often fails indoors or during a storm. The server still validates
> everything; the client is not trusted."

**Common question:** "What if the resident is reporting a neighbour's house?" The current rule
allows reporting only for the account's own household. A future version should support "report for
another household" with an explicit relationship and verification.

---

### Slide 7 — Admin Dashboard

**On screen**

- Live map with 60-second refresh
- Reports & tickets: search, status tabs, pagination
- Cluster detail: photos, descriptions, reporter stats
- Census: households, residents, seniors, PWD
- Broadcast: draw a zone, measure, record
- Official reports: filter, preview, print

**Say**

> "The dashboard is organized around decisions, not tables. The map answers 'where is the problem?'
> The ticket list answers 'what came in?' The cluster detail answers 'what do we do about this one?'
> The census answers 'who is affected?' And the official report answers 'what do we submit?'"

**Demo cue:** click from the map to an active cluster and point out the Verify / Resolve / Reject
buttons.

---

### Slide 8 — Clustering: 50 Metres, Same Disaster

**On screen**

```
Same disaster type?
        │ yes
        ▼
Distance ≤ 50 m? ── no ──► separate clusters
        │ yes
        ▼
Union the two reports (union-find)
        ▼
Cluster ID = C-<smallest report ID>
Centre = average of member coordinates
Radius = max(25 m, spread + 15 m)
```

**Say**

> "This is the part we are most proud of. Instead of asking an official to compare ten tickets
> manually, the API compares every pair of reports. If they are the same disaster type and within
> 50 metres, they are unioned into one cluster. The cluster ID is based on the smallest report ID, so
> it is stable and easy to reference."

**Analogy:** "Think of it as connecting dots that are close enough to be the same incident. One
cluster can contain many reports, but the official makes one decision."

**If asked about complexity:** it is O(n²) because every pair is compared. At barangay scale that is
fine; a city-scale version would use a spatial index or PostGIS.

**If asked about the 50 m choice:** it is a configurable constant chosen to cover roughly one
household cluster or one street segment. It should be calibrated with real incident data.

---

### Slide 9 — Status Workflow

**On screen**

```
Submitted ──► Verified ──► Resolved
     │            │
     └────────────┴──────► Rejected
```

- Cluster status is derived from member reports.
- Verify applies to all `Submitted` reports in the cluster.
- Resolve applies to `Submitted` and `Verified` reports.
- Reject applies to open reports and requires confirmation.

**Say**

> "We keep the individual report status, but the official acts on the cluster. If one report in a
> cluster is still pending, the cluster shows as pending. If all are rejected, the cluster is
> rejected. This preserves the audit trail while giving the official one button to press."

**Important nuance:** if a cluster contains a mix of statuses, the derived status is the "most
urgent" non-rejected state: any pending → `Submitted`, else any verified → `Verified`, else
`Resolved`.

---

### Slide 10 — Official Report and Broadcast

**On screen**

**Official report**
- Filter by disaster and `yyyy-MM-dd` range.
- Philippine time (UTC+8) converted to UTC boundaries.
- Rejected reports excluded from affected counts.
- Affected families/persons estimated from distinct households × census members.
- Missing fields show an em dash, not zero.
- Print / Save as PDF via browser.

**Broadcast**
- Draw circle (50–1000 m) or polygon (3+ points).
- Preview households, residents, area.
- Save as `Queued`; delivery is not connected.

**Say**

> "The official report is not a separate PDF library. It is a print-styled HTML document, so the
> browser handles pagination and 'Save as PDF'. We deliberately leave injury and evacuation rows
> blank because the resident form does not collect them. Showing zero would be a lie."

**Be explicit:** "Broadcasts are recorded, not delivered. The status says Queued because there is no
SMS or push worker yet." This prevents an obvious challenge.

---

### Slide 11 — Database

**On screen**

```
households 1 ─── * members 1 ─── 0..1 accounts 1 ─── * casualty_reports
     │                                                   │
     └───────────────────────────────────────────────────┘

accounts 1 ─── * broadcasts
```

- One account per member (`member_id` unique).
- Reports store incident coordinates separately from household coordinates.
- Indexes: account+time, household+time, status+time, location.
- `CHECK` constraints on latitude/longitude; foreign keys protect relationships.

**Say**

> "The key design decision is that a report points to both an account and a household. The account
> tells us who reported; the household tells us where they belong and how many people may be
> affected. The coordinates are stored separately because the incident may not be at home."

**If asked about the missing head-of-family foreign key:** the seed uses `head_of_family_id` without
a foreign key. The API resolves the head by member ID first, then by `relationship_to_head = 'Head'`.
This is a known schema inconsistency, documented in the report.

---

### Slide 12 — Security and Limitations

**On screen**

**Implemented**
- PBKDF2-HMAC-SHA256, 100k iterations, random salt
- HMAC-SHA256 admin tokens, 8-hour expiry
- Admin role check on every admin request
- 120 requests/minute per IP
- CORS allowlist
- Server-side validation, EF parameterization
- Upload size + extension limits

**Not yet implemented**
- OTP/admin verification during registration
- Malware scanning
- Durable photo storage
- Audit logs / retention policy
- Automated tests / CI

**Say**

> "Resident data routes now require expiring tokens and are scoped to the signed-in account and
> household. Registration still has no OTP, and photos are stored locally without malware scanning
> or a retention workflow, so this is still a prototype—not a public service."

**This slide earns trust.** Do not hide it. Instructors reward honest limitations.

---

### Slide 13 — Testing and Results

**On screen**

| Check | Result |
|---|---|
| `dotnet build` | Passed — 0 warnings, 0 errors |
| `npm run typecheck` (mobile) | Passed — no TypeScript errors |
| `npm run build` (dashboard) | Passed — 11 routes, 87.8 kB shared JS |
| Manual test plan | 26 cases defined; record results during demo |

**Say**

> "We verified the build for all three applications. The API compiles cleanly, the mobile app passes
> TypeScript checking, and the dashboard completes a production build. We also prepared 26 manual
> test cases covering registration, reporting, clustering, status changes, census, official reports,
> zones, uploads, and rate limiting."

**Do not claim manual tests passed** if you have not run them. Say "we will demonstrate the critical
ones now."

---

### Slide 14 — Live Demo

**On screen**

> **Demo**
> 1. Resident submits a flood report
> 2. Report appears on the dashboard
> 3. Two nearby reports form one cluster
> 4. Official verifies the cluster
> 5. Official report preview

**Say** (while clicking)

> "I will submit a report as a resident. Watch the location and photo steps. Now I switch to the
> dashboard. The report appears in the ticket list and on the map. Because there is already a flood
> report within 50 metres, it joins the same cluster. I open the cluster, review the reports, and
> verify it. Finally, I open the official report for today's date and show the print preview."

**Keep it under 3 minutes.** If anything fails, switch to the screenshots without apologizing for
more than one sentence.

---

### Slide 15 — Conclusion and Future Work

**On screen**

**Conclusion**
- End-to-end resident → official workflow.
- Census-linked reports and household-level impact estimates.
- 50 m clustering reduces duplicate work.
- Printable official report with honest data gaps.

**Next**
- Resident auth + OTP
- Push/SMS delivery and responder assignment
- Durable storage + audit logs
- Automated tests + field usability study

**Say**

> "e-TANOD shows that a small barangay can move from scattered messages to a traceable incident
> workflow. The next step is not more features; it is trust. Resident authentication, delivery,
> durable storage, and audit logs are what turn this prototype into something a barangay could
> actually use."

---

### Slide 16 — Thank You / Q&A

**On screen**

> **Thank you.**
> Questions?
> `docs/PROJECT_REPORT.md` · `docs/PRESENTATION_GUIDE.md`

**Say**

> "Thank you. We are happy to take questions."

Then stop talking. Let the panel ask.

---

## 4. Demo Runbook

### 4.1 Before class (T-30 minutes)

- [ ] Database is seeded (`database/supabase/001_schema.sql`, `002_seed.sql`).
- [ ] Admin password is set with `make_admin_update.py`.
- [ ] API is running on `http://localhost:5123`; `/api/health` returns `{"status":"ok"}`.
- [ ] Dashboard is running on `http://localhost:3000`; login works.
- [ ] Mobile app is running (Expo web or phone) and can reach the API.
- [ ] A resident account exists for the demo household.
- [ ] At least two same-type reports within 50 m exist for the clustering demo.
- [ ] Browser zoom is 100%; notifications and personal tabs are closed.
- [ ] Screenshots of every screen are saved as a fallback.
- [ ] Phone is on silent; laptop charger is connected.

### 4.2 Demo path (3 minutes)

1. **Resident app** → log in as the demo resident.
2. **Home** → tap **Report Casualty/Damage**.
3. Select **Flood** → attach a prepared photo → enter a short description → **Submit**.
4. Show the reference number `RPT-000xx`.
5. Open **View report status** → point out the timeline.
6. **Switch to dashboard** → log in if needed.
7. **Live Map** → point out the new marker and the active cluster list.
8. **Reports & Tickets** → search the ticket/reporter → show status filter counts.
9. Open the cluster → show photos, descriptions, reporter stats.
10. Click **Verify** → status changes to Verified.
11. **Official Reports** → set today's date range → show preview → open print dialog → cancel.

### 4.3 If the demo breaks

| Problem | Recovery |
|---|---|
| API not reachable | Check `/api/health`; restart API; if still down, switch to screenshots. |
| Dashboard shows "Cannot reach the API" | Confirm `NEXT_PUBLIC_API_URL` and that the API is on port 5123. |
| Admin login fails | Token secret may have changed after an API restart; log in again. |
| Mobile cannot reach API | Use `10.0.2.2` for emulator or the PC LAN IP for a phone; same Wi-Fi. |
| GPS does not resolve | Wait 8 seconds; the app falls back to household coordinates. |
| Photo upload fails | Check extension/size; skip the photo and continue. |
| Cluster does not appear | Ensure both reports have the same disaster type and are ≤ 50 m apart. |
| Print preview is blank | Wait for data to load; use Chrome/Edge; check the date range. |

**Rule:** never debug live for more than 30 seconds. Say "Let me show the captured result" and move on.

---

## 5. Q&A Bank

Prepare short answers. Do not memorize paragraphs.

**1. Why not just use a Facebook group or group chat?**
Chats are fast but unstructured. They do not validate household membership, do not produce
coordinates, cannot reliably deduplicate, and do not produce an auditable status or official report.

**2. How do you prevent fake reports?**
Today: census matching (name + mobile) and a rule that residents can report only for their own
household. That is not strong verification. Production needs OTP, account review, rate limiting per
account, and official rejection with an audit trail.

**3. What exactly is a "cluster"?**
Two or more reports of the same disaster type within 50 metres of each other, connected by
single-linkage. The cluster ID is `C-` plus the smallest report ID.

**4. Why 50 metres?**
It approximates one household cluster or a short street segment in a dense barangay. It is a
constant and should be calibrated with real incident data. The report identifies this as a tunable
parameter.

**5. Why not DBSCAN?**
DBSCAN is a good alternative but needs `eps` and `min_samples` tuning and treats some points as
noise. For a small number of reports, the union-find rule is easier for officials to explain and
audit. The AI service keeps a DBSCAN placeholder for future work.

**6. What happens if two different disasters happen at the same spot?**
They are separate clusters because the algorithm requires the same disaster type.

**7. How are affected families and persons computed?**
Distinct households from non-rejected reports in the date range, then the sum of their census
members. It is an estimate, not a field survey. The report labels it as such.

**8. Why are injury and evacuation counts blank?**
The resident form does not collect those fields. Showing zero would be inaccurate. The official
report uses an em dash and explains the gap.

**9. Is this real-time?**
Near-real-time: the dashboard polls every 60 seconds, and the resident app re-fetches report status,
bulletins, and responder alerts every 5 seconds while a screen is open. It is not WebSocket-based —
live updates arrive by polling, plus push notifications when the app is closed.

**10. Does the broadcast actually send messages?**
It sends push notifications. Officials publish a `Queued` alert with a zone snapshot, immediately or
on a schedule; residents who allowed notifications receive it as a phone notification even with the
app closed, and it appears in the in-app feed. SMS delivery and delivery receipts are not
implemented.

**11. How are passwords stored?**
PBKDF2-HMAC-SHA256 with a random 16-byte salt and 100,000 iterations. Verification uses fixed-time
comparison. Plain passwords are never stored.

**12. How are admin sessions protected?**
An HMAC-SHA256 token with an 8-hour expiry, stored in `sessionStorage`, validated on every admin
request, plus a database check that the account still has the `admin` role.

**13. What is the biggest security risk?**
Registration matches census name and mobile number but has no OTP, so identity is not independently
verified. Resident APIs are token-protected and scoped, but this prototype still lacks production
storage, retention controls, audit logs, and malware scanning. Do not use real data or deploy
publicly.

**14. Does it work offline?**
No. The app requires connectivity to the API and map tiles. Offline queuing is future work, which
matters because disasters often damage networks.

**15. What is the AI service for?**
It generates administrator-requested situation briefs. Free-text descriptions and resident IDs are
excluded; if an external model is configured, the dashboard discloses the fields that may be sent
and asks for confirmation. Chatbot and AI triage features are not implemented.

**16. How is this different from a generic incident app?**
It is anchored to the barangay census and household records, uses barangay-specific zones (purok),
groups reports into official-reviewable clusters, and produces a Philippine barangay official report
format.

**17. What would you do with more time?**
OTP/admin verification first, then automated tests, durable photo storage, audit logs, and
push/SMS delivery. Feature work comes after trust and data protection.

**18. Why PostgreSQL instead of MySQL/MariaDB?**
The active deployment uses Supabase PostgreSQL through Npgsql. The repository still contains legacy
MariaDB scripts, which caused documentation inconsistency; the current backend and seed target
PostgreSQL.

**19. How did you divide the work?**
[Answer honestly with the actual division. Each member should be able to explain one file or
algorithm in detail.]

**20. What did you learn?**
Pick one genuine lesson, for example: validating on the server is non-negotiable; a simple explainable
algorithm beats a complex one for officials; or documenting limitations is part of engineering.

---

## 6. Speaker Assignments

| Section | Suggested speaker | Why |
|---|---|---|
| Problem and objectives | Project lead | Sets the narrative. |
| Architecture and resident flow | Mobile developer | Knows the app constraints. |
| Report submission | Mobile developer | Can explain GPS/photo fallbacks. |
| Dashboard and clustering | Backend/dashboard developer | Knows the algorithm and UI. |
| Official report and broadcast | Backend developer | Knows the date/time and zone logic. |
| Security and limitations | Anyone | Must be delivered confidently, not apologized for. |
| Demo | One driver + one narrator | Driver clicks; narrator explains. Never both talk at once. |
| Conclusion | Project lead | Closes the loop. |

---

## 7. Delivery Tips

1. **Do not read the slides.** The slides are evidence; you are the explanation.
2. **Point at the screen.** When you mention a cluster, point to the cluster. When you mention a status,
   point to the badge.
3. **Use one concrete example throughout.** "A family in Purok 2 reports rising floodwater" is easier
   to follow than abstract "reports."
4. **Say the limitation before the panel does.** It signals maturity.
5. **Keep the demo short.** Three minutes of working software beats ten minutes of clicking.
6. **Rehearse the handoff.** "Now, [Member 2] will explain how a report is submitted."
7. **Time yourselves.** The most common failure is running out of time before the conclusion.
8. **Back up everything.** Screenshots, PDF of the report, and a local copy of the deck.
9. **Dress code and file naming.** Follow your school's requirements; name the file
   `GroupX_eTANOD_Report.pdf`.
10. **Do not fabricate results.** If a test was not run, say "we have not verified that yet."

---

## 8. What to Submit

- [ ] Written report: `docs/PROJECT_REPORT.md` exported to PDF (with screenshots and diagrams).
- [ ] Slide deck: `docs/presentation.html` exported to PDF, or your group's PowerPoint.
- [ ] Source code: repository link or archive (exclude `node_modules`, `.next`, `bin`, `obj`, and
      secrets).
- [ ] Database scripts: `database/supabase/001_schema.sql` and `002_seed.sql`.
- [ ] Demo screenshots and a short demo video (optional but useful as a fallback).
- [ ] Contribution matrix (Appendix D).
- [ ] Any required consent/ethics forms for using synthetic or real data.

---

## 9. Quick Cheat Sheet (print this)

```
e-TANOD = Every-home Tracking and Alert Network for Disaster Casualty Reporting
Site    = Barangay Tabangao Ambulong, Batangas City
Stack   = Expo/React Native + Next.js 14 + ASP.NET Core .NET 8 + PostgreSQL/Supabase
Data    = 45 households, 175 members, 25 accounts, 21 reports (synthetic)

Resident flow: register -> report (type/photo/description/GPS) -> track
Admin flow:    login -> map/reports -> cluster -> verify/resolve/reject -> official report

Cluster = same disaster type + <= 50 m; union-find; ID = C-<smallest report id>
Status  = Submitted -> Verified -> Resolved, or Rejected
Report  = date range in PH time (UTC+8), rejected excluded, affected = households x census members

Build   = API 0 warnings/0 errors; mobile tsc pass; dashboard 11 routes
Known gaps = resident auth, OTP, upload auth, durable storage, broadcast delivery,
             responder dispatch, audit logs, automated tests
```
