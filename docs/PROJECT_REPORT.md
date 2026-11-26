# e-TANOD: Every-home Tracking and Alert Network for Disaster Casualty Reporting

### For Barangay Tabangao Ambulong, Batangas City

---

**A Project Report**

In partial fulfillment of the requirements for

**[COURSE CODE] – [COURSE TITLE]**

**Submitted by:**

| Name | Role / Contribution |
|---|---|
| [Member 1] | [e.g., Project lead, backend] |
| [Member 2] | [e.g., Mobile app, UI/UX] |
| [Member 3] | [e.g., Admin dashboard, database] |
| [Member 4] | [e.g., Documentation, testing] |

**Submitted to:** [Instructor's Name]

**School / Department:** [School Name] – [Department]

**Date Submitted:** [Date]

---

> **How to use this document**
>
> 1. Replace every `[bracketed]` placeholder with your class details.
> 2. Capture the screens listed in `docs/PRESENTATION_GUIDE.md` and insert them where marked.
> 3. Keep the limitations section. It is accurate for the current prototype and protects you from
>    overclaiming during the defense.
> 4. If your instructor requires a specific format (APA, IEEE, school template), keep the content
>    and reflow the headings and citations.

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Introduction](#2-introduction)
3. [Review of Related Concepts and Legal Basis](#3-review-of-related-concepts-and-legal-basis)
4. [System Analysis and Design](#4-system-analysis-and-design)
5. [Implementation](#5-implementation)
6. [Testing and Evaluation](#6-testing-and-evaluation)
7. [Discussion, Limitations, and Future Work](#7-discussion-limitations-and-future-work)
8. [Conclusion](#8-conclusion)
9. [References](#9-references)
10. [Appendices](#10-appendices)

---

## 1. Executive Summary

Barangay Tabangao Ambulong is the first line of response when a disaster strikes. In practice,
casualty and damage information reaches the barangay through phone calls, text messages, radio
messages, and in-person reports. These channels make it difficult to confirm the exact location of an
incident, avoid duplicate reports, track whether a family has been helped, and produce a consolidated
official report afterward.

**e-TANOD** (*Every-home Tracking and Alert Network for Disaster Casualty Reporting*) is a
development-stage web and mobile system that digitizes that workflow. Residents register using
details matched against the barangay census, submit a casualty or damage report with a disaster type,
description, photo, and GPS coordinates, and then track the report's status. Barangay officials use
a web dashboard to review reports, see incidents on a live map, group reports that describe the same
incident within 50 metres, update case status, inspect the household census, record zone-targeted
broadcasts, and print an official report.

The system is composed of an Expo/React Native mobile app, a Next.js admin dashboard, an ASP.NET
Core .NET 8 API, a PostgreSQL (Supabase) database, and a FastAPI situation-brief service. All demonstration
data is synthetic. The project builds successfully: the API compiles with zero warnings and errors,
the mobile app passes TypeScript checking, and the dashboard completes a production build with 11
routes.

The current release is a functional prototype, not a deployable public service. Resident APIs now
require expiring bearer tokens and scope household/report access; uploaded photos are authenticated
and report-linked but remain on local disk. Registration still has no OTP, broadcasts are recorded
as `Queued` and are not delivered to phones, and optional AI briefs may send limited incident
metadata to a configured provider after administrator confirmation. These limits are documented in
Section 7.

**Keywords:** barangay, disaster response, casualty reporting, geospatial clustering, incident
management, React Native, Next.js, ASP.NET Core

---

## 2. Introduction

### 2.1 Background of the Study

A barangay is the smallest political unit in the Philippines and often the first government unit to
act during a disaster. Before national or city responders arrive, barangay officials must answer
questions such as: *Where is the incident? How many families are affected? Which reports are
duplicates? Who has already been helped?*

In many barangays, these questions are answered through a mix of phone calls, group chats, radio
messages, and paper notes. This works for a small number of incidents, but it becomes unreliable
during a large event when many residents report at the same time. Common failure points are:

- **Location ambiguity.** A report such as "flooded house near the basketball court" is hard to
  dispatch without coordinates.
- **Duplicate reports.** Neighbours report the same incident separately, inflating the count.
- **No status visibility.** Residents do not know whether their report was received, verified, or
  resolved.
- **Manual consolidation.** Officials rebuild the same information by hand when preparing reports.
- **Weak accountability.** Without a record of who reported what and when, follow-up is difficult.

e-TANOD addresses these gaps with a census-linked resident account, a structured report form, a
map-based official dashboard, automatic proximity clustering, and a printable official report.

### 2.2 The Case Site

The prototype is configured for **Barangay Tabangao Ambulong, Batangas City, Batangas**. The
database seed contains 45 synthetic households, 175 synthetic members, 25 accounts (one administrator
and 24 residents), and 21 sample casualty reports distributed across Purok 1 to Purok 3. Coordinates
are fictional placeholders near the barangay and must not be treated as verified GPS data.

### 2.3 Problem Statement

The project addresses the following problem:

> How can a barangay collect casualty and damage reports from residents in a structured,
> location-aware, and traceable way, and turn those reports into verified incident clusters and an
> official report without manual consolidation?

Specifically, the prototype must answer four sub-problems:

1. How can a resident be linked to a real household so that reports are attributable and
   census-consistent?
2. How can an incident be reported quickly with a type, description, photo, and location?
3. How can officials recognize that several reports describe the same incident and act on them as
   one case?
4. How can the barangay produce a consistent, print-ready summary of verified incidents?

### 2.4 Objectives of the Study

**General objective:** To design and develop e-TANOD, a disaster casualty reporting system that
improves the collection, verification, visualization, and reporting of disaster incidents.

**Specific objectives:**

1. To implement census-matched resident registration and login using a full name, mobile number,
   and user-chosen username.
2. To implement a mobile report form that captures disaster type, description, optional photo, and
   GPS coordinates, with the household location as a fallback.
3. To implement an admin dashboard that lists, searches, filters, and reviews reports and clusters.
4. To implement automatic grouping of same-disaster reports within a 50-metre radius using a
   union-find algorithm over haversine distances.
5. To implement a status workflow (`Submitted → Verified → Resolved` or `Rejected`) that can be
   applied to a whole cluster.
6. To generate a print-ready official report filtered by disaster type and date range, with affected
   family and person estimates derived from census records.
7. To evaluate the prototype through build verification and manual functional testing.

### 2.5 Significance of the Study

**For residents.** The system provides a clear channel for reporting an incident and a reference
number and timeline for follow-up.

**For barangay officials.** The dashboard reduces duplicate work by grouping nearby reports and gives
officials a single view of active incidents, household vulnerability data, and cluster status.

**For the barangay as an institution.** The official report export supports documentation and
reporting to higher levels of government.

**For future researchers and developers.** The project documents a working reference architecture,
including its security gaps, so that future work can start from a known baseline instead of
repeating discovery.

### 2.6 Scope and Delimitation

**In scope:**

- Resident registration, login, logout, and session persistence on the device.
- Casualty/damage report submission with four disaster types: Fire, Typhoon, Landslide, Flood.
- Optional camera/gallery photo upload (JPG, PNG, WEBP, HEIC; maximum 10 MB).
- GPS capture with an 8-second timeout and fallback to the registered household coordinates.
- Report reference number and status timeline.
- Household member headcount, pre-disaster go-bag checklist, emergency phonebook, and resident map.
- Admin authentication, report list, search, status filter, and pagination.
- 50-metre, same-disaster incident clustering and cluster review.
- Live incident map with 60-second polling.
- Census summary and household table.
- Official report generation with print/PDF support.
- Zone-targeted broadcast record with circle or polygon measurement.

**Out of scope / not implemented:**

- Real-time push or SMS delivery of broadcasts.
- Responder assignment and dispatch.
- Injury, evacuation, missing-person, or house-damage fields.
- OTP or government ID verification.
- Offline report queuing.
- Automatic priority triage.
- Production deployment, load testing, and penetration testing.
- Use of real census data.

### 2.7 Definition of Terms

| Term | Definition in this project |
|---|---|
| **e-TANOD** | The name of the system; an acronym for *Every-home Tracking and Alert Network for Disaster Casualty Reporting*. |
| **Casualty report** | A resident submission describing a disaster-related injury, damage, or assistance need. |
| **Cluster** | Two or more reports of the same disaster type whose coordinates are within 50 metres of one another. |
| **Priority tag** | A `Red`, `Orange`, or `Green` label stored on a report. New reports default to `Green`; automatic triage is not yet implemented. |
| **Ticket** | The admin-facing identifier for a report, formatted as `T-<reportId>`. |
| **Cluster ID** | An identifier formatted as `C-<smallest report ID>`, for example `C-007`. |
| **Census matching** | The process of matching a registrant's name and mobile number to an existing member and household record. |
| **Official report** | A print-ready summary filtered by disaster type and date range. |
| **Broadcast** | A recorded alert (`Evacuate`, `Advisory`, or `All clear`) aimed at households inside a drawn zone. |
| **Zone** | A circle (centre + radius) or polygon used to select households for a broadcast. |

---

## 3. Review of Related Concepts and Legal Basis

This section summarizes the concepts that shaped the design. It is not a systematic literature
review.

### 3.1 Community-Based Disaster Reporting

Community-based disaster risk reduction emphasizes local participation: residents are both the first
source of information and the first receivers of assistance. A reporting system therefore has to be
usable under stress, in the language of the community, and on the devices people already own. This
influenced three design choices: a mobile-first resident app, a short stepped report form, and a
dashboard that shows only the information an official needs to act.

### 3.2 Geospatial Clustering

Duplicate reports are a known problem in crowdsourced incident mapping. A common approach is
**spatial clustering**: points within a threshold distance are treated as one event. This project
uses a simple, deterministic variant: reports are grouped when they share the same disaster type and
are within 50 metres of each other, using **single-linkage** connectivity. The implementation uses a
**union-find (disjoint-set)** structure, which is easy to reason about and produces stable cluster
IDs based on the smallest report ID.

A density-based algorithm such as DBSCAN is a common alternative, but it requires tuning
`eps` and `min_samples` and can label noise points as outliers. For a barangay with few reports per
event, the simpler rule is easier for officials to explain and audit. The unconnected FastAPI service
contains a DBSCAN placeholder for future experimentation.

### 3.3 Password Storage and Session Tokens

Passwords are stored using **PBKDF2-HMAC-SHA256** with a random 16-byte salt and 100,000 iterations,
following the recommendation to use a slow, salted password hash rather than a fast general-purpose
hash. Admin and resident sessions use a compact **HMAC-SHA256-signed token** containing the account ID
and expiry, with an 8-hour lifetime. API role and account checks scope requests to administrators
or the authenticated resident and household. Comparisons use fixed-time equality to reduce timing
side channels.

### 3.4 Legal and Ethical Context

- **Republic Act No. 10121 (Philippine Disaster Risk Reduction and Management Act of 2010)**
  establishes the barangay as the frontline unit for disaster risk reduction and management.
- **Republic Act No. 10173 (Data Privacy Act of 2012)** requires lawful processing, consent,
  purpose limitation, security, and retention rules for personal data. A real deployment would need
  a privacy impact assessment, a privacy notice, a data retention schedule, and role-based access.
- **Responsible AI.** Administrators can request a situation brief. Free-text report descriptions
  and resident identifiers are excluded; aggregate and incident metadata may be sent to a configured
  external model only after confirmation. A chatbot or automated triage feature is not implemented.

This prototype uses synthetic data only and is not deployed publicly. Section 7.4 lists the work
required before real resident data may be processed.

---

## 4. System Analysis and Design

### 4.1 Development Methodology

The project followed an **iterative prototype model**:

1. **Discover** the reporting workflow and identify pain points.
2. **Design** the data model and screen flow.
3. **Build** a thin end-to-end slice: register → report → view on dashboard.
4. **Review** the slice against realistic scenarios (duplicate reports, missing GPS, wrong household).
5. **Refine** clustering, status handling, census matching, and the official report.
6. **Verify** with builds and manual walkthroughs.

This approach suited a student project because it produced a demonstrable system early and allowed
scope to be adjusted as limitations became clear.

### 4.2 Functional Requirements

| ID | Requirement | Actor | Priority |
|---|---|---|---|
| FR-01 | Register using full name, mobile number, username, and password matched to census records. | Resident | Must |
| FR-02 | Log in using username, mobile number, or member ID. | Resident | Must |
| FR-03 | Submit a casualty/damage report with disaster type, description, and coordinates. | Resident | Must |
| FR-04 | Attach a photo from the camera or gallery. | Resident | Should |
| FR-05 | Fall back to household coordinates when GPS is unavailable. | System | Must |
| FR-06 | View a report reference number and status timeline. | Resident | Must |
| FR-07 | View household members and vulnerability flags. | Resident | Should |
| FR-08 | Use a persistent pre-disaster go-bag checklist. | Resident | Should |
| FR-09 | View households, reports, and current location on a map. | Resident | Should |
| FR-10 | Authenticate officials with an Official ID and password. | Admin | Must |
| FR-11 | List, search, filter, and paginate reports. | Admin | Must |
| FR-12 | Group same-disaster reports within 50 metres. | System | Must |
| FR-13 | Verify, resolve, or reject a cluster. | Admin | Must |
| FR-14 | View active clusters on a map that refreshes every 60 seconds. | Admin | Must |
| FR-15 | View census totals and household details. | Admin | Should |
| FR-16 | Generate a print-ready official report by disaster and date range. | Admin | Must |
| FR-17 | Measure and record a zone-targeted broadcast. | Admin | Should |

### 4.3 Non-Functional Requirements

| ID | Requirement | Design response |
|---|---|---|
| NFR-01 | **Usability** – usable during a stressful event. | Large touch targets, one decision per step, plain language, visible errors. |
| NFR-02 | **Performance** – responsive list and map. | `AsNoTracking`, database indexes, pagination, 60-second polling, clustering computed per request. |
| NFR-03 | **Security** – protect credentials and admin actions. | PBKDF2 password hashing, HMAC tokens, admin role check, rate limiting, CORS allowlist. |
| NFR-04 | **Data integrity** – valid coordinates and relationships. | Database `CHECK` constraints, foreign keys, server-side validation. |
| NFR-05 | **Portability** – run on common student hardware. | Expo Go/web, Next.js, .NET 8, Supabase or local PostgreSQL. |
| NFR-06 | **Maintainability** – clear separation of concerns. | Controllers, services, DTOs, models, and dashboard pages separated by folder. |
| NFR-07 | **Accessibility** – screen-reader cues. | `accessibilityRole`, labels, and selected/checked states on key controls. |
| NFR-08 | **Privacy** – minimize exposed data. | Synthetic seed, no real PII, limited fields returned to the resident app. |

### 4.4 Use Cases

**Resident**

1. Register an account.
2. Log in.
3. Submit a casualty/damage report.
4. View the submitted report and status timeline.
5. View family headcount.
6. Use the go-bag checklist.
7. View the resident map and emergency contacts.

**Barangay official**

1. Log in to the dashboard.
2. View the live incident map and active clusters.
3. Search and filter reports.
4. Open a cluster, review photos and descriptions, and change status.
5. View census data.
6. Draw a zone and record a broadcast.
7. Generate and print an official report.

### 4.5 System Architecture

```mermaid
flowchart LR
    subgraph Client["Client Layer"]
        M["Resident Mobile App<br/>Expo SDK 57 · React Native 0.86<br/>TypeScript"]
        D["Admin Dashboard<br/>Next.js 14 · React 18<br/>Leaflet"]
    end

    subgraph API["Application Layer"]
        A["ASP.NET Core .NET 8 Web API<br/>Controllers · Services · DTOs"]
        U["Authenticated Photo Upload<br/>local disk"]
        C["Clustering & GeoMath<br/>union-find · haversine"]
        T["Account Token Service<br/>HMAC-SHA256"]
    end

    subgraph Data["Data Layer"]
        P[("PostgreSQL / Supabase")]
        F[("backend-api/uploads")]
    end

    AI["FastAPI AI Service<br/>administrator-requested briefs"]

    M -->|"HTTPS / JSON"| A
    D -->|"HTTPS / JSON + Bearer token"| A
    A --> C
    A --> T
    A --> P
    A --> U
    U --> F
    AI -.->|"not integrated"| A
```

**Figure 1.** High-level system architecture.

**Layer responsibilities**

| Layer | Responsibility |
|---|---|
| Presentation | Mobile resident experience and desktop official dashboard. |
| Application | Validation, authentication, authorization, clustering, aggregation, report generation. |
| Data | Persistent households, members, accounts, reports, and broadcasts. |
| External | OpenStreetMap tiles (admin and resident map), Supabase PostgreSQL. |

> **Presentation tip:** export the Mermaid diagram from <https://mermaid.live> as PNG and insert it
> as Figure 1 if your word processor does not render Mermaid.

### 4.6 Database Design

```mermaid
erDiagram
    HOUSEHOLDS ||--o{ MEMBERS : "has"
    HOUSEHOLDS ||--o{ CASUALTY_REPORTS : "reported for"
    MEMBERS ||--o| ACCOUNTS : "owns"
    ACCOUNTS ||--o{ CASUALTY_REPORTS : "files"
    ACCOUNTS ||--o{ BROADCASTS : "creates"

    HOUSEHOLDS {
        int household_id PK
        text address
        text zone
        numeric latitude
        numeric longitude
        int head_of_family_id
        int num_members
    }
    MEMBERS {
        int member_id PK
        int household_id FK
        text first_name
        text last_name
        char sex
        int age
        date birthdate
        text contact_number
        text relationship_to_head
        boolean is_senior_citizen
        boolean is_pwd
    }
    ACCOUNTS {
        int account_id PK
        int member_id FK
        text username
        text email
        text password_hash
        boolean is_verified
        text role
        text display_name
        text position_title
    }
    CASUALTY_REPORTS {
        int report_id PK
        int account_id FK
        int household_id FK
        text disaster_type
        text priority_tag
        text description
        numeric latitude
        numeric longitude
        text photo_url
        text status
        timestamptz created_at
    }
    BROADCASTS {
        int broadcast_id PK
        text kind
        text title
        text message
        text zone_type
        text zone_json
        int households
        int residents
        double area_km2
        text status
        int created_by_account_id FK
        timestamptz created_at
    }
```

**Figure 2.** Entity–relationship diagram.

**Design notes**

- `accounts.member_id` is unique: one resident account per census member. This prevents duplicate
  registration.
- `households.head_of_family_id` is intentionally not a foreign key in the schema. The admin census
  endpoint therefore resolves the head by `member_id`, then by `relationship_to_head = 'Head'`.
- `casualty_reports` stores the reported coordinates separately from the household coordinates,
  because the incident may be at a different spot from the reporter's home.
- `broadcasts.zone_json` preserves the drawn geometry for audit, while `households`, `residents`, and
  `area_km2` store the measured snapshot.
- Indexes support the three common reads: reports by account, reports by household, reports by
  status and time, and reports by location.

**Data dictionary (abridged)**

| Table | Field | Type | Notes |
|---|---|---|---|
| households | `household_id` | integer PK | Fixed in the seed for reproducibility. |
| households | `zone` | text | Purok label used in dashboards. |
| members | `contact_number` | text | Normalized to `09XXXXXXXXX` during registration/login. |
| members | `is_senior_citizen`, `is_pwd` | boolean | Used for census vulnerability totals. |
| accounts | `password_hash` | text | Format `PBKDF2$iterations$salt$key`. |
| accounts | `role` | text | `resident` or `admin`. |
| casualty_reports | `priority_tag` | text | `Red`, `Orange`, or `Green`. Defaults to `Green`. |
| casualty_reports | `status` | text | `Submitted`, `Verified`, `Resolved`, `Rejected`. |
| broadcasts | `status` | text | Currently always `Queued`. |

### 4.7 Process Design

#### 4.7.1 Resident report submission

```mermaid
flowchart TD
    A([Open report form]) --> B[Select disaster type]
    B --> C[Take or choose photo]
    C --> D[Enter description]
    D --> E{Session linked<br/>to household?}
    E -- No --> X[Show error: account not linked]
    E -- Yes --> F[Request foreground location]
    F --> G{GPS within 8 s?}
    G -- Yes --> H[Use device coordinates]
    G -- No --> I[Use household coordinates]
    H --> J{Photo attached?}
    I --> J
    J -- Yes --> K[Upload photo]
    J -- No --> L[Submit report JSON]
    K --> L
    L --> M{Server validation}
    M -- Invalid --> N[Show server message]
    M -- Valid --> O[Create report: status Submitted]
    O --> P[Show reference number]
    P --> Q[View status timeline]
```

**Figure 3.** Report submission flow.

#### 4.7.2 Report status workflow

```mermaid
stateDiagram-v2
    [*] --> Submitted
    Submitted --> Verified: Official verifies
    Submitted --> Rejected: Official rejects
    Verified --> Resolved: Assistance completed
    Verified --> Rejected: Official rejects
    Resolved --> [*]
    Rejected --> [*]
```

**Figure 4.** Report status lifecycle. A cluster's status is derived from its member reports.

#### 4.7.3 Clustering process

```mermaid
flowchart LR
    A[Load reports] --> B[Convert to ClusterPoint]
    B --> C[Compare every pair]
    C --> D{Same disaster type?}
    D -- No --> C
    D -- Yes --> E{Distance ≤ 50 m?}
    E -- No --> C
    E -- Yes --> F[Union the two reports]
    F --> C
    C --> G[Group by root]
    G --> H[Sort report IDs]
    H --> I[Cluster ID = C-smallest ID]
    I --> J[Compute centre, radius, status, priority]
```

**Figure 5.** Clustering process.

### 4.8 User Interface Design

The interface uses a **maroon and gold** palette that reflects a traditional barangay identity while
keeping high contrast for outdoor use. Key decisions:

- **Stepped report form.** Disaster type → photo → description. This reduces the number of decisions
  per screen and makes the form easier to complete under stress.
- **Large tap targets and radio/checkbox roles.** Important controls expose accessibility roles and
  states.
- **Status timeline.** The resident sees the same three stages used by officials, so the process is
  understandable without training.
- **Dashboard density.** Officials get tables for scanning and a map for spatial context. Colour is
  always paired with a text label so it is not the only carrier of meaning.
- **Print styles.** The official report is an HTML article styled for paper, so "Save as PDF" uses the
  browser's print dialog instead of a separate PDF library.

---

## 5. Implementation

### 5.1 Technology Stack

| Layer | Technology | Version / Notes |
|---|---|---|
| Mobile | Expo SDK | 57 |
| Mobile | React Native | 0.86.3 |
| Mobile | React | 19.2.3 |
| Mobile | TypeScript | ~6.0.3 |
| Mobile | React Navigation | 7.x native stack |
| Mobile | Maps | `react-native-maps`; Leaflet 1.9.4 inside a `WebView` for the resident map |
| Mobile | Device APIs | `expo-location`, `expo-image-picker`, `@react-native-async-storage/async-storage` |
| Admin | Next.js | 14.2.35 (App Router) |
| Admin | React | 18.2.0 |
| Admin | Maps | Leaflet 1.9.4 + `react-leaflet` 4.2.1 |
| Admin | Icons | `lucide-react` |
| API | ASP.NET Core | .NET 8 |
| API | ORM | Entity Framework Core + Npgsql |
| API | Documentation | Swagger / OpenAPI (development only) |
| API | Protection | Fixed-window rate limiter, CORS allowlist, custom admin filter |
| Database | PostgreSQL | Supabase-hosted or local PostgreSQL |
| AI scaffold | FastAPI + scikit-learn | Health endpoint and DBSCAN placeholder only |

### 5.2 Repository Structure

```text
e-TANOD/
├── mobile-app/                 Expo resident app
│   └── src/
│       ├── components/         Shared UI components
│       ├── context/            Auth/session provider
│       ├── navigation/         Stack navigator and route types
│       ├── screens/            Welcome, login, register, home, report, status, map, toolkit
│       └── services/           Axios API client and types
├── admin-dashboard/            Next.js official dashboard
│   ├── app/(dashboard)/        Live map, reports, clusters, census, broadcast, official reports
│   ├── components/             AuthGate, Sidebar, maps, pills, page header
│   └── lib/                    API client, formatting, geo helpers, types
├── backend-api/                ASP.NET Core Web API
│   ├── Controllers/            Auth, Reports, Admin, Households, Members, Uploads, Health
│   ├── Data/                   EF Core DbContext
│   ├── Filters/                AdminAuthorize attribute
│   ├── Models/                 Entities and DTOs
│   └── Services/               Password hashing, token signing, clustering, geo math
├── database/
│   ├── supabase/               Active PostgreSQL schema and synthetic seed
│   ├── schema/                 Legacy MariaDB scripts
│   └── tools/                  Admin password-hash generator
├── ai-service/                 FastAPI situation-brief service
├── dev.ps1                     Supabase quick-start script
├── dev-local.ps1               Local PostgreSQL quick-start script
└── README.md
```

### 5.3 Key Implementation Details

#### 5.3.1 Census-matched registration

1. The resident enters full name, mobile number, username, and password.
2. The API normalizes the mobile number to `09XXXXXXXXX`. It accepts `+639…`, `639…`, `9…`, or
   `09…` forms.
3. The API finds members with that contact number.
4. The submitted name is tokenized and compared with each candidate. Every token of the census first
   name and last name must appear in the submitted full name. This tolerates extra given names and
   middle names.
5. The API rejects the registration if the member already has an account or the username is taken.
6. The password is hashed with PBKDF2 before storage.

**Design note:** this is matching, not identity verification. It assumes the census contact number is
correct and that knowing a name and number is sufficient. An OTP or ID check is required before
production use.

#### 5.3.2 Report submission and validation

The `POST /api/reports` endpoint enforces:

- `AccountId` and `HouseholdId` are positive and exist.
- The description is not blank.
- The disaster type is one of `Fire`, `Typhoon`, `Landslide`, `Flood` (case-insensitive, normalized).
- Latitude is within −90 to 90; longitude is within −180 to 180; both are not zero.
- The priority tag, if supplied, is `Red`, `Orange`, or `Green`.
- The account's member belongs to the reported household.
- The server overrides the status to `Submitted` and the timestamp to UTC now.

The mobile app rounds coordinates to six decimal places, which is approximately 0.11 metres at the
equator and is consistent with the database's `numeric(9,6)` precision.

#### 5.3.3 Photos

The mobile app requests camera or gallery permission, compresses to quality 0.6, and uploads as
multipart form data. The API accepts only `.jpg`, `.jpeg`, `.png`, `.webp`, and `.heic`, enforces a
10 MB limit, generates a GUID filename, and stores the file under `backend-api/uploads`. The response
returns a relative `/uploads/<file>` URL that the dashboard resolves against the API base URL.

#### 5.3.4 Admin authentication

- `POST /api/auth/admin-login` verifies an account with `role = 'admin'`.
- The API issues a token in the form `<accountId>.<expiryUnix>.<signature>`.
- The signature is HMAC-SHA256 over the payload, base64url-encoded.
- The dashboard stores the token in `sessionStorage` and sends it as `Authorization: Bearer …`.
- `[AdminAuthorize]` validates the signature, checks expiry, and confirms the account still has the
  `admin` role.
- A `401` clears the session and redirects to `/login`.

Tokens are valid for 8 hours. The signing key comes from `Admin__TokenSecret`; if it is missing, the
API generates a random key at startup, which logs everyone out after a restart.

#### 5.3.5 Clustering algorithm

The core is a union-find over report pairs:

```text
parent[i] = i
for each pair (i, j):
    if disasterType[i] != disasterType[j]: continue
    if haversine(i, j) > 50 m: continue
    union(i, j)
group reports by find(i)
clusterId = "C-" + smallest report ID in the group
```

For every cluster the dashboard receives:

- **Priority:** highest priority among member reports (`Red > Orange > Green`).
- **Status:** derived as follows:
  - all reports rejected → `Rejected`;
  - any non-rejected report still `Submitted` → `Submitted`;
  - otherwise any `Verified` → `Verified`;
  - otherwise → `Resolved`.
- **Centre:** average latitude and longitude of member reports.
- **Radius:** `max(25 m, maximum distance from centre + 15 m)`.
- **Counts:** total reports and pending reports.
- **Location label:** zone and address of the earliest report.

The algorithm is O(n²) in the number of reports. At barangay scale (tens to low hundreds of active
reports) this is acceptable; a production system would use a spatial index or a database-side
operation.

#### 5.3.6 Geo helpers

`GeoMath` implements:

- **Haversine distance** on a 6,371,000 m Earth radius, used for clustering and circle zones.
- **Ray-casting point-in-polygon**, used to select households inside a drawn polygon.
- **Polygon area** using an equirectangular projection around the polygon's mean latitude, returned
  in square kilometres.

#### 5.3.7 Official report generation

`GET /api/admin/official-report?disaster=&from=&to=`:

1. Validates `yyyy-MM-dd` dates and rejects `to < from`.
2. Converts the Philippine date range (UTC+8) to UTC boundaries.
3. Filters reports by creation time and optional disaster type.
4. Excludes `Rejected` reports from affected counts.
5. Counts distinct affected households and sums their census members.
6. Includes only `Verified` or `Resolved` clusters in the verified-cluster list.
7. Resolves the preparing official's display name.

The dashboard renders this as a document with a Republic of the Philippines header, summary table,
verified clusters, and signature lines, then calls `window.print()`.

**Important:** injury, evacuation, missing-person, and house-damage fields are not collected by the
resident app. The official report displays an em dash for those rows and explains the gap in a note.
This is deliberate: showing "0" would be misleading.

#### 5.3.8 Broadcast zone measurement

The admin draws a circle (50–1000 m in the UI; API accepts 20–5000 m) or a polygon (3–100 points).
The API:

1. Validates the geometry.
2. Selects households inside the zone using haversine distance or point-in-polygon.
3. Sums census members per selected household.
4. Computes area (πr² for a circle, projected polygon area otherwise).
5. Returns a preview of households, residents, and area.
6. On save, stores the zone JSON and snapshot counts with status `Queued`.

### 5.4 API Endpoints

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| GET | `/api/health` | Public | Health check. |
| GET | `/api/households` | Public | List households. |
| GET | `/api/members?householdId=` | Public | List members, optionally by household. |
| GET | `/api/members/{id}` | Public | Get one member. |
| GET | `/api/reports` | Public | List reports, newest first. |
| GET | `/api/reports/{id}` | Public | Get one report. |
| POST | `/api/reports` | Public* | Create a report. |
| POST | `/api/auth/register` | Public | Census-matched registration. |
| POST | `/api/auth/login` | Public | Resident login. |
| POST | `/api/auth/admin-login` | Public | Official login; returns bearer token. |
| GET | `/api/admin/reports` | Admin | Reports with ticket, cluster, reporter, and location. |
| PATCH | `/api/admin/reports/{id}/status` | Admin | Update one report's status. |
| GET | `/api/admin/clusters?activeOnly=` | Admin | List clusters. |
| GET | `/api/admin/clusters/{clusterId}` | Admin | Cluster detail and reporter statistics. |
| PATCH | `/api/admin/clusters/{clusterId}/status` | Admin | Update all open reports in a cluster. |
| GET | `/api/admin/summary` | Admin | Totals, active clusters, latest advisory. |
| GET | `/api/admin/census` | Admin | Household and vulnerability totals. |
| GET | `/api/admin/official-report` | Admin | Print-ready report data. |
| GET | `/api/admin/broadcasts?limit=` | Admin | Recent broadcast records. |
| POST | `/api/admin/broadcasts` | Admin | Record a queued broadcast. |
| POST | `/api/admin/broadcasts/preview` | Admin | Measure a zone. |
| POST | `/api/uploads/photo` | Public* | Upload a photo (max 10 MB). |

\* Public in the current prototype. This is a known security limitation, not a design goal.

Swagger UI is available at `http://localhost:5123/swagger` in development.

### 5.5 Security Measures and Gaps

| Control | Status | Notes |
|---|---|---|
| Password hashing | Implemented | PBKDF2-HMAC-SHA256, 16-byte salt, 100,000 iterations. |
| Admin token signing | Implemented | HMAC-SHA256, 8-hour expiry, fixed-time comparison. |
| Admin role check | Implemented | Token account must still have `role = 'admin'`. |
| Rate limiting | Implemented | 120 requests per minute per client IP; HTTP 429. |
| CORS allowlist | Implemented | Defaults to `http://localhost:3000`. |
| Input validation | Implemented | Server-side validation for reports, zones, and broadcast text. |
| Parameterized queries | Implemented | EF Core parameterization; no string-concatenated SQL in the API. |
| Upload size/type limits | Implemented | 10 MB; extension allowlist. |
| Resident API authorization | Implemented | Expiring bearer token; household and report reads are account-scoped. |
| OTP / identity verification | **Missing** | Registration matches census name + mobile without proving control of the number. |
| Upload authentication | Implemented | Upload requires a resident token; photo reads require an owning report or admin token. |
| Malware/content scanning | **Missing** | Only extension and size are checked. |
| Durable file storage | **Missing** | Photos live on the API host's local disk. |
| Audit logging | **Missing** | No immutable trail for admin actions. |
| Data retention/deletion | **Missing** | No retention schedule or deletion workflow. |
| HTTPS enforcement | Deployment concern | Must terminate TLS at a reverse proxy. |
| Secret management | Environment variables | No secret manager; `Admin__TokenSecret` must be stable and private. |

---

## 6. Testing and Evaluation

### 6.1 Build Verification (actual results)

These checks were run on the repository during preparation of this report.

| Check | Command | Result |
|---|---|---|
| API compilation | `dotnet build backend-api/backend-api.csproj -v minimal` | **Passed** — 0 warnings, 0 errors. Output: `backend-api.dll` (.NET 8). |
| Mobile type checking | `npm run typecheck` (in `mobile-app`) | **Passed** — `tsc --noEmit` produced no errors. |
| Dashboard production build | `npm run build` (in `admin-dashboard`) | **Passed** — compiled, linted, and generated 11 routes. Shared First Load JS: 87.8 kB. |

Dashboard routes generated: `/`, `/login`, `/map`, `/reports`, `/clusters`, `/clusters/[id]`,
`/census`, `/broadcast`, `/official-reports`, plus `/_not-found`.

### 6.2 Manual Functional Test Plan

> Record the actual result and evidence (screenshot or note) in the last column during your final
> demo. Do not mark a case "Pass" until you have run it.

| # | Test case | Precondition | Steps | Expected result | Actual result |
|---|---|---|---|---|---|
| T-01 | Resident registration with valid census data | Seeded database; member has no account | Enter full name, mobile, unique username, password ≥ 8; submit | Account created; session returned; household linked | |
| T-02 | Registration with unknown name/number | Seeded database | Enter a name/number not in census | `404` message: details not matched | |
| T-03 | Duplicate registration | Member already has an account | Register same member again | `409` message: account already exists | |
| T-04 | Login with username / mobile / member ID | Registered account | Try all three identifiers | All succeed with correct password | |
| T-05 | Wrong password | Registered account | Enter wrong password | `401`; no session | |
| T-06 | Submit report with GPS and photo | Logged-in resident | Select Flood, add photo, describe, submit | Report created; reference `RPT-000xx` shown | |
| T-07 | Submit report without photo | Logged-in resident | Select Fire, skip photo, describe, submit | Report created with `photoUrl = null` | |
| T-08 | Submit report with blank description | Logged-in resident | Leave description empty | Client and server reject with a clear message | |
| T-09 | GPS unavailable fallback | Location permission denied or timeout | Submit report | Household coordinates are used | |
| T-10 | Cross-household report attempt | Two residents in different households | Submit with another household ID | `400`; residents may only report for their own household | |
| T-11 | Admin login | Admin password configured | Enter Official ID and password | Dashboard opens at `/map` | |
| T-12 | Invalid/expired admin token | Tampered token | Call `/api/admin/reports` | `401`; dashboard redirects to `/login` | |
| T-13 | Report search and filter | Multiple reports | Search by ticket/reporter; filter by status | Correct subset and counts | |
| T-14 | Clustering | Two same-type reports ≤ 50 m apart | Open clusters | Both reports in one cluster with ID `C-<min id>` | |
| T-15 | Different disaster types at same point | Two reports of different types | Open clusters | Treated as separate clusters | |
| T-16 | Verify cluster | Cluster status `Submitted` | Open cluster; click Verify | All submitted reports become `Verified`; cluster status updates | |
| T-17 | Resolve cluster | Cluster status `Verified` | Click Mark resolved | Reports become `Resolved`; cluster status updates | |
| T-18 | Reject cluster | Cluster has open reports | Click Reject and confirm | Open reports become `Rejected`; cluster status becomes `Rejected` | |
| T-19 | Census totals | Seeded database | Open `/census` | Household, resident, senior, and PWD totals match seed | |
| T-20 | Official report filter | Reports across dates/types | Choose disaster and date range | Only matching reports counted; rejected excluded from affected counts | |
| T-21 | Print/PDF | Official report loaded | Click Print / Save as PDF | Print preview shows document without dashboard chrome | |
| T-22 | Zone preview (circle) | Census loaded | Place centre, set radius | Household/resident/area preview updates after debounce | |
| T-23 | Zone preview (polygon) | Census loaded | Add 3+ points | Preview updates; fewer than 3 points blocks save | |
| T-24 | Broadcast record | Valid zone with residents | Compose title/message; save | Record stored as `Queued`; appears in recent list | |
| T-25 | Photo rejection | Upload a `.txt` or > 10 MB file | Submit upload | `400` with allowed-format/size message | |
| T-26 | Rate limit | More than 120 requests in a minute from one IP | Loop requests | HTTP `429 Too Many Requests` | |

### 6.3 Evaluation Against Objectives

| Objective | Evidence | Status |
|---|---|---|
| Census-matched registration | `AuthController.Register`, mobile register screen, manual test T-01–T-03 | Implemented |
| Structured mobile report | `ReportCasualtyScreen`, `POST /api/reports`, tests T-06–T-10 | Implemented |
| Admin dashboard | Next.js routes and `/api/admin/*`, tests T-11–T-13 | Implemented |
| 50 m same-disaster clustering | `ClusterService`, `AdminController.BuildClusters`, tests T-14–T-15 | Implemented |
| Status workflow | `PATCH /api/admin/clusters/{id}/status`, tests T-16–T-18 | Implemented |
| Official report | `GET /api/admin/official-report`, print page, tests T-20–T-21 | Implemented |
| Evaluation | Build verification plus manual test plan | Partially completed (build checks passed; manual cases to be recorded) |

### 6.4 Usability Observations

- The stepped form keeps the main action visible: one disaster choice, one optional photo, one
  description, one submit button.
- Officials can move from the live map to a cluster in two clicks and change status without leaving
  the detail page.
- Colour is always paired with a label (for example "Red" and "Pending"), which helps colour-blind
  users and printed output.
- The resident map depends on OpenStreetMap tiles and therefore requires an internet connection.

### 6.5 Threats to Validity

- **Synthetic data.** Results do not reflect the volume, noise, or naming variation of a real
  barangay census.
- **Small scale.** The O(n²) clustering was not tested under heavy concurrent load.
- **No automated tests.** Correctness evidence is limited to build checks and manual scenarios.
- **Single device class.** The mobile app was designed for Expo Go; physical-device performance and
  permission behaviour may vary.
- **No field trial.** Usability under an actual evacuation has not been measured.

---

## 7. Discussion, Limitations, and Future Work

### 7.1 Discussion

The prototype demonstrates a complete path from a resident's report to an official's decision and a
printable summary. The most valuable design choice was to anchor every report to a **household**
rather than to a free-text address. This makes it possible to:

- validate that a resident is reporting for their own household;
- estimate affected persons from census members rather than guessing;
- group reports by purok and show them on a map;
- produce official counts that are traceable to records.

The second important choice was to treat **clusters, not individual reports, as the unit of official
action**. In a real event, ten neighbours may report the same flooded street. Asking an official to
verify ten tickets separately is wasteful and inconsistent. Deriving a cluster status from its member
reports preserves the individual audit trail while giving the official one decision.

The third choice was to **disclose missing data instead of fabricating it**. The official report
shows an em dash for injury, evacuation, missing, and house-damage counts because the resident form
does not collect them. This is more honest and more useful than showing zero.

### 7.2 Limitations of the Current Prototype

**Functional**

- Broadcasts publish to the in-app feed and to resident devices as push notifications; SMS
  delivery is not implemented.
- Responder assignment is disabled because there are no responder records.
- Priority is stored and displayed but not automatically computed; new reports default to `Green`.
- The resident app does not collect injury severity, number of casualties, evacuation status, or
  house damage.
- The official report therefore leaves those rows blank.
- The emergency phonebook lists offices but has no verified hotline numbers.
- The AI service generates administrator-requested situation briefs; free text and resident IDs are
  excluded, but aggregate/incident metadata may go to a configured external model after confirmation.
- Forgot-password is informational only; there is no reset flow.
- The resident map depends on external OpenStreetMap tiles and an internet connection.

**Security and privacy**

- Resident data endpoints require expiring bearer tokens and scope report/household access to the
  authenticated account; unauthenticated reads and writes are rejected.
- Registration matches name and mobile number but performs no OTP or ID verification, so account
  identity is not independently verified.
- Photo upload and report-linked photo reads require authorization; validation checks size and file
  extension but does not scan file content.
- Uploaded photos are stored on the API host's local disk; they are lost if the host is rebuilt and
  do not scale across instances.
- There is no audit log for admin status changes or broadcast creation.
- There is no retention, export, or deletion workflow for personal data.
- There is no CSRF protection because the admin uses a bearer token in `sessionStorage`; this is
  acceptable for the prototype but should be reviewed for production.

**Operational**

- No automated unit, integration, or end-to-end tests.
- No CI/CD pipeline.
- No structured logging, metrics, or alerting.
- No database migration tool; schema changes are applied as SQL scripts.
- Clustering is recomputed in memory on every request and is O(n²).
- The admin dashboard polls every 60 seconds rather than using real-time updates.

**Data**

- All data is synthetic. Names, phone numbers, addresses, and coordinates are placeholders.
- The root README still describes a legacy MariaDB setup; the current backend uses PostgreSQL
  (Supabase or local). This documentation inconsistency should be cleaned up before submission.

### 7.3 Ethical and Legal Considerations

- **Data Privacy Act of 2012 (RA 10173).** A production version must define the lawful basis for
  processing, publish a privacy notice, collect only necessary data, limit access by role, and define
  retention and deletion.
- **Consent and vulnerability.** Residents may report sensitive health or location information under
  distress. Consent must be informed, and the system should avoid collecting more than responders
  need.
- **Accuracy and human oversight.** Automated clustering and any future AI triage must support, not
  replace, official judgment. Clusters should remain reviewable and reversible.
- **Security before deployment.** OTP or equivalent identity verification, malware scanning, HTTPS,
  audit logging, and durable storage remain prerequisites, not enhancements.
- **Synthetic data.** The prototype must not be loaded with real census data until these controls
  exist.

### 7.4 Future Work

**Short term**

1. Add OTP or administrator approval during registration and account recovery.
2. Add automated tests for resident authorization, `ClusterService`, `GeoMath`, validation, and status transitions.
3. Add audit logging for admin actions.
4. Move photo storage to object storage (for example Supabase Storage or S3-compatible storage).
5. Add image content validation and malware scanning.

**Medium term**

6. Add responder records, assignment, and dispatch status.
7. Add push/SMS delivery for broadcasts with delivery receipts.
8. Add injury, evacuation, missing-person, and house-damage fields to the report form and official
   report.
9. Add automatic priority triage with an explicit, explainable rule set.
10. Add offline report queuing and background sync for poor connectivity.
11. Add real-time updates using WebSockets or server-sent events.
12. Add accessibility and localization (Filipino/English) review.

**Long term**

13. Replace in-memory O(n²) clustering with a spatial index or PostGIS.
14. Add a GIS layer for hazard maps, evacuation centres, and flood-prone areas.
15. Integrate with city/NDRRMC reporting formats.
16. Conduct a privacy impact assessment, security audit, and field usability study.
17. Evaluate chatbot/triage only after a data governance review.

---

## 8. Conclusion

The project produced e-TANOD, a working prototype disaster casualty reporting system. Residents can
register against census records, submit a structured report with a photo and location, and follow its
status. Officials can review reports on a map, group nearby reports of the same disaster into a single
cluster, update the cluster's status, inspect household vulnerability data, record a zone-targeted
broadcast, and print an official report.

The system meets its core objectives at prototype level and builds cleanly across all three
applications. Its most important contribution is the workflow: it connects a resident's report to a
specific household, turns duplicate reports into a reviewable cluster, and produces a traceable
official summary.

The prototype is not ready for public deployment. Resident authorization, identity verification,
upload security, durable storage, audit logging, and automated testing must be completed before real
resident data is processed. These gaps are documented rather than hidden, and they define a clear
roadmap for the next team.

---

## 9. References

**Laws and government resources**

1. Republic Act No. 10121, *Philippine Disaster Risk Reduction and Management Act of 2010*.
2. Republic Act No. 10173, *Data Privacy Act of 2012*.
3. National Privacy Commission. *Implementing Rules and Regulations of RA 10173*.
4. National Disaster Risk Reduction and Management Council. *Disaster response and reporting
   guidelines* (general reference).

**Technical documentation**

5. Microsoft. *ASP.NET Core documentation* and *Entity Framework Core documentation*.
   <https://learn.microsoft.com/aspnet/core/>
6. Expo. *Expo SDK 57 documentation*. <https://docs.expo.dev/>
7. Meta. *React Native documentation*. <https://reactnative.dev/docs/>
8. Vercel. *Next.js 14 documentation*. <https://nextjs.org/docs>
9. Leaflet. *Leaflet 1.9 documentation*. <https://leafletjs.com/>
10. PostgreSQL Global Development Group. *PostgreSQL documentation*.
    <https://www.postgresql.org/docs/>
11. Supabase. *Supabase documentation*. <https://supabase.com/docs>
12. OWASP. *Password Storage Cheat Sheet*.
    <https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html>
13. OpenStreetMap contributors. *OpenStreetMap tile usage policy*.
    <https://operations.osmfoundation.org/policies/tiles/>

**Algorithms**

14. Galler, B. A., and Fisher, M. J. (1964). An improved equivalence algorithm. *Communications of
    the ACM*, 7(5), 301–303. (Union-find.)
15. Ester, M., Kriegel, H.-P., Sander, J., and Xu, X. (1996). A density-based algorithm for
    discovering clusters in large spatial databases with noise. *KDD-96*. (DBSCAN, referenced as an
    alternative.)

---

## 10. Appendices

### Appendix A. Local Setup

**Prerequisites:** .NET SDK 8, Node.js 22.13+, npm, PostgreSQL 16+ (local) or a Supabase project.

**Option 1 — Supabase**

```powershell
# 1. In Supabase SQL Editor, run:
#    database/supabase/001_schema.sql
#    database/supabase/002_seed.sql

# 2. Set the admin password (generates an UPDATE statement)
python database/tools/make_admin_update.py
# Paste the generated UPDATE into the Supabase SQL Editor and run it.

# 3. Start everything
./dev.ps1
```

**Option 2 — Local PostgreSQL**

```powershell
# 1. Create the schema and seed
psql -h localhost -U postgres -d postgres -f database/supabase/001_schema.sql
psql -h localhost -U postgres -d postgres -f database/supabase/002_seed.sql

# 2. Start everything (prompts for DB password and admin setup)
./dev-local.ps1
```

**Manual start**

```powershell
# API
$env:SUPABASE_DB_URL = "Host=...;Port=5432;Database=postgres;Username=...;Password=...;SSL Mode=Require;Trust Server Certificate=true;"
$env:Admin__TokenSecret = "a-long-random-secret-at-least-32-characters"
dotnet run --project backend-api/backend-api.csproj --urls http://0.0.0.0:5123

# Dashboard
cd admin-dashboard
$env:NEXT_PUBLIC_API_URL = "http://localhost:5123"
npm run dev

# Mobile
cd mobile-app
$env:EXPO_PUBLIC_API_URL = "http://localhost:5123"
npm start
```

**URLs**

| Service | URL |
|---|---|
| API health | `http://localhost:5123/api/health` |
| Swagger | `http://localhost:5123/swagger` |
| Dashboard login | `http://localhost:3000/login` |
| Mobile | Expo QR code, or press `w` for web |

**Mobile API URL by target**

| Target | API URL |
|---|---|
| Web browser on the same PC | `http://localhost:5123` |
| Android emulator | `http://10.0.2.2:5123` |
| Physical phone | `http://<PC-LAN-IP>:5123` (same Wi-Fi) |

### Appendix B. Synthetic Seed Summary

| Item | Count / Value |
|---|---|
| Households | 45 (IDs 1–45; last three are demo households) |
| Members | 175 |
| Accounts | 25 (1 admin, 24 residents) |
| Casualty reports | 21 |
| Admin seed account | `account_id = 1`, role `admin`, placeholder password hash |
| Demo households | IDs 43, 44, 45; members 173, 174, 175 |
| Coordinates | Fictional, near Barangay Tabangao Ambulong |

The seed sets every seeded password to `MOCK_HASH_NOT_REAL`. Residents must register through the app
to create a usable password. The admin password must be set with
`database/tools/make_admin_update.py`. Never commit the generated hash or password.

### Appendix C. Suggested Screenshots

Capture these at a consistent window size and name them `fig-01-welcome.png` through
`fig-16-official-report.png`. Insert them after the paragraph that first mentions each screen.

1. Welcome screen
2. Registration screen
3. Resident home screen
4. Report form with disaster type selected and photo attached
5. Report submitted / reference number
6. Status timeline
7. Family headcount
8. Pre-disaster toolkit
9. Resident map
10. Admin login
11. Live incident map with active clusters
12. Reports and tickets table
13. Cluster detail with photos and status actions
14. Census page
15. Broadcast zone drawing and preview
16. Official report print preview

### Appendix D. Division of Labor (Template)

| Member | Primary responsibility | Secondary responsibility | Evidence |
|---|---|---|---|
| [Member 1] | [Backend API, database] | [Clustering algorithm] | [Commits, files] |
| [Member 2] | [Mobile app] | [UI/UX] | [Commits, files] |
| [Member 3] | [Admin dashboard] | [Maps] | [Commits, files] |
| [Member 4] | [Documentation, testing] | [Demo preparation] | [Commits, files] |

Replace the evidence column with real commit hashes or file paths. Do not claim work you did not do;
instructors often ask each member to explain a specific file during the defense.

### Appendix E. Submission Checklist

- [ ] Fill in the cover page and course details.
- [ ] Insert screenshots and export diagrams.
- [ ] Run the manual test cases and fill in the "Actual result" column.
- [ ] Update the seed counts if your database differs.
- [ ] Proofread for consistent terminology (`report`, `cluster`, `official`, `resident`).
- [ ] Verify that no real password, connection string, or personal data appears in the document.
- [ ] Export to PDF and check that tables and figures do not break across pages.
- [ ] Prepare the slide deck and rehearse the demo (see `docs/PRESENTATION_GUIDE.md`).
