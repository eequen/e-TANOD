"use client";
import { useMemo } from "react";
import type { Cluster } from "@/lib/types";
import { makeProjector, PRIORITY_COLOR } from "@/lib/geo";

const WIDTH = 1000;
const HEIGHT = 640;

type Props = {
  clusters: Cluster[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  showLabels?: boolean;
  showReportDots?: boolean;
  minSpanM?: number;
};

export default function ClusterMap({ clusters, selectedId, onSelect, showLabels = true, showReportDots = false, minSpanM = 250 }: Props) {
  const projector = useMemo(() => makeProjector(
    clusters.flatMap((cluster) => [{ lat: cluster.centerLatitude, lng: cluster.centerLongitude }, ...cluster.reports.map((report) => ({ lat: report.latitude, lng: report.longitude }))]),
    WIDTH, HEIGHT, 70, minSpanM,
  ), [clusters, minSpanM]);

  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="map-svg" role="img" aria-label="Incident cluster map">
      <defs><pattern id="cluster-grid" width="50" height="50" patternUnits="userSpaceOnUse"><path d="M 50 0 L 0 0 0 50" fill="none" stroke="rgba(0,0,0,.05)" strokeWidth="1" /></pattern></defs>
      <rect width={WIDTH} height={HEIGHT} fill="url(#cluster-grid)" />
      {clusters.map((cluster) => {
        const { x, y } = projector.toXY({ lat: cluster.centerLatitude, lng: cluster.centerLongitude });
        const radius = Math.max(24, cluster.radiusMeters * projector.scale);
        const color = PRIORITY_COLOR[cluster.priority];
        const pending = cluster.status === "Submitted";
        const selected = cluster.clusterId === selectedId;
        return (
          <g key={cluster.clusterId} onClick={() => onSelect?.(cluster.clusterId)} style={{ cursor: onSelect ? "pointer" : "default" }}>
            <circle cx={x} cy={y} r={radius} fill={color} fillOpacity={0.25} stroke={selected ? "#7A1315" : pending ? "#2563EB" : color} strokeWidth={selected ? 4 : 2} strokeDasharray={pending && !selected ? "8 6" : undefined} />
            {showReportDots && cluster.reports.map((report) => {
              const point = projector.toXY({ lat: report.latitude, lng: report.longitude });
              return <circle key={report.reportId} cx={point.x} cy={point.y} r={7} fill={color} stroke="#fff" strokeWidth={1.5} />;
            })}
            <title>{`${cluster.clusterId} · ${cluster.zone ?? "—"} · ${cluster.reportCount} ${cluster.reportCount === 1 ? "report" : "reports"}`}</title>
            {showLabels && (selected || cluster.reportCount > 1) && <text x={x} y={y} textAnchor="middle" className="map-label"><tspan x={x} dy="-0.2em">{cluster.clusterId}</tspan><tspan x={x} dy="1.25em" className="map-label-sub">{cluster.zone ?? "—"} · {cluster.reportCount} reports</tspan></text>}
          </g>
        );
      })}
    </svg>
  );
}
