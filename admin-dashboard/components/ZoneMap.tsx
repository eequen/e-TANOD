"use client";
import { useMemo, useRef } from "react";
import { makeProjector, PRIORITY_COLOR, type LatLng } from "@/lib/geo";

const WIDTH = 1000;
const HEIGHT = 700;
export type Zone =
  | { mode: "polygon"; points: LatLng[] }
  | { mode: "circle"; center: LatLng | null; radiusM: number }
  | { mode: "purok"; name: string };

type HouseholdPoint = LatLng & { zone?: string | null };

type Props = {
  households: HouseholdPoint[];
  reports: { lat: number; lng: number; priority: "Red" | "Orange" | "Green" }[];
  zone: Zone;
  onChange: (zone: Zone) => void;
};

export default function ZoneMap({ households, reports, zone, onChange }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const projector = useMemo(() => makeProjector([...households, ...reports.map((report) => ({ lat: report.lat, lng: report.lng }))], WIDTH, HEIGHT), [households, reports]);

  function handleClick(event: React.MouseEvent<SVGSVGElement>) {
    if (zone.mode === "purok") return;
    const svg = svgRef.current;
    const matrix = svg?.getScreenCTM();
    if (!svg || !matrix) return;
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const local = point.matrixTransform(matrix.inverse());
    const coordinate = projector.toLatLng(local.x, local.y);
    if (zone.mode === "polygon") onChange({ ...zone, points: [...zone.points, coordinate] });
    else onChange({ ...zone, center: coordinate });
  }

  const polygon = zone.mode === "polygon" ? zone.points.map((point) => projector.toXY(point)) : [];
  const center = zone.mode === "circle" && zone.center ? projector.toXY(zone.center) : null;
  const purok = zone.mode === "purok" && zone.name.trim() ? zone.name.trim().toLowerCase() : null;

  return (
    <svg ref={svgRef} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="map-svg zone-map" onClick={handleClick} role="img" aria-label="Broadcast zone map">
      <rect width={WIDTH} height={HEIGHT} fill="transparent" />
      {households.map((household, index) => {
        const point = projector.toXY(household);
        const inPurok = purok !== null && household.zone?.trim().toLowerCase() === purok;
        return <circle key={`house-${index}`} cx={point.x} cy={point.y} r={inPurok ? 5 : 3} fill={inPurok ? "#A71C1F" : "#8a8a8a"} opacity={inPurok ? 1 : 0.5} />;
      })}
      {reports.map((report, index) => {
        const point = projector.toXY(report);
        return <circle key={`report-${index}`} cx={point.x} cy={point.y} r={9} fill={PRIORITY_COLOR[report.priority]} stroke="#fff" strokeWidth={2} />;
      })}
      {polygon.length > 0 && <g><polygon points={polygon.map((point) => `${point.x},${point.y}`).join(" ")} fill="#A71C1F" fillOpacity={0.18} stroke="#A71C1F" strokeWidth={3} strokeLinejoin="round" />{polygon.map((point, index) => <circle key={index} cx={point.x} cy={point.y} r={6} fill="#fff" stroke="#A71C1F" strokeWidth={3} />)}</g>}
      {center && zone.mode === "circle" && <g><circle cx={center.x} cy={center.y} r={zone.radiusM * projector.scale} fill="#A71C1F" fillOpacity={0.18} stroke="#A71C1F" strokeWidth={3} /><circle cx={center.x} cy={center.y} r={6} fill="#A71C1F" /></g>}
    </svg>
  );
}
