"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import ErrorBanner from "@/components/ErrorBanner";
import DisasterIcon from "@/components/DisasterIcon";
import PageHeader from "@/components/PageHeader";
import Pill from "@/components/Pill";
import { api, getSafeErrorMessage } from "@/lib/api";
import { priorityTone, statusLabel, statusTone, timeAgo } from "@/lib/format";
import type { Cluster } from "@/lib/types";
import { useApi } from "@/lib/useApi";

type ClusterChip = "Needs action" | "All" | "Resolved";
type ClusterSort = "needs" | "newest" | "reports";

const needsAction = (cluster: Cluster) => cluster.status === "Submitted" || cluster.status === "Verified";

export default function ClustersPage() {
  const router = useRouter();
  const { data, error, loading, reload } = useApi<Cluster[]>("/api/admin/clusters", 60000);
  const [chip, setChip] = useState<ClusterChip>("Needs action");
  const [sort, setSort] = useState<ClusterSort>("needs");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Quick Verify uses the existing cluster status endpoint, one cluster at a time.
  async function quickVerify(cluster: Cluster) {
    if (busyId !== null) return;
    setBusyId(cluster.clusterId);
    setActionError(null);
    try {
      await api(`/api/admin/clusters/${cluster.clusterId}/status`, { method: "PATCH", body: JSON.stringify({ status: "Verified" }) });
      await reload();
    } catch (cause) { setActionError(getSafeErrorMessage(cause)); }
    finally { setBusyId(null); }
  }

  const clusters = data ?? [];
  const counts = {
    needs: clusters.filter(needsAction).length,
    all: clusters.length,
    resolved: clusters.filter((cluster) => cluster.status === "Resolved").length,
  };
  const filtered = clusters.filter((cluster) =>
    chip === "Needs action" ? needsAction(cluster) : chip === "Resolved" ? cluster.status === "Resolved" : true
  );
  // Hide the Priority column when every visible value matches; keep it when they differ.
  const priorityValues = new Set(filtered.map((cluster) => cluster.priority));
  const showPriority = priorityValues.size > 1;
  const newest = (a: Cluster, b: Cluster) => b.latestReportedAt.localeCompare(a.latestReportedAt);
  const sorted = [...filtered].sort((a, b) => {
    if (sort === "reports") return b.reportCount - a.reportCount || newest(a, b);
    if (sort === "newest") return newest(a, b);
    return (needsAction(a) ? 0 : 1) - (needsAction(b) ? 0 : 1) || newest(a, b);
  });

  return <><PageHeader title="Incident clusters" subtitle="Same-disaster reports grouped within 50 m" /><section className="shell">
    <div className="toolbar">
      <button className={`tab ${chip === "Needs action" ? "active" : ""}`} onClick={() => setChip("Needs action")}>Needs action {counts.needs}</button>
      <button className={`tab ${chip === "All" ? "active" : ""}`} onClick={() => setChip("All")}>All {counts.all}</button>
      <button className={`tab ${chip === "Resolved" ? "active" : ""}`} onClick={() => setChip("Resolved")}>Resolved {counts.resolved}</button>
      <select className="field toolbar-select" value={sort} onChange={(event) => setSort(event.target.value as ClusterSort)} aria-label="Sort clusters">
        <option value="needs">Sort: needs action first</option>
        <option value="newest">Sort: newest first</option>
        <option value="reports">Sort: most reports</option>
      </select>
    </div>
    {error && <ErrorBanner message={error} />}
    {actionError && <ErrorBanner message={actionError} />}
    <div className="table-card"><div className="table-scroll"><table>
      <thead><tr><th>Cluster</th><th>Type</th>{showPriority && <th>Priority</th>}<th>Purok</th><th>Reports</th><th>Latest</th><th>Status</th><th>Quick action</th></tr></thead>
      <tbody>
        {sorted.map((cluster) => {
          const open = () => router.push(`/clusters/${cluster.clusterId}`);
          return <tr
            key={cluster.clusterId}
            tabIndex={0}
            className={`${needsAction(cluster) ? "row-needs " : ""}${cluster.status === "Resolved" ? "row-dim " : ""}row-link`}
            onClick={open}
            onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); open(); } }}
            title="Open this cluster"
          >
            <td><strong>{cluster.clusterId}</strong></td>
            <td><DisasterIcon type={cluster.disasterType} /> {cluster.disasterType ?? "Other"}</td>
            {showPriority && <td><Pill tone={priorityTone(cluster.priority)}>{cluster.priority}</Pill></td>}
            <td className="muted">{cluster.zone ?? cluster.address ?? "—"}</td>
            <td>{cluster.reportCount}{cluster.pendingCount > 0 && <span className="muted"> ({cluster.pendingCount} pending)</span>}</td>
            <td className="muted">{timeAgo(cluster.latestReportedAt)}</td>
            <td><Pill tone={statusTone(cluster.status)}>{statusLabel(cluster.status)}</Pill></td>
            <td>{cluster.status === "Submitted" && (
              <button className="btn btn-yellow btn-quick" disabled={busyId !== null} aria-label={`Verify ${cluster.clusterId}`}
                onClick={(event) => { event.stopPropagation(); void quickVerify(cluster); }}>Verify</button>
            )}</td>
          </tr>;
        })}
        {!loading && sorted.length === 0 && <tr><td colSpan={showPriority ? 8 : 7} className="muted center pad">No clusters match.</td></tr>}
      </tbody>
    </table></div>
    {priorityValues.size === 1 && (
      <div className="table-foot"><span className="muted">Priority column hidden because all values are {[...priorityValues][0]}.</span></div>
    )}
    </div>
  </section></>;
}
