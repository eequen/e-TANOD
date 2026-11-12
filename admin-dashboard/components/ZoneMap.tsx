"use client";
import { useEffect, useMemo, useRef } from "react";
import L from "leaflet";
import { Circle, CircleMarker, MapContainer, Polygon, TileLayer, useMap, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { PRIORITY_COLOR, type LatLng } from "@/lib/geo";

export type Zone =
  | { mode: "polygon"; points: LatLng[] }
  | { mode: "circle"; center: LatLng | null; radiusM: number }
  | { mode: "purok"; name: string };

type HouseholdPoint = LatLng & { zone?: string | null };
type ReportPoint = { lat: number; lng: number; priority: "Red" | "Orange" | "Green" };

type Props = {
  households: HouseholdPoint[];
  reports: ReportPoint[];
  zone: Zone;
  onChange: (zone: Zone) => void;
};

const FALLBACK_CENTER: [number, number] = [13.716877, 121.076546];
const MAROON = "#A71C1F";

/** Zoom to fit the barangay's households and open reports once they arrive. */
function FitToData({ households, reports }: { households: HouseholdPoint[]; reports: ReportPoint[] }) {
  const map = useMap();
  const fitted = useRef(false);
  useEffect(() => {
    if (fitted.current) return;
    const points: L.LatLngExpression[] = [
      ...households.map((household) => [household.lat, household.lng] as [number, number]),
      ...reports.map((report) => [report.lat, report.lng] as [number, number]),
    ];
    if (points.length === 0) return;
    fitted.current = true;
    map.fitBounds(L.latLngBounds(points), { padding: [36, 36], maxZoom: 17 });
  }, [map, households, reports]);
  return null;
}

/** Click the map to place a radius center or add a polygon corner. */
function ZoneClickHandler({ zone, onChange }: { zone: Zone; onChange: (zone: Zone) => void }) {
  const handlers = useMemo(() => ({
    click: (event: L.LeafletMouseEvent) => {
      if (zone.mode === "purok") return;
      const point = { lat: event.latlng.lat, lng: event.latlng.lng };
      if (zone.mode === "polygon") onChange({ ...zone, points: [...zone.points, point] });
      else onChange({ ...zone, center: point });
    },
  }), [zone, onChange]);
  useMapEvents(handlers);
  return null;
}

export default function ZoneMap({ households, reports, zone, onChange }: Props) {
  const purok = zone.mode === "purok" && zone.name.trim() ? zone.name.trim().toLowerCase() : null;
  const polygon = zone.mode === "polygon" ? zone.points : [];
  const center = zone.mode === "circle" ? zone.center : null;

  return (
    <MapContainer className="zone-map" center={FALLBACK_CENTER} zoom={15} scrollWheelZoom={false} doubleClickZoom={false}>
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      />
      <FitToData households={households} reports={reports} />
      <ZoneClickHandler zone={zone} onChange={onChange} />
      {households.map((household, index) => {
        const inPurok = purok !== null && household.zone?.trim().toLowerCase() === purok;
        return (
          <CircleMarker
            key={`house-${index}`}
            center={[household.lat, household.lng]}
            radius={inPurok ? 5 : 3}
            interactive={false}
            pathOptions={{ color: "#ffffff", weight: 1, fillColor: inPurok ? MAROON : "#8a8a8a", fillOpacity: inPurok ? 1 : 0.5 }}
          />
        );
      })}
      {reports.map((report, index) => (
        <CircleMarker
          key={`report-${index}`}
          center={[report.lat, report.lng]}
          radius={9}
          interactive={false}
          pathOptions={{ color: "#ffffff", weight: 2, fillColor: PRIORITY_COLOR[report.priority], fillOpacity: 1 }}
        />
      ))}
      {polygon.length > 0 && <>
        <Polygon positions={polygon.map((point) => [point.lat, point.lng] as [number, number])} pathOptions={{ color: MAROON, weight: 3, fillColor: MAROON, fillOpacity: 0.18 }} />
        {polygon.map((point, index) => (
          <CircleMarker key={`vertex-${index}`} center={[point.lat, point.lng]} radius={6} interactive={false} pathOptions={{ color: MAROON, weight: 3, fillColor: "#ffffff", fillOpacity: 1 }} />
        ))}
      </>}
      {center && zone.mode === "circle" && <>
        <Circle center={[center.lat, center.lng]} radius={zone.radiusM} pathOptions={{ color: MAROON, weight: 3, fillColor: MAROON, fillOpacity: 0.18 }} />
        <CircleMarker center={[center.lat, center.lng]} radius={6} interactive={false} pathOptions={{ color: MAROON, weight: 0, fillColor: MAROON, fillOpacity: 1 }} />
      </>}
    </MapContainer>
  );
}
