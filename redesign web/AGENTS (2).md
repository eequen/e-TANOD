# AGENTS.md: e-TANOD UI redesign

Reference mockup: `etanod-redesign.html` (open it in a browser and click each sidebar item). Match its layout. Keep the existing red/yellow/white palette, fonts, pills and sidebar. Only layout and interaction change. Do not change data, API calls or business logic.

## Core rule
**Every page fits one viewport (about 1080px tall or less) with no page-level scroll.** Only tables and lists scroll inside their own container, with sticky headers. The primary action for a page must be visible without scrolling.

Implement the shell once:

```css
body { height: 100vh; overflow: hidden; display: flex; }
main { flex: 1; min-width: 0; height: 100%; display: flex; flex-direction: column; gap: 8px; padding: 10px 14px; }
.page-body { flex: 1; min-height: 0; }      /* fills the rest */
.scroll-area { overflow: auto; min-height: 0; } /* tables, lists */
```

Tighten density: row height about 34px, card padding 10px 12px, page title 18px, subtitle on one line. Every flex or grid child that should shrink needs `min-height: 0`.

## Per-page requirements

### Cluster detail (highest priority)
- **Header row**: title, status pill, then action buttons on the right, always visible: `Reject` (outline red), `Verify`, `Mark resolved` (solid yellow). Remove the old action stack at the bottom.
- **Reject opens a confirm dialog.** It is destructive and must not sit beside the primary action without confirmation.
- **Left column (work)**: Report card with photo beside the details (not in its own card), then Assign responder as one row (select + Reassign + New responder), then Status timeline filling the remaining height. Timeline scrolls internally and collapses after 4 entries.
- **Right column, 330px (reference)**: zone map fixed at 240px, then reporter stats.
- Severity select gets a red outline and a pencil icon so it reads as editable.
- Long descriptions are truncated in tables and shown in full here.

### Live map
- Map fills the available height. No fixed pixel height.
- Remove the duplicate "Nov 12, 2026 · Typhoon advisory" chip. Keep it once, in the subtitle. Chips on the map show counts only.
- Cluster list scrolls inside its card. The "Open cluster" button is pinned at the card bottom and never clipped.
- Sort clusters needs-action first.

### Reports and Clusters tables
- Default sort: Pending, then Verified, then Resolved. Resolved rows are dimmed (opacity about .6).
- Hide the Priority column when all visible values are identical, but keep it in Clusters when values differ.
- Whole row is clickable and keyboard focusable. The last column holds a quick `Verify` button on pending rows only (stop click propagation).
- Rows needing action get a 3px red left edge.
- Filter chips (All / Pending / Verified / Resolved / Rejected) stay above the table. Add "Needs action" as the default chip on Clusters.
- Pagination sits in a fixed footer row. Increase page size so about 12 rows fit without scroll.

### Broadcast
- Two columns: map (flexible) and compose panel (340px). Recent broadcasts sits under the compose card and scrolls inside.
- Map opens fitted to the barangay bounds (`map.fitBounds(barangayBounds)`), not the whole city.
- Household dots: dark grey (#555) with a white 1.5px stroke, radius at least 4px.
- Map controls and hint share one row above the map.

### Official reports
- Settings panel (290px) and print preview side by side, both scroll internally.
- In the preview, collapse rows with no data into one line: "Evacuated, injured, missing, houses damaged: Not collected by the resident app". Never print a column of em dashes.
- Keep the AI data-disclosure note.

### Census
- Table scrolls inside its container with a sticky header.
- Expand control hit area at least 34x28px.
- Address column shows street or landmark when available. If missing, show a muted "Add street or landmark" placeholder instead of "Household N, Barangay...".

### Sign out and profile (all pages)
- Remove the floating "Sign out" link and profile chip from the top bar. This frees header space for page actions and the search box.
- Put the profile (avatar, name, role) and a `Sign out` button at the bottom of the sidebar, above the version line. Style Sign out as a quiet outline button (transparent, 1.5px white-ish border) so it is findable but never competes with page actions.
- Under 900px the sidebar collapses to icons: show the avatar and a short "Out" button only.
- Sign out should be a deliberate click away from primary actions: it must not sit near Verify, Reject or Send now.

## Accessibility and quality
- Visible focus ring on all interactive elements (2px yellow outline).
- Do not use color alone for status: keep the text in pills.
- Responsive: under 900px, collapse the sidebar to icons and wrap columns. Page-level scroll is allowed on mobile only.
- Support dark mode through the existing CSS variables.

## Done checklist
1. At 1920x1080 and 1366x768, no page shows a page-level scrollbar.
2. On cluster detail, Verify / Mark resolved / Reject are visible with no scrolling.
3. Pending items appear first on Reports and Clusters.
4. Reject requires confirmation.
5. No regressions in routing, data loading or permissions.

Work one page at a time in this order: Cluster detail, Reports, Clusters, Live map, Broadcast, Census, Official reports. Commit after each page.
