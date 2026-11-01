export type LatLng = { lat: number; lng: number };

export function makeProjector(points: LatLng[], width: number, height: number, pad = 70, minSpan = 250) {
  const values = points.length ? points : [{ lat: 13.716877, lng: 121.076546 }];
  const latitudeCenter = values.reduce((sum, point) => sum + point.lat, 0) / values.length;
  const metersPerLongitude = 111320 * Math.cos((latitudeCenter * Math.PI) / 180);
  const metersPerLatitude = 110574;
  const xs = values.map((point) => point.lng * metersPerLongitude);
  const ys = values.map((point) => -point.lat * metersPerLatitude);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const spanX = Math.max(maxX - minX, minSpan);
  const spanY = Math.max(maxY - minY, minSpan);
  const scale = Math.min((width - 2 * pad) / spanX, (height - 2 * pad) / spanY);
  const offsetX = width / 2 - ((minX + maxX) / 2) * scale;
  const offsetY = height / 2 - ((minY + maxY) / 2) * scale;

  return {
    scale,
    toXY: (point: LatLng) => ({ x: point.lng * metersPerLongitude * scale + offsetX, y: -point.lat * metersPerLatitude * scale + offsetY }),
    toLatLng: (x: number, y: number): LatLng => ({ lng: (x - offsetX) / scale / metersPerLongitude, lat: -((y - offsetY) / scale) / metersPerLatitude }),
  };
}

export const PRIORITY_COLOR = { Red: "#D62828", Orange: "#F28C1B", Green: "#2E9B57" } as const;
