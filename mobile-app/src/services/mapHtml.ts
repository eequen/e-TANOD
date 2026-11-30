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
  /** Renders a teardrop pin icon (inline SVG) instead of a circle marker. */
  shape?: "pin";
};

export type MapArea = {
  shape: "circle" | "polygon";
  color: string;
  title: string;
  detail: string;
  center?: { latitude: number; longitude: number };
  radiusMeters?: number;
  points?: { latitude: number; longitude: number }[];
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
  options: {
    interactive?: boolean;
    fitBounds?: { minLat: number; minLng: number; maxLat: number; maxLng: number } | null;
    areas?: MapArea[];
    zoomControlPosition?: "topleft" | "bottomright";
  } = {},
): string {
  const interactive = options.interactive !== false;
  const zoomPosition = options.zoomControlPosition ?? "topleft";
  const mapOptions = interactive
    ? `{zoomControl:false${zoomPosition === "bottomright" ? ",attributionControl:false" : ""}}`
    : "{zoomControl:false,attributionControl:true,dragging:false,scrollWheelZoom:false,doubleClickZoom:false,touchZoom:false,keyboard:false,boxZoom:false}";
  const zoomScript = interactive ? `L.control.zoom({position:'${zoomPosition}'}).addTo(map);` : "";
  const attributionScript = interactive && zoomPosition === "bottomright"
    ? `L.control.attribution({position:'bottomleft'}).addTo(map);`
    : "";
  const fit = options.fitBounds
    ? `map.fitBounds([[${options.fitBounds.minLat},${options.fitBounds.minLng}],[${options.fitBounds.maxLat},${options.fitBounds.maxLng}]],{padding:[36,36],maxZoom:16});`
    : "";
  const bind = interactive
    ? `m.bindPopup('<b>'+p.title+'</b><br/>'+p.detail);`
    : "";
  const areas = JSON.stringify(options.areas ?? []);
  return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />`
    + `<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />`
    + `<style>html,body,#m{height:100%;margin:0;padding:0;background:#e9ede6}.leaflet-container{font:12px/1.4 system-ui,sans-serif}`
    + `.leaflet-tooltip.own-label{background:${colors.maroon};color:${colors.white};border:none;font-weight:700;padding:3px 8px;border-radius:6px;box-shadow:0 1px 4px rgba(0,0,0,.35);white-space:nowrap}`
    + `.leaflet-tooltip.own-label:before{display:none}</style></head><body><div id="m"></div>`
    + `<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script><script>`
    + `var map=L.map('m',${mapOptions}).setView([${center.latitude},${center.longitude}],${zoom});window.__etanodResidentMap=map;`
    + zoomScript + attributionScript
    + `L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap contributors'}).addTo(map);`
    + `var PTS=${JSON.stringify(points)};`
    + `var ARS=${areas};`
    + `ARS.forEach(function(a){var layer;if(a.shape==='circle'){layer=L.circle([a.center.latitude,a.center.longitude],{radius:a.radiusMeters,color:a.color,weight:3,fillColor:a.color,fillOpacity:.2});}`
    + `else{layer=L.polygon(a.points.map(function(p){return[p.latitude,p.longitude]}),{color:a.color,weight:3,fillColor:a.color,fillOpacity:.2});}`
    + `layer.addTo(map);${interactive ? `layer.bindPopup('<b>'+a.title+'</b><br/>'+a.detail);` : ""}});`
    + `PTS.forEach(function(p){var m;var tipOffset=-p.radius-3;`
    + `if(p.shape==='pin'){var w=Math.max(22,Math.round(p.radius*2.4));var h=Math.round(w*1.28);tipOffset=-(h+4);`
    + `m=L.marker([p.latitude,p.longitude],{icon:L.divIcon({className:'',html:'<svg width="'+w+'" height="'+h+'" viewBox="0 0 28 36" style="filter:drop-shadow(0 1px 2px rgba(0,0,0,.35))"><path d="M14 1C7.4 1 2 6.4 2 13c0 9.2 12 21 12 21s12-11.8 12-21C26 6.4 20.6 1 14 1z" fill="'+p.color+'" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/><circle cx="14" cy="13" r="4.5" fill="#ffffff"/></svg>',iconSize:[w,h],iconAnchor:[w/2,h-1],popupAnchor:[0,-h]})}).addTo(map);`
    + `}else{m=L.circleMarker([p.latitude,p.longitude],{radius:p.radius,color:'#ffffff',weight:2,fillColor:p.color,fillOpacity:0.95}).addTo(map);}`
    + `if(p.label){m.bindTooltip(p.label,{permanent:true,direction:'top',offset:[0,tipOffset],className:'own-label'});}`
    + bind
    + `});`
    + fit
    + `</script></body></html>`;
}
