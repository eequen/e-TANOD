"use client";
import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { useSession } from "@/components/AuthGate";
import { generateSituationReport } from "@/lib/api";
import { BARANGAY, PROVINCE } from "@/lib/config";
import { isoDay, longDate } from "@/lib/format";
import type { OfficialReport, SituationBrief } from "@/lib/types";
import { useApi } from "@/lib/useApi";

const HISTORY_KEY = "etanod.exports";
type HistoryItem = { label: string; at: string };

export default function OfficialReportsPage() {
  const session = useSession();
  const [disaster, setDisaster] = useState("All");
  const [from, setFrom] = useState(() => isoDay(new Date(Date.now() - 2 * 86400000)));
  const [to, setTo] = useState(() => isoDay());
  const [sections, setSections] = useState({ summary: true, clusters: true, signatories: true, brief: true });
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [brief, setBrief] = useState<SituationBrief | null>(null);
  const [briefLoading, setBriefLoading] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);
  const valid = from !== "" && to !== "" && from <= to;
  const { data, error, loading } = useApi<OfficialReport>(valid ? `/api/admin/official-report?disaster=${encodeURIComponent(disaster)}&from=${from}&to=${to}` : null);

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
    setBriefLoading(true);
    setBriefError(null);
    try {
      setBrief(await generateSituationReport({ disaster, from, to }));
    } catch (cause) {
      setBriefError(cause instanceof Error ? cause.message : "Could not generate the AI brief.");
    } finally {
      setBriefLoading(false);
    }
  }
  const toggle = (key: keyof typeof sections) => setSections((current) => ({ ...current, [key]: !current[key] }));
  const dash = <span title="Not collected by the resident app">—</span>;

  return <><PageHeader title="Official document export" subtitle="Print-ready report preview for official review" /><section className="shell">
    <div className="card ai-card">
      <div className="ai-card-head">
        <h3>AI situation brief</h3>
        {brief && !briefError && <span className={`pill ${brief.mode === "ai" ? "pill-green" : "pill-yellow"}`}>{brief.mode === "ai" ? "AI-generated" : "Data draft"}</span>}
      </div>
      <p className="muted">Writes a plain-language summary of the incidents in the selected date range. The result is printed inside the official document under “AI situation brief”.</p>
      {briefError && <p className="error">{briefError}</p>}
      {brief && !briefError && <div className="brief-text ai-preview">{brief.brief}</div>}
      <div className="ai-actions">
        <button className="btn btn-maroon" disabled={!valid || briefLoading} onClick={makeBrief}>{briefLoading ? "Generating…" : brief ? "Regenerate AI brief" : "Generate AI brief"}</button>
        <small className="muted">{!valid ? "Choose a valid date range first." : briefLoading ? "Writing the brief…" : brief ? (brief.mode === "ai" ? `Written by ${brief.model ?? "the AI model"} on ${longDate(new Date(brief.generatedAt))}.` : brief.note ?? "Data draft shown — the AI service was unavailable.") : "Not generated yet."}</small>
      </div>
    </div>
    <div className="export-layout">
    <div className="export-side"><div className="card"><h3>Report settings</h3>
      <label>Report template</label><select className="field" defaultValue="local"><option value="local">Barangay casualty summary</option></select>
      <label>Disaster</label><select className="field" value={disaster} onChange={(event) => setDisaster(event.target.value)}>{["All", "Typhoon", "Flood", "Fire", "Landslide"].map((value) => <option key={value}>{value}</option>)}</select>
      <label>Date range</label><div className="date-row"><input className="field" type="date" value={from} max={to} onChange={(event) => setFrom(event.target.value)} /><input className="field" type="date" value={to} min={from} onChange={(event) => setTo(event.target.value)} /></div>
      <label>Include sections</label><div className="checks"><label><input type="checkbox" checked={sections.summary} onChange={() => toggle("summary")} /> Summary</label><label><input type="checkbox" checked={sections.brief} onChange={() => toggle("brief")} /> AI situation brief</label><label><input type="checkbox" checked={sections.clusters} onChange={() => toggle("clusters")} /> Verified clusters</label><label><input type="checkbox" checked={sections.signatories} onChange={() => toggle("signatories")} /> Signatories</label></div>
      {!valid && <p className="error">Choose a valid date range.</p>}{error && <p className="error">{error}</p>}
      <button className="btn btn-yellow" disabled={!data || loading} onClick={generate}>Print / Save as PDF</button>
    </div><div className="card"><h3>Export history</h3><ul className="recent">{history.map((item, index) => <li key={`${item.at}-${index}`}><span>{item.label}<small className="muted"> · {longDate(new Date(item.at))}</small></span></li>)}{history.length === 0 && <li className="muted">No exports in this browser yet.</li>}</ul></div></div>
    <div className="doc-wrap"><article className="doc">
      {!data ? <p className="muted">{loading ? "Preparing preview…" : "No report data."}</p> : <>
        <header><small>Republic of the Philippines · Province of {PROVINCE}</small><h2>Barangay {BARANGAY}</h2><h3>Damage &amp; casualty report</h3><small>{data.disaster === "All" ? "All calamities" : data.disaster} · {longDate(new Date(`${data.from}T00:00`))} – {longDate(new Date(`${data.to}T00:00`))}</small></header>
        {sections.summary && <><table><thead><tr><th>Category</th><th>Families</th><th>Persons</th></tr></thead><tbody><tr><td>Affected</td><td>{data.affectedFamilies}</td><td>{data.affectedPersons}</td></tr><tr><td>Evacuated</td><td>{dash}</td><td>{dash}</td></tr><tr><td>Injured</td><td>{dash}</td><td>{dash}</td></tr><tr><td>Missing</td><td>{dash}</td><td>{dash}</td></tr><tr><td>Houses damaged</td><td>{dash}</td><td>{dash}</td></tr><tr><td>Reports received / verified</td><td colSpan={2}>{data.reportCount} / {data.verifiedReports}</td></tr></tbody></table><p className="doc-note">Affected households and persons are estimated from non-rejected reports and linked census records. Missing injury/evacuation fields are not collected by the resident app.</p></>}
        {sections.brief && <div className="doc-brief"><h4>AI situation brief {brief && <span className={`pill ${brief.mode === "ai" ? "pill-green" : "pill-yellow"}`}>{brief.mode === "ai" ? "AI-generated" : "Data draft"}</span>}</h4>{brief ? <div className="brief-text">{brief.brief}</div> : <p className="muted">Not generated yet - use “Generate AI brief” at the top of this page.</p>}</div>}
        {sections.clusters && <div><h4>Verified clusters</h4><p className="muted">{data.verifiedClusters.length === 0 ? "None verified in this date range." : data.verifiedClusters.map((cluster) => `${cluster.clusterId} ${cluster.disasterType ?? "Other"}, ${cluster.zone ?? "—"} (${cluster.reportCount})`).join(" · ")}</p></div>}
        {sections.signatories && <footer><div><span className="sig-line" />Prepared by: {data.preparedBy || session.displayName}</div><div><span className="sig-line" />Approved by: Punong Barangay</div></footer>}
      </>}
    </article></div>
  </div></section></>;
}
