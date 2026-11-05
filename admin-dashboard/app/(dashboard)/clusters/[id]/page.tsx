"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import PageHeader from "@/components/PageHeader";
import Pill from "@/components/Pill";
import ProtectedPhoto from "@/components/ProtectedPhoto";
import { api, photoSrc } from "@/lib/api";import { clock, statusLabel, statusTone, timeAgo, typeIcon } from "@/lib/format";
import type { ClusterDetail } from "@/lib/types";
import { useApi } from "@/lib/useApi";

const LeafletClusterMap = dynamic(() => import("@/components/LeafletClusterMap"), { ssr: false });

export default function ClusterDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data, error, loading, reload } = useApi<ClusterDetail>(`/api/admin/clusters/${id}`);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  async function setStatus(status: "Verified" | "Resolved" | "Rejected") {
    if (status === "Rejected" && !window.confirm(`Reject all open reports in ${id}?`)) return;
    setBusy(true); setActionError(null);
    try {
      await api(`/api/admin/clusters/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
      if (status === "Rejected") router.push("/clusters"); else await reload();
    } catch (cause) { setActionError(cause instanceof Error ? cause.message : "Update failed."); }
    finally { setBusy(false); }
  }

  const cluster = data?.cluster;
  const notFound = Boolean(error && error.includes("404"));
  const top = data?.topReporter;
  const photos = (cluster?.reports ?? []).filter((report) => report.photoUrl).slice(0, 4);
  const oldest = cluster ? [...cluster.reports].sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0] : null;

  return <><PageHeader title={`Incident cluster ${id}`} subtitle={cluster ? `Incident clusters · ${cluster.zone ?? cluster.address ?? "Unknown area"}` : "Incident clusters"} /><section className="shell">
    {loading && <p className="muted">Loading cluster…</p>}
    {error && !loading && (notFound ? (
      <div className="route-card">
        <h3>Cluster {id} not found</h3>
        <p className="muted">No active cluster matches this address. It may have been resolved already, or the link was typed by hand.</p>
        <Link className="link-btn" href="/clusters">← Back to incident clusters</Link>
      </div>
    ) : (
      <p className="error">{error} <Link href="/clusters">Back to clusters</Link></p>
    ))}
    {cluster && <div className="detail-layout">
      <div className="detail-main">
        <div className="card"><div className="card-top"><Pill tone={statusTone(cluster.status)}>{cluster.status === "Submitted" ? "Pending review" : statusLabel(cluster.status)}</Pill></div>
          <div className="photo-row">{photos.length === 0 && <div className="photo empty">No photos attached to reports in this cluster.</div>}{photos.map((report) => <figure key={report.reportId} className="photo"><ProtectedPhoto src={photoSrc(report.photoUrl)} alt={`Report ${report.ticket}`} /><figcaption>{report.ticket} · {report.latitude.toFixed(5)}, {report.longitude.toFixed(5)}</figcaption></figure>)}</div>
        </div>
        <div className="card"><h3>{typeIcon(cluster.disasterType)} {cluster.disasterType ?? "Other"} · {cluster.reportCount} {cluster.reportCount === 1 ? "report" : "reports"} within 50 m</h3><div className="table-scroll"><table>
          <thead><tr><th>Ticket</th><th>Reporter</th><th>Description</th><th>Status</th><th>Time</th></tr></thead><tbody>{cluster.reports.map((report) => <tr key={report.reportId}><td><strong>{report.ticket}</strong></td><td>{report.reporterName}</td><td className="muted">{report.description ?? "—"}</td><td><Pill tone={statusTone(report.status)}>{statusLabel(report.status)}</Pill></td><td className="muted">{timeAgo(report.createdAt)}</td></tr>)}</tbody>
        </table></div></div>
      </div>
      <div className="detail-side">
        <div className="card map-mini"><small className="muted">Zone preview</small><LeafletClusterMap clusters={[cluster]} showReportDots /></div>
        {top && <div className="card"><h3>Reporter · {top.name} <small className="muted">(top report {top.ticketId})</small></h3><div className="kpis"><div><strong>{top.total}</strong><span>Total</span></div><div><strong>{top.accepted}</strong><span>Accepted</span></div><div><strong>{top.rejected}</strong><span>Rejected</span></div></div><p className="muted small">Reference statistics only; review decisions remain with the official.</p></div>}
        <div className="card"><h3>Status timeline</h3><ul className="timeline"><li><strong>Submitted · {oldest ? clock(oldest.createdAt) : "—"}</strong><small>{cluster.reportCount} reports grouped</small></li><li><strong>{cluster.status === "Submitted" ? "Awaiting verification" : statusLabel(cluster.status)} · latest</strong>{cluster.pendingCount > 0 && cluster.status !== "Submitted" && <small>{cluster.pendingCount} report(s) still pending</small>}</li></ul></div>
        {actionError && <p className="error">{actionError}</p>}
        <div className="actions">{cluster.status === "Submitted" && <button className="btn btn-yellow" disabled={busy} onClick={() => setStatus("Verified")}>Verify</button>}{cluster.status === "Verified" && <button className="btn btn-yellow" disabled={busy} onClick={() => setStatus("Resolved")}>Mark resolved</button>}<button className="btn btn-white" disabled title="Responder assignment isn't available: the system has no responder records.">Assign responder</button>{(cluster.status === "Submitted" || cluster.status === "Verified") && <button className="btn btn-white danger" disabled={busy} onClick={() => setStatus("Rejected")}>Reject</button>}</div>
      </div>
    </div>}
  </section></>;
}
