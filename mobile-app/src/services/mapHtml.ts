import { colors } from "../theme";

export type MapPoint = {
  latitude: number;
  longitude: number;
  color: string;
  radius: number;
  title: string;
  detail: string;
  /** Permanent label drawn above the marker (used for the resident's own house). */
  label?: string;
};

export function esc(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/**
 * Builds a self-contained Leaflet page for react-native-webview.
 * The app renders maps through a WebView because Expo Go ships an expired
 * Google Maps key, so native MapView tiles come out black on device.
 *
 * `interactive: false` renders a static preview (no drag/zoom/popups) for
 * cards that are only meant to be tapped to open the full map screen.
 */
export function buildMapHtml(
  center: { latitude: number; longitude: number },
  zoom: number,
  points: MapPoint[],
  options: { interactive?: boolean } = {},
): string {
  const interactive = options.interactive !== false;
  const mapOptions = interactive
    ? "{zoomControl:true}"
    : "{zoomControl:false,attributionControl:true,dragging:false,scrollWheelZoom:false,doubleClickZoom:false,touchZoom:false,keyboard:false,boxZoom:false}";
  const bind = interactive
    ? `m.bindPopup('<b>'+p.title+'</b><br/>'+p.detail);`
    : "";
  return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />`
    + `<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />`
    + `<style>html,body,#m{height:100%;margin:0;padding:0;background:#e9ede6}.leaflet-container{font:12px/1.4 system-ui,sans-serif}`
    + `.leaflet-tooltip.own-label{background:${colors.maroon};color:${colors.white};border:none;font-weight:700;padding:3px 8px;border-radius:6px;box-shadow:0 1px 4px rgba(0,0,0,.35);white-space:nowrap}`
    + `.leaflet-tooltip.own-label:before{display:none}</style></head><body><div id="m"></div>`
    + `<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script><script>`
    + `var map=L.map('m',${mapOptions}).setView([${center.latitude},${center.longitude}],${zoom});`
    + `L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap contributors'}).addTo(map);`
    + `var PTS=${JSON.stringify(points)};`
    + `PTS.forEach(function(p){var m=L.circleMarker([p.latitude,p.longitude],{radius:p.radius,color:'#ffffff',weight:2,fillColor:p.color,fillOpacity:0.95}).addTo(map);`
    + `if(p.label){m.bindTooltip(p.label,{permanent:true,direction:'top',offset:[0,-p.radius-3],className:'own-label'});}`
    + bind
    + `});`
    + `</script></body></html>`;
}
