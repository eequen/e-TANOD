"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Expand, Pencil, X } from "lucide-react";
import ErrorBanner from "@/components/ErrorBanner";
import PageHeader from "@/components/PageHeader";
import Pill from "@/components/Pill";
import ProtectedPhoto from "@/components/ProtectedPhoto";
import { api, getSafeErrorMessage, photoSrc } from "@/lib/api";
import { clock, priorityTone, statusLabel, statusTone, timeAgo, typeIcon } from "@/lib/format";
import type { ClusterDetail, Responder } from "@/lib/types";
import { useApi } from "@/lib/useApi";

const LeafletClusterMap = dynamic(() => import("@/components/LeafletClusterMap"), { ssr: false });

type LightboxState = { kind: "photo"; src: string; alt: string } | { kind: "map" };

export default function ClusterDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data, error, errorStatus, loading, reload } = useApi<ClusterDetail>(`/api/admin/clusters/${id}`);
  const { data: responders, reload: reloadResponders } = useApi<Responder[]>("/api/admin/responders");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [responderChoice, setResponderChoice] = useState("");
  const [newName, setNewName] = useState("");
  const [newContact, setNewContact] = useState("");
  const [showNewResponder, setShowNewResponder] = useState(false);
  const [lightbox, setLightbox] = useState<LightboxState | null>(null);

  useEffect(() => {
    if (!lightbox) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLightbox(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [lightbox]);

  async function setStatus(status: "Verified" | "Resolved" | "Rejected") {
    if (status === "Rejected" && !window.confirm(`Reject all open reports in ${id}?`)) return;
    setBusy(true); setActionError(null);
    try {
      await api(`/api/admin/clusters/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
      if (status === "Rejected") { router.push("/clusters"); return; }
      const fresh = await reload();
      // Resolving can merge the cluster under a smaller neighbour's id; follow the rename.
      const canonical = fresh?.cluster.clusterId;
      if (canonical && canonical.toLowerCase() !== id.toLowerCase()) router.replace(`/clusters/${canonical}`);
    } catch (cause) { setActionError(getSafeErrorMessage(cause)); }
    finally { setBusy(false); }
  }

  async function patchAndReload(path: string, body: Record<string, unknown>) {
    setBusy(true); setActionError(null);
    try {
      await api(path, { method: "PATCH", body: JSON.stringify(body) });
      await reload();
    } catch (cause) { setActionError(getSafeErrorMessage(cause)); }
    finally { setBusy(false); }
  }

  function setSeverity(reportId: number, severity: string | null) {
    return patchAndReload(`/api/admin/reports/${reportId}/severity`, { severity });
  }

  function assignResponder() {
    if (!responderChoice) return;
    return patchAndReload(`/api/admin/clusters/${id}/responder`, { responderId: Number(responderChoice) });
  }

  function clearResponder() {
    if (!window.confirm("Remove the responder from this cluster's open reports?")) return;
    return patchAndReload(`/api/admin/clusters/${id}/responder`, { responderId: null });
  }

  async function createResponder() {
    const name = newName.trim();
    if (!name) return;
    setBusy(true); setActionError(null);
    try {
      const created = await api<Responder>("/api/admin/responders", {
        method: "POST",
        body: JSON.stringify({ name, contact: newContact.trim() || null }),
      });
      setNewName(""); setNewContact(""); setShowNewResponder(false);
      await reloadResponders();
      setResponderChoice(String(created.responderId));
    } catch (cause) { setActionError(getSafeErrorMessage(cause)); }
    finally { setBusy(false); }
  }

  const cluster = data?.cluster;
  const notFound = errorStatus === 404;
  const top = data?.topReporter;
  const oldest = cluster ? [...cluster.reports].sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0] : null;
  const assigned = (cluster?.reports ?? []).find((report) => report.responderName) ?? null;
  const timeline: { title: string; sub?: string }[] = cluster ? [
    { title: `Submitted · ${oldest ? clock(oldest.createdAt) : "—"}`, sub: `${cluster.reportCount} reports grouped` },
    ...(assigned?.responderName ? [{ title: `Responder assigned · ${assigned.assignedAt ? clock(assigned.assignedAt) : "—"}`, sub: assigned.responderName }] : []),
    { title: `${cluster.status === "Submitted" ? "Awaiting verification" : statusLabel(cluster.status)} · latest`, sub: cluster.pendingCount > 0 && cluster.status !== "Submitted" ? `${cluster.pendingCount} report(s) still pending` : undefined },
  ] : [];
  return <><PageHeader
    title={id}
    subtitle={cluster ? `Incident clusters · ${cluster.zone ?? cluster.address ?? "Unknown area"}` : "Incident clusters"}
    badge={cluster ? <Pill tone={statusTone(cluster.status)}>{cluster.status === "Submitted" ? "Pending review" : statusLabel(cluster.status)}</Pill> : null}
    actions={cluster && (
      <>
        {cluster.status === "Submitted" && <button className="btn btn-yellow" disabled={busy} onClick={() => void setStatus("Verified")}>Verify</button>}
      </>
    )}
  /><section className="shell">
    {loading && <p className="muted">Loading cluster…</p>}
    {error && !loading && (notFound ? (
      <div className="route-card">
        <h3>Cluster {id} not found</h3>
        <p className="muted">No active cluster matches this address. It may have been resolved already, or the link was typed by hand.</p>
        <Link className="link-btn" href="/clusters">← Back to incident clusters</Link>
      </div>
    ) : (
      <ErrorBanner message={error ?? "Something went wrong. Please try again."}><Link href="/clusters">Back to clusters</Link></ErrorBanner>
    ))}
    {actionError && <ErrorBanner message={actionError} />}
    {cluster && <div className="detail-layout">
      <div className="detail-main">
        <div className="col-head">
          <span>{typeIcon(cluster.disasterType)} Reports ({cluster.reportCount})</span>
          <small>{cluster.disasterType ?? "Other"} · within 50 m</small>
        </div>
        <div className="card">
          {cluster.reports.map((report) => (
            <div key={report.reportId} className={`report-row${report.photoUrl ? "" : " no-photo"}`}>
              {report.photoUrl && (
                <figure className="photo">
                  <ProtectedPhoto src={photoSrc(report.photoUrl)} alt={`Report ${report.ticket}`} />
                  {photoSrc(report.photoUrl) && <button
                    type="button"
                    className="map-expand"
                    aria-label={`View photo for ${report.ticket} larger`}
                    onClick={() => {
                      const src = photoSrc(report.photoUrl);
                      if (src) setLightbox({ kind: "photo", src, alt: `Report ${report.ticket}` });
                    }}
                  ><Expand size={18} aria-hidden="true" /></button>}
                  <figcaption>{report.ticket} · {report.latitude.toFixed(5)}, {report.longitude.toFixed(5)}</figcaption>
                </figure>
              )}
              <div className="report-body">
                <div className="report-line1"><strong className="ticket-chip">{report.ticket}</strong><span className="muted small">{timeAgo(report.createdAt)}</span></div>
                <p className="report-desc">{report.description ?? "—"}</p>
                <div className="report-meta">
                  <Pill tone={statusTone(report.status)}>{statusLabel(report.status)}</Pill>
                  <Pill tone={priorityTone(report.priority)}>{report.priority} priority</Pill>
                  <span className="muted small">Reporter: {report.reporterName}</span>
                  <span className="severity-field" title="Manual damage assessment by the barangay">
                    <Pencil size={12} aria-hidden />
                    <select className="field severity-select" aria-label={`Severity for ${report.ticket}`} value={report.severity ?? ""} disabled={busy} onChange={(event) => void setSeverity(report.reportId, event.target.value || null)}>
                      <option value="">—</option><option value="Minor">Minor</option><option value="Moderate">Moderate</option><option value="Severe">Severe</option>
                    </select>
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="col-head">Assign responder</div>
        <div className="card assign-form">
          <div className="assign-row">
            <select className="field" aria-label="Choose a responder" value={responderChoice} disabled={busy} onChange={(event) => setResponderChoice(event.target.value)}>
              <option value="">Choose a responder…</option>
              {(responders ?? []).map((responder) => <option key={responder.responderId} value={String(responder.responderId)}>{responder.name}{responder.contact ? ` · ${responder.contact}` : ""}</option>)}
            </select>
            <button className="btn btn-yellow" disabled={busy || !responderChoice} onClick={() => void assignResponder()}>{assigned?.responderName ? "Reassign" : "Assign"}</button>
            {assigned?.responderName && <button className="btn btn-white" disabled={busy} onClick={() => void clearResponder()}>Clear</button>}
            {!showNewResponder && <button type="button" className="link-btn" onClick={() => setShowNewResponder(true)}>+ New responder</button>}
          </div>
          {assigned?.responderName ? (
            <p className="muted small"><strong>{assigned.responderName}</strong>{assigned.assignedAt && ` · assigned ${timeAgo(assigned.assignedAt)}`}</p>
          ) : (
            <p className="muted small">No responder assigned yet. Open reports in this cluster are waiting for one.</p>
          )}
          {showNewResponder && (
            <>
              <input className="field" placeholder="Responder name" value={newName} maxLength={100} onChange={(event) => setNewName(event.target.value)} aria-label="New responder name" />
              <input className="field" placeholder="Contact number (optional)" value={newContact} maxLength={40} onChange={(event) => setNewContact(event.target.value)} aria-label="New responder contact" />
              <div className="actions">
                <button className="btn btn-white" disabled={busy || !newName.trim()} onClick={() => void createResponder()}>Add responder</button>
                <button className="btn btn-white" disabled={busy} onClick={() => setShowNewResponder(false)}>Cancel</button>
              </div>
            </>
          )}
        </div>
        <div className="col-head">Status timeline</div>
        <div className="card timeline-card">
          <ul className="timeline">
            {timeline.map((entry, index) => (
              <li key={`${entry.title}-${index}`}><strong>{entry.title}</strong>{entry.sub && <small>{entry.sub}</small>}</li>
            ))}
          </ul>
        </div>
      </div>
      <div className="detail-side">
        <div className="col-head">Zone map</div>
        <div className="card map-mini map-mini-wrap">
          <LeafletClusterMap clusters={[cluster]} showReportDots />
          <button type="button" className="map-expand" aria-label="View incident map larger" onClick={() => setLightbox({ kind: "map" })}>
            <Expand size={18} aria-hidden="true" />
          </button>
        </div>
        {top && <>
          <div className="col-head"><span>Reporter summary</span><small>{top.name} · top report {top.ticketId}</small></div>
          <div className="card">
            <div className="kpis"><div><strong>{top.total}</strong><span>Total</span></div><div><strong>{top.accepted}</strong><span>Accepted</span></div><div><strong>{top.rejected}</strong><span>Rejected</span></div></div>
            <p className="muted small">Reference statistics only; review decisions remain with the official.</p>
          </div>
        </>}
        <div className="col-head">Review actions</div>
        <div className="card side-actions">
          {cluster.status === "Verified" && <button className="btn btn-yellow" disabled={busy} onClick={() => void setStatus("Resolved")}>Mark resolved</button>}
          {(cluster.status === "Submitted" || cluster.status === "Verified") && <button className="btn btn-outline-red" disabled={busy} onClick={() => void setStatus("Rejected")}>Reject</button>}
        </div>
      </div>
    </div>}
  </section>
  {lightbox && <div className="lightbox-backdrop" role="presentation" onMouseDown={(event) => {
    if (event.target === event.currentTarget) setLightbox(null);
  }}>
    <div className={`lightbox${lightbox.kind === "map" ? " lightbox-map" : " lightbox-photo"}`} role="dialog" aria-modal="true" aria-label={lightbox.kind === "map" ? "Expanded incident map" : "Expanded report photo"}>
      <button type="button" className="lightbox-close" aria-label="Close expanded view" onClick={() => setLightbox(null)}><X size={20} /></button>
      {lightbox.kind === "map"
        ? <LeafletClusterMap clusters={cluster ? [cluster] : []} showReportDots />
        : <ProtectedPhoto src={lightbox.src} alt={lightbox.alt} />}
    </div>
  </div>}
  </>;
}
