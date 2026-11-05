"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import Pill from "@/components/Pill";
import { priorityTone, statusLabel, statusTone, timeAgo, typeIcon } from "@/lib/format";
import type { Cluster } from "@/lib/types";
import { useApi } from "@/lib/useApi";

export default function ClustersPage() {
  const router = useRouter();
  const { data, error, loading } = useApi<Cluster[]>("/api/admin/clusters", 60000);
  return <><PageHeader title="Incident clusters" subtitle="Same-disaster reports grouped within 50 metres" /><section className="shell">
    {error && <p className="error">{error}</p>}
    <div className="table-card"><div className="table-scroll"><table>
      <thead><tr><th>Cluster</th><th>Type</th><th>Priority</th><th>Location</th><th>Reports</th><th>Latest</th><th>Status</th><th /></tr></thead>
      <tbody>
        {(data ?? []).map((cluster) => <tr key={cluster.clusterId} className="row-link" onClick={() => router.push(`/clusters/${cluster.clusterId}`)} title="Open this cluster">
          <td><strong>{cluster.clusterId}</strong></td><td>{typeIcon(cluster.disasterType)} {cluster.disasterType ?? "Other"}</td>
          <td><Pill tone={priorityTone(cluster.priority)}>{cluster.priority}</Pill></td><td className="muted">{cluster.zone ?? cluster.address ?? "—"}</td>
          <td>{cluster.reportCount}{cluster.pendingCount > 0 && <span className="muted"> ({cluster.pendingCount} pending)</span>}</td>
          <td className="muted">{timeAgo(cluster.latestReportedAt)}</td><td><Pill tone={statusTone(cluster.status)}>{statusLabel(cluster.status)}</Pill></td>
          <td><Link className="review" href={`/clusters/${cluster.clusterId}`} onClick={(event) => event.stopPropagation()}>Open</Link></td>
        </tr>)}
        {!loading && (data ?? []).length === 0 && <tr><td colSpan={8} className="muted center pad">No clusters yet.</td></tr>}
      </tbody>
    </table></div></div>
  </section></>;
}
