"use client";
import { useEffect, useMemo } from "react";
import L from "leaflet";
import { Circle, MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import DisasterIcon, { disasterIconSrc } from "@/components/DisasterIcon";
import type { AdminReport, Cluster } from "@/lib/types";
import { PRIORITY_COLOR } from "@/lib/geo";
import { typeIcon } from "@/lib/format";

const FALLBACK_CENTER: [number, number] = [13.716877, 121.076546];

type Props = {
  clusters: Cluster[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  showReportDots?: boolean;
};

function reportIcon(report: AdminReport) {
  const color = PRIORITY_COLOR[report.priority];
  const icon = disasterIconSrc(report.disasterType);
  return L.divIcon({
    className: "disaster-pin",
    html: `<span style="border-color:${color}">${icon ? `<img src="${icon}" width="20" height="20" alt="">` : typeIcon(report.disasterType)}</span>`,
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

/** Keep the map's top-left corner free for the stat-chip overlay. */
function ZoomPosition() {
  const map = useMap();
  useEffect(() => {
    map.zoomControl?.setPosition("bottomright");
  }, [map]);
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
    <MapContainer center={center} zoom={15} scrollWheelZoom style={{ height: "100%", width: "100%" }}>
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      />
      <PanToSelected clusters={clusters} selectedId={selectedId} />
      <ZoomPosition />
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
              <DisasterIcon type={report.disasterType} /> {report.disasterType ?? "Other"} · {report.ticket}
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
