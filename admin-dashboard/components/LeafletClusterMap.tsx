"use client";
import { useEffect, useMemo } from "react";
import L from "leaflet";
import { Circle, MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import type { AdminReport, Cluster } from "@/lib/types";
import { PRIORITY_COLOR } from "@/lib/geo";
import { typeIcon } from "@/lib/format";

const FALLBACK_CENTER: [number, number] = [13.7625, 121.06];

type Props = {
  clusters: Cluster[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  showReportDots?: boolean;
};

function reportIcon(report: AdminReport) {
  const color = PRIORITY_COLOR[report.priority];
  return L.divIcon({
    className: "disaster-pin",
    html: `<span style="border-color:${color}">${typeIcon(report.disasterType)}</span>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    popupAnchor: [0, -14],
  });
}

function PanToSelected({ clusters, selectedId }: { clusters: Cluster[]; selectedId?: string | null }) {
  const map = useMap();
  useEffect(() => {
    const target = clusters.find((cluster) => cluster.clusterId === selectedId);
    if (target) map.flyTo([target.centerLatitude, target.centerLongitude], Math.max(map.getZoom(), 15), { duration: 0.6 });
  }, [map, clusters, selectedId]);
  return null;
}

export default function LeafletClusterMap({ clusters, selectedId, onSelect, showReportDots = true }: Props) {
  const icons = useMemo(() => {
    const cache = new Map<number, L.DivIcon>();
    for (const cluster of clusters) {
      for (const report of cluster.reports) {
        if (!cache.has(report.reportId)) cache.set(report.reportId, reportIcon(report));
      }
    }
    return cache;
  }, [clusters]);

  const selected = clusters.find((cluster) => cluster.clusterId === selectedId) ?? clusters[0];
  const center: [number, number] = selected ? [selected.centerLatitude, selected.centerLongitude] : FALLBACK_CENTER;

  return (
    <MapContainer center={center} zoom={15} scrollWheelZoom style={{ height: "100%", minHeight: 480, width: "100%" }}>
      <TileLayer
        url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
      />
      <PanToSelected clusters={clusters} selectedId={selectedId} />
      {clusters.map((cluster) => (
        <Circle
          key={cluster.clusterId}
          center={[cluster.centerLatitude, cluster.centerLongitude]}
          radius={Math.max(cluster.radiusMeters, 50)}
          pathOptions={{
            color: PRIORITY_COLOR[cluster.priority],
            weight: cluster.clusterId === selectedId ? 4 : 2,
            fillOpacity: 0.15,
          }}
          eventHandlers={{ click: () => onSelect?.(cluster.clusterId) }}
        />
      ))}
      {(showReportDots ? clusters : []).flatMap((cluster) =>
        cluster.reports.map((report) => (
          <Marker
            key={report.reportId}
            position={[report.latitude, report.longitude]}
            icon={icons.get(report.reportId) ?? reportIcon(report)}
            eventHandlers={{ click: () => onSelect?.(cluster.clusterId) }}
          >
            <Popup>
              {typeIcon(report.disasterType)} {report.disasterType ?? "Other"} · {report.ticket}
              <br />
              {cluster.clusterId} · {report.status}
              <br />
              {report.latitude.toFixed(5)}, {report.longitude.toFixed(5)}
            </Popup>
          </Marker>
        )),
      )}
    </MapContainer>
  );
}
