"use client";
import { useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/PageHeader";
import Pill from "@/components/Pill";
import ZoneMap, { type Zone } from "@/components/ZoneMap";
import { api } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import type { AdminReport, Broadcast, Census, ZonePreview } from "@/lib/types";
import { useApi } from "@/lib/useApi";

const KINDS = ["Evacuate", "Advisory", "All clear"] as const;
const emptyZone = (mode: Zone["mode"], radiusM = 150): Zone => mode === "polygon" ? { mode, points: [] } : { mode, center: null, radiusM };
function zoneBody(zone: Zone) {
  if (zone.mode === "polygon") return zone.points.length >= 3 ? { type: "polygon", points: zone.points } : null;
  return zone.center ? { type: "circle", centerLat: zone.center.lat, centerLng: zone.center.lng, radiusM: zone.radiusM } : null;
}

export default function BroadcastPage() {
  const census = useApi<Census>("/api/admin/census");
  const reports = useApi<AdminReport[]>("/api/admin/reports");
  const recent = useApi<Broadcast[]>("/api/admin/broadcasts?limit=5");
  const [zone, setZone] = useState<Zone>(emptyZone("circle"));
  const [kind, setKind] = useState<(typeof KINDS)[number]>("Evacuate");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState<ZonePreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const households = useMemo(() => (census.data?.items ?? []).map((household) => ({ lat: household.latitude, lng: household.longitude })), [census.data]);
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

  const canSend = !!preview && preview.residents > 0 && !!title.trim() && !!message.trim() && !busy;
  async function send() {
    if (!preview || !window.confirm(`Record "${title.trim()}" for ${preview.residents} residents?`)) return;
    setBusy(true); setError(null); setInfo(null);
    try {
      await api("/api/admin/broadcasts", { method: "POST", body: JSON.stringify({ kind, title, message, zone: body }) });
      setInfo(`Alert recorded for ${preview.residents} residents as Queued. Delivery to phones is not connected.`);
      setTitle(""); setMessage("");
      setZone(emptyZone(zone.mode, zone.mode === "circle" ? zone.radiusM : 150));
      await recent.reload();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not record the alert."); }
    finally { setBusy(false); }
  }

  return <><PageHeader title="Target broadcast" subtitle="Draw a zone and record an alert for residents inside it" /><section className="shell"><div className="broadcast-layout">
    <div className="map-card tall">
      <div className="map-tools">
        <button className={`tab ${zone.mode === "polygon" ? "active" : ""}`} onClick={() => setZone(emptyZone("polygon"))}>Draw zone</button>
        <button className={`tab ${zone.mode === "circle" ? "active" : ""}`} onClick={() => setZone(emptyZone("circle"))}>Radius</button>
        {zone.mode === "circle" && <label className="radius">{zone.radiusM} m<input type="range" min={50} max={1000} step={10} value={zone.radiusM} onChange={(event) => setZone({ ...zone, radiusM: Number(event.target.value) })} /></label>}
        {zone.mode === "polygon" && zone.points.length > 0 && <><button className="tab" onClick={() => setZone({ ...zone, points: zone.points.slice(0, -1) })}>Undo point</button><button className="tab" onClick={() => setZone(emptyZone("polygon"))}>Clear</button></>}
      </div>
      <p className="map-hint muted small">{zone.mode === "polygon" ? "Click to add polygon corners (3 or more)." : "Click to place the center."} Grey dots are households; colored dots are open reports.</p>
      <ZoneMap households={households} reports={openReports} zone={zone} onChange={setZone} />
    </div>
    <div className="broadcast-side">
      <div className="card"><h3>Compose alert record</h3><div className="seg">{KINDS.map((value) => <button key={value} className={`tab ${kind === value ? "active" : ""}`} onClick={() => setKind(value)}>{value}</button>)}</div>
        <label>Title</label><input className="field" value={title} maxLength={150} onChange={(event) => setTitle(event.target.value)} placeholder="Evacuation advisory" />
        <label>Message</label><textarea className="field" rows={4} value={message} maxLength={1000} onChange={(event) => setMessage(event.target.value)} placeholder="Enter the verified advisory text." />
        {error && <p className="error">{error}</p>}{info && <p className="notice">{info}</p>}
        <button className="btn btn-yellow" disabled={!canSend} onClick={send}>{preview ? `Record for ${preview.residents} residents` : "Draw a zone to continue"}</button>
      </div>
      <div className="card zone-info">{preview ? <><span className="dot" /><div><strong>Zone · ~{preview.areaKm2.toFixed(2)} km² · {preview.households} households</strong><br />{preview.residents} residents</div></> : <span className="muted">No zone selected yet.</span>}</div>
      <div className="card"><h3>Recent broadcast records</h3><ul className="recent">{(recent.data ?? []).map((item) => <li key={item.broadcastId}><span>{item.title}<small className="muted"> · {item.kind} · {item.residents} residents · {timeAgo(item.createdAt)}</small></span><Pill tone={item.status === "Queued" ? "yellow" : "green"}>{item.status}</Pill></li>)}{recent.data?.length === 0 && <li className="muted">No records yet.</li>}</ul></div>
    </div>
  </div></section></>;
}
