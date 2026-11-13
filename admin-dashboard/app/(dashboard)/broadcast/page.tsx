"use client";
import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import PageHeader from "@/components/PageHeader";
import Pill, { type Tone } from "@/components/Pill";
import type { Zone } from "@/components/ZoneMap";
import { api } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import type { AdminReport, Broadcast, Census, ZonePreview } from "@/lib/types";
import { useApi } from "@/lib/useApi";

const ZoneMap = dynamic(() => import("@/components/ZoneMap"), { ssr: false });

const KINDS = ["Evacuate", "Advisory", "All clear"] as const;
const STATUS_FILTERS = ["", "Queued", "Sent", "Revoked"] as const;
const PRESETS: { label: string; kind: (typeof KINDS)[number]; title: string; message: string }[] = [
  { label: "Typhoon advisory", kind: "Advisory", title: "Typhoon advisory — secure loose items", message: "A typhoon is expected within 24 hours. Secure roof sheets, outdoor furniture, and plants, and keep emergency supplies ready." },
  { label: "Evacuation order (low-lying areas)", kind: "Evacuate", title: "Evacuation order for low-lying areas", message: "Rising flood waters threaten low-lying areas. Proceed to the barangay evacuation center now and bring your family's essential documents." },
  { label: "All clear after flooding", kind: "All clear", title: "All clear — flood waters have receded", message: "Flood waters have receded and the streets are passable. Return home carefully and report any damage to the barangay hall." },
];

const emptyZone = (mode: Zone["mode"], radiusM = 150): Zone =>
  mode === "polygon" ? { mode, points: [] }
  : mode === "purok" ? { mode, name: "" }
  : { mode, center: null, radiusM };

function zoneBody(zone: Zone) {
  if (zone.mode === "polygon") return zone.points.length >= 3 ? { type: "polygon", points: zone.points } : null;
  if (zone.mode === "purok") return zone.name.trim() ? { type: "purok", name: zone.name.trim() } : null;
  return zone.center ? { type: "circle", centerLat: zone.center.lat, centerLng: zone.center.lng, radiusM: zone.radiusM } : null;
}

const statusTone = (status: string): Tone => status === "Sent" ? "green" : status === "Queued" ? "yellow" : "gray";

function targetLabel(item: Broadcast) {
  if (item.zoneType === "purok") return item.zoneName ? `Purok · ${item.zoneName}` : "Purok";
  return item.zoneType === "circle" ? "Radius zone" : "Drawn zone";
}

type SendMode = "now" | "schedule" | "draft";

export default function BroadcastPage() {
  const census = useApi<Census>("/api/admin/census");
  const reports = useApi<AdminReport[]>("/api/admin/reports");
  const recent = useApi<Broadcast[]>("/api/admin/broadcasts?limit=5");
  const [view, setView] = useState<"compose" | "history">("compose");
  const [zone, setZone] = useState<Zone>(emptyZone("circle"));
  const [kind, setKind] = useState<(typeof KINDS)[number]>("Evacuate");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [mode, setMode] = useState<SendMode>("now");
  const [scheduleAt, setScheduleAt] = useState("");
  const [preview, setPreview] = useState<ZonePreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const households = useMemo(() => (census.data?.items ?? []).map((household) => ({ lat: household.latitude, lng: household.longitude, zone: household.zone })), [census.data]);
  const puroks = useMemo(() => Array.from(new Set((census.data?.items ?? []).map((household) => household.zone?.trim()).filter((zoneName): zoneName is string => !!zoneName))).sort(), [census.data]);
  const openReports = useMemo(() => (reports.data ?? []).filter((report) => report.status === "Submitted" || report.status === "Verified").map((report) => ({ lat: report.latitude, lng: report.longitude, priority: report.priority })), [reports.data]);
  const body = zoneBody(zone);
  const bodyKey = JSON.stringify(body);

  useEffect(() => {
    if (!body) { setPreview(null); return; }
    const timer = setTimeout(async () => {
      try { setPreview(await api<ZonePreview>("/api/admin/broadcasts/preview", { method: "POST", body: bodyKey })); setError(null); }
      catch (cause) { setPreview(null); setError(cause instanceof Error ? cause.message : "Could not measure the zone."); }
    }, 300);
    return () => clearTimeout(timer);
    // `bodyKey` is the serialized zone state used as the effect key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bodyKey]);

  const canSubmit = !!preview && preview.residents > 0 && !!title.trim() && !!message.trim() && !busy && (mode !== "schedule" || !!scheduleAt);
  const nowLocal = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const submitLabel = !preview
    ? (zone.mode === "purok" ? "Pick a purok to continue" : "Draw a zone to continue")
    : mode === "now" ? `Send now · ${preview.residents} residents`
    : mode === "schedule" ? (scheduleAt ? `Schedule · ${new Date(scheduleAt).toLocaleString()}` : "Pick a date and time")
    : "Save as draft";

  async function submit() {
    if (!preview || !body) return;
    const trimmedTitle = title.trim();
    if (mode === "now" && !window.confirm(`Send "${trimmedTitle}" to the resident feed for ${preview.residents} residents?`)) return;
    const payload: Record<string, unknown> = { kind, title: trimmedTitle, message: message.trim(), zone: body };
    if (mode === "now") payload.sendNow = true;
    if (mode === "schedule") payload.scheduledAt = new Date(scheduleAt).toISOString();
    setBusy(true); setError(null); setInfo(null);
    try {
      await api("/api/admin/broadcasts", { method: "POST", body: JSON.stringify(payload) });
      if (mode === "now") setInfo(`Published to the resident feed for ${preview.residents} residents.`);
      else if (mode === "schedule") setInfo(`Scheduled for ${new Date(scheduleAt).toLocaleString()} — it will publish automatically.`);
      else setInfo("Saved as a draft. Publish it from the History tab.");
      setTitle(""); setMessage(""); setScheduleAt(""); setMode("now");
      setZone(emptyZone(zone.mode, zone.mode === "circle" ? zone.radiusM : 150));
      await recent.reload();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not record the alert."); }
    finally { setBusy(false); }
  }

  const subtitle = view === "compose"
    ? "Aim an alert at a zone or purok, then send it now, schedule it, or save it as a draft"
    : "Publish, revoke, or delete broadcast records";

  return <>
    <PageHeader title="Target broadcast" subtitle={subtitle} actions={
      <div className="seg broadcast-tabs">
        <button className={`tab ${view === "compose" ? "active" : ""}`} onClick={() => setView("compose")}>Compose</button>
        <button className={`tab ${view === "history" ? "active" : ""}`} onClick={() => setView("history")}>History &amp; status</button>
      </div>
    } />
    <section className="shell">
      {view === "compose" ? <>
        <div className="toolbar">
          <button className={`tab ${zone.mode === "polygon" ? "active" : ""}`} onClick={() => setZone(emptyZone("polygon"))}>Draw zone</button>
          <button className={`tab ${zone.mode === "circle" ? "active" : ""}`} onClick={() => setZone(emptyZone("circle"))}>Radius</button>
          <button className={`tab ${zone.mode === "purok" ? "active" : ""}`} onClick={() => setZone(emptyZone("purok"))}>Purok</button>
          {zone.mode === "circle" && <label className="radius">{zone.radiusM} m<input type="range" min={50} max={1000} step={10} value={zone.radiusM} onChange={(event) => setZone({ ...zone, radiusM: Number(event.target.value) })} /></label>}
          {zone.mode === "polygon" && zone.points.length > 0 && <><button className="tab" onClick={() => setZone({ ...zone, points: zone.points.slice(0, -1) })}>Undo point</button><button className="tab" onClick={() => setZone(emptyZone("polygon"))}>Clear</button></>}
          {zone.mode === "purok" && <select className="field toolbar-select" aria-label="Select a purok" value={zone.name} onChange={(event) => setZone({ mode: "purok", name: event.target.value })}><option value="">Select a purok…</option>{puroks.map((purok) => <option key={purok} value={purok}>{purok}</option>)}</select>}
          <p className="map-hint muted small">{zone.mode === "polygon" ? "Click to add polygon corners (3 or more)." : zone.mode === "circle" ? "Click to place the center." : "Households in the chosen purok are highlighted."} Opens fitted to the barangay bounds. Dark dots are households; colored dots are open reports.</p>
        </div>
        <div className="broadcast-layout">
          <div className="map-card">
            <ZoneMap households={households} reports={openReports} zone={zone} onChange={setZone} />
          </div>
        <div className="broadcast-side">
          <div className="card"><h3>Compose alert</h3>
            <label>Template (optional)</label>
            <select className="field" value="" aria-label="Apply a template" onChange={(event) => { const preset = PRESETS.find((item) => item.label === event.target.value); if (!preset) return; setKind(preset.kind); setTitle(preset.title); setMessage(preset.message); }}>
              <option value="">Start from scratch</option>
              {PRESETS.map((preset) => <option key={preset.label} value={preset.label}>{preset.label}</option>)}
            </select>
            <div className="seg">{KINDS.map((value) => <button key={value} className={`tab ${kind === value ? "active" : ""}`} onClick={() => setKind(value)}>{value}</button>)}</div>
            <label>Title</label><input className="field" value={title} maxLength={150} onChange={(event) => setTitle(event.target.value)} placeholder="Evacuation advisory" />
            <label>Message</label><textarea className="field" rows={4} value={message} maxLength={1000} onChange={(event) => setMessage(event.target.value)} placeholder="Enter the verified advisory text." />
            <p className="notice">{preview ? `${zone.mode === "purok" ? `Purok · ${zone.name}` : `Zone · ~${preview.areaKm2.toFixed(2)} km²`} · ${preview.households} households · ${preview.residents} residents` : "No zone selected. Click the map to place the center."}</p>
            <label>Send</label>
            <div className="seg">
              <button className={`tab ${mode === "now" ? "active" : ""}`} onClick={() => setMode("now")}>Send now</button>
              <button className={`tab ${mode === "schedule" ? "active" : ""}`} onClick={() => setMode("schedule")}>Schedule</button>
              <button className={`tab ${mode === "draft" ? "active" : ""}`} onClick={() => setMode("draft")}>Save draft</button>
            </div>
            {mode === "schedule" && <><label>Date &amp; time</label><input type="datetime-local" className="field" value={scheduleAt} min={nowLocal} onChange={(event) => setScheduleAt(event.target.value)} /></>}
            {error && <p className="error">{error}</p>}{info && <p className="notice">{info}</p>}
            <button className="btn btn-yellow" disabled={!canSubmit} onClick={submit}>{submitLabel}</button>
          </div>
          <div className="card recent-card"><h3>Recent broadcasts</h3><ul className="recent">{(recent.data ?? []).map((item) => <li key={item.broadcastId}><span>{item.title}<small className="muted"> · {item.kind} · {item.residents} residents · {timeAgo(item.createdAt)}</small></span><Pill tone={statusTone(item.status)}>{item.status}</Pill></li>)}{recent.data?.length === 0 && <li className="muted">No records yet.</li>}</ul></div>
        </div>
      </div>
      </> : <BroadcastHistory onChanged={() => void recent.reload()} />}
    </section>
  </>;
}

function BroadcastHistory({ onChanged }: { onChanged: () => void }) {
  const [status, setStatus] = useState<string>("");
  const [kindFilter, setKindFilter] = useState("");
  const [qInput, setQInput] = useState("");
  const [q, setQ] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setQ(qInput.trim()), 300);
    return () => clearTimeout(timer);
  }, [qInput]);

  const query = new URLSearchParams({ limit: "200" });
  if (status) query.set("status", status);
  if (kindFilter) query.set("kind", kindFilter);
  if (q) query.set("q", q);
  const history = useApi<Broadcast[]>(`/api/admin/broadcasts?${query.toString()}`);

  async function runAction(item: Broadcast, action: "publish" | "revoke" | "delete") {
    const confirmText = action === "publish" ? `Publish "${item.title}" to the resident feed now?`
      : action === "revoke" ? `Revoke "${item.title}"? Residents will no longer see it.`
      : `Delete "${item.title}" permanently?`;
    if (!window.confirm(confirmText)) return;
    setBusyId(item.broadcastId); setActionError(null);
    try {
      if (action === "delete") await api(`/api/admin/broadcasts/${item.broadcastId}`, { method: "DELETE" });
      else await api(`/api/admin/broadcasts/${item.broadcastId}/${action}`, { method: "POST" });
      await history.reload();
      onChanged();
    } catch (cause) { setActionError(cause instanceof Error ? cause.message : "The action failed."); }
    finally { setBusyId(null); }
  }

  const rows = history.data ?? [];

  return <>
    {(actionError || history.error) && <p className="error">{actionError ?? history.error}</p>}
    <div className="toolbar">
      <div className="seg">
        {STATUS_FILTERS.map((value) => <button key={value} className={`tab ${status === value ? "active" : ""}`} onClick={() => setStatus(value)}>{value || "All"}</button>)}
      </div>
      <select className="field toolbar-select" aria-label="Filter by kind" value={kindFilter} onChange={(event) => setKindFilter(event.target.value)}>
        <option value="">All kinds</option>
        {KINDS.map((value) => <option key={value} value={value}>{value}</option>)}
      </select>
      <input className="field toolbar-search" value={qInput} onChange={(event) => setQInput(event.target.value)} placeholder="Search title or message" aria-label="Search broadcasts" />
    </div>
    <div className="table-card"><div className="table-scroll"><table>
      <thead><tr><th>#</th><th>Kind</th><th>Title</th><th>Target</th><th>Reach</th><th>Status</th><th>When</th><th>Actions</th></tr></thead>
      <tbody>
        {rows.map((item) => <tr key={item.broadcastId}>
          <td>{item.broadcastId}</td>
          <td>{item.kind}</td>
          <td>{item.title}<br /><small className="muted">{item.message.length > 70 ? `${item.message.slice(0, 70)}…` : item.message}</small></td>
          <td>{targetLabel(item)}</td>
          <td>{item.households} hh · {item.residents} res</td>
          <td><Pill tone={statusTone(item.status)}>{item.status}</Pill></td>
          <td>{timeAgo(item.createdAt)}{item.status === "Queued" && item.scheduledAt && <><br /><small className="muted">Schedules {new Date(item.scheduledAt).toLocaleString()}</small></>}{item.sentAt && <><br /><small className="muted">Sent {timeAgo(item.sentAt)}</small></>}</td>
          <td><div className="seg">
            {item.status !== "Sent" && <button className="tab" disabled={busyId === item.broadcastId} onClick={() => void runAction(item, "publish")}>Publish</button>}
            {item.status === "Sent" && <button className="tab" disabled={busyId === item.broadcastId} onClick={() => void runAction(item, "revoke")}>Revoke</button>}
            <button className="tab" disabled={busyId === item.broadcastId} onClick={() => void runAction(item, "delete")}>Delete</button>
          </div></td>
        </tr>)}
        {!history.loading && rows.length === 0 && <tr><td colSpan={8} className="muted">No broadcasts match these filters.</td></tr>}
      </tbody>
    </table></div>
    <div className="table-foot"><span className="muted">{history.loading ? "Loading…" : `${rows.length} record(s)`}</span></div>
    </div>
  </>;
}
