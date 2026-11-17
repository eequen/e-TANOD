"use client";
import { useEffect, useState, type ReactNode } from "react";
import ErrorBanner from "@/components/ErrorBanner";
import PageHeader from "@/components/PageHeader";
import { useSession } from "@/components/AuthGate";
import { generateSituationReport, getSafeErrorMessage } from "@/lib/api";
import { BARANGAY, PROVINCE } from "@/lib/config";
import { clock, isoDay, longDate, parseUtc } from "@/lib/format";
import type { OfficialReport, SituationBrief } from "@/lib/types";
import { useApi } from "@/lib/useApi";

const HISTORY_KEY = "etanod.exports";
type HistoryItem = { label: string; at: string };
/** The filters a brief was generated for, so printed output stays self-consistent. */
type Scope = { disaster: string; from: string; to: string };

/** Renders the brief's plain text as section headings, paragraphs and bullet lists. */
function BriefBody({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let heading: string | null = null;
  let paragraph: string[] = [];
  let bullets: string[] = [];
  const flush = () => {
    if (heading !== null) blocks.push(<h4 key={`h${blocks.length}`}>{heading.replace(/:$/, "")}</h4>);
    if (paragraph.length) blocks.push(<p key={`p${blocks.length}`}>{paragraph.join(" ")}</p>);
    if (bullets.length) blocks.push(<ul key={`u${blocks.length}`}>{bullets.map((item, index) => <li key={index}>{item}</li>)}</ul>);
    heading = null;
    paragraph = [];
    bullets = [];
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    if (line.startsWith("- ") || line.startsWith("• ")) { bullets.push(line.slice(2).trim()); continue; }
    if (line.endsWith(":") && line.length <= 60) { flush(); heading = line; continue; }
    if (bullets.length) flush();
    paragraph.push(line);
  }
  flush();
  return <>{blocks}</>;
}

export default function OfficialReportsPage() {
  const session = useSession();
  const [view, setView] = useState<"paper" | "brief">("paper");
  const [disaster, setDisaster] = useState("All");
  const [from, setFrom] = useState(() => isoDay(new Date(Date.now() - 2 * 86400000)));
  const [to, setTo] = useState(() => isoDay());
  const [sections, setSections] = useState({ summary: true, clusters: true, signatories: true });
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [brief, setBrief] = useState<SituationBrief | null>(null);
  const [briefScope, setBriefScope] = useState<Scope | null>(null);
  const [briefLoading, setBriefLoading] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);
  const valid = from !== "" && to !== "" && from <= to;
  const { data, error, loading } = useApi<OfficialReport>(valid ? `/api/admin/official-report?disaster=${encodeURIComponent(disaster)}&from=${from}&to=${to}` : null);

  // The brief documents the range it was written for; changing filters marks it stale
  // instead of silently pairing new numbers with old narrative.
  const stale = brief !== null && briefScope !== null &&
    (briefScope.disaster !== disaster || briefScope.from !== from || briefScope.to !== to);

  useEffect(() => { try { setHistory(JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]")); } catch { setHistory([]); } }, []);
  function generate() {
    if (!data) return;
    const item = { label: `${disaster === "All" ? "All calamities" : disaster} ${from} → ${to}`, at: new Date().toISOString() };
    const next = [item, ...history].slice(0, 8);
    setHistory(next);
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(next)); } catch { /* browser storage can be disabled */ }
    window.print();
  }
  async function makeBrief() {
    if (!valid || briefLoading) return;
    const confirmed = window.confirm(
      "The brief may send aggregate counts, incident types, statuses, and zone names to the AI provider configured by the administrator. Free-text report descriptions and resident identifiers are excluded. Continue?"
    );
    if (!confirmed) return;
    const scope: Scope = { disaster, from, to };
    setBriefLoading(true);
    setBriefError(null);
    try {
      const result = await generateSituationReport(scope);
      setBrief(result);
      setBriefScope(scope);
    } catch (cause) {
      setBriefError(getSafeErrorMessage(cause));
    } finally {
      setBriefLoading(false);
    }
  }
  const toggle = (key: keyof typeof sections) => setSections((current) => ({ ...current, [key]: !current[key] }));
  const scope = briefScope ?? { disaster, from, to };
  const scopeLabel = `${scope.disaster === "All" ? "All calamities" : scope.disaster} · ${longDate(new Date(`${scope.from}T00:00`))} – ${longDate(new Date(`${scope.to}T00:00`))}`;

  return <><PageHeader
    title="Official document export"
    subtitle={view === "paper" ? "Print-ready report preview for official review" : "Generate and print a situation brief for the selected date range"}
  /><section className="shell">
    <div className="export-layout">
      <div className="export-side"><div className="card settings-card"><h3>Report settings</h3>
        <div className="seg">
          <button className={`tab ${view === "paper" ? "active" : ""}`} onClick={() => setView("paper")}>Report paper</button>
          <button className={`tab ${view === "brief" ? "active" : ""}`} onClick={() => setView("brief")}>Situation brief</button>
        </div>
        {view === "paper" && <select className="field" defaultValue="local" aria-label="Report template"><option value="local">Barangay casualty summary</option></select>}
        <select className="field" value={disaster} onChange={(event) => setDisaster(event.target.value)} aria-label="Disaster type">{["All", "Typhoon", "Flood", "Fire", "Landslide"].map((value) => <option key={value} value={value}>{value === "All" ? "All disasters" : value}</option>)}</select>
        <div className="date-row"><input className="field" type="date" value={from} max={to} aria-label="From date" onChange={(event) => setFrom(event.target.value)} /><input className="field" type="date" value={to} min={from} aria-label="To date" onChange={(event) => setTo(event.target.value)} /></div>
        {view === "paper" ? <>
          <div className="checks"><label><input type="checkbox" checked={sections.summary} onChange={() => toggle("summary")} /> Summary</label><label><input type="checkbox" checked={sections.clusters} onChange={() => toggle("clusters")} /> Verified clusters</label><label><input type="checkbox" checked={sections.signatories} onChange={() => toggle("signatories")} /> Signatories</label></div>
          {!valid && <ErrorBanner message="Choose a valid date range." />}{error && <ErrorBanner message={error} />}
          <button className="btn btn-yellow" disabled={!data || loading} onClick={generate}>Print / Save as PDF</button>
          <p className="muted small">{history.length > 0 ? `Export history: ${history[0].label}` : "Export history: none in this browser yet."}</p>
        </> : <>
          {!valid && <ErrorBanner message="Choose a valid date range." />}
          {briefError && <ErrorBanner message={briefError} />}
          {stale && <p className="notice">Filters changed since this brief was generated ({scopeLabel}). Regenerate before printing.</p>}
          <button className="btn btn-maroon" disabled={!valid || briefLoading} onClick={makeBrief}>{briefLoading ? "Generating…" : brief ? "Regenerate AI brief" : "Generate AI brief"}</button>
          <button className="btn btn-yellow" disabled={!brief} onClick={() => window.print()}>Print / Save as PDF</button>
          <p className="muted small">{!brief ? "No brief generated yet." : stale ? `The printed copy covers ${scopeLabel}.` : brief.note ?? "The brief is ready to print."}</p>
        </>}
      </div></div>
      <div className="doc-wrap"><article className="doc">
        {view === "paper" ? (
          !data ? <p className="muted">{loading ? "Preparing preview…" : "No report data."}</p> : <>
            <header><small>Republic of the Philippines · Province of {PROVINCE}</small><h2>Barangay {BARANGAY}</h2><h3>Damage &amp; casualty report</h3><small>{data.disaster === "All" ? "All calamities" : data.disaster} · {longDate(new Date(`${data.from}T00:00`))} – {longDate(new Date(`${data.to}T00:00`))}</small></header>
            {sections.summary && <><table><thead><tr><th>Category</th><th>Families</th><th>Persons</th></tr></thead><tbody><tr><td>Affected</td><td>{data.affectedFamilies}</td><td>{data.affectedPersons}</td></tr><tr><td>Reports received / verified</td><td colSpan={2}>{data.reportCount} / {data.verifiedReports}</td></tr><tr><td>Evacuated, injured, missing, houses damaged</td><td colSpan={2} className="muted">Not collected by the resident app</td></tr></tbody></table><p className="doc-note">Affected households and persons are estimated from non-rejected reports and linked census records.</p></>}
            {sections.clusters && <div><h4>Verified clusters</h4><p className="muted">{data.verifiedClusters.length === 0 ? "None verified in this date range." : data.verifiedClusters.map((cluster) => `${cluster.clusterId} ${cluster.disasterType ?? "Other"}, ${cluster.zone ?? "—"} (${cluster.reportCount})`).join(" · ")}</p></div>}
            {sections.signatories && <footer><div><span className="sig-line" />Prepared by: {data.preparedBy || session.displayName}</div><div><span className="sig-line" />Approved by: Punong Barangay</div></footer>}
          </>
        ) : (
          !brief ? <p className="muted">{briefLoading ? "Preparing brief…" : "No brief generated yet. Choose a range and select Generate AI brief."}</p> : <>
            <header><small>Republic of the Philippines · Province of {PROVINCE}</small><h2>Barangay {BARANGAY}</h2><h3>Situation brief</h3><small>{scopeLabel}</small></header>
            <div className="doc-brief"><BriefBody text={brief.brief} /></div>
            <p className="doc-note">Prepared {longDate(parseUtc(brief.generatedAt))} at {clock(brief.generatedAt)}.</p>
            <footer><div><span className="sig-line" />Prepared by: {session.displayName}</div><div><span className="sig-line" />Approved by: Punong Barangay</div></footer>
          </>
        )}
      </article></div>
    </div>
  </section></>;
}
