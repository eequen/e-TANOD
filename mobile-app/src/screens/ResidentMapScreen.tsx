import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import * as Location from "expo-location";
import { WebView } from "react-native-webview";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { LocateFixed, MapPin, Navigation, TriangleAlert } from "lucide-react-native";
import { ErrorBanner } from "../components/ErrorBanner";
import { ScreenHeader } from "../components/ScreenHeader";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { getErrorMessage, householdsApi, HouseholdInfo, reportsApi, CasualtyReport } from "../services/api";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "ResidentMap">;
const DEFAULT_CENTER = { latitude: 13.716877, longitude: 121.076546 };

type MapPoint = {
  latitude: number;
  longitude: number;
  color: string;
  radius: number;
  title: string;
  detail: string;
};

function priorityColor(priorityTag: CasualtyReport["priorityTag"]): string {
  if (priorityTag === "Red") return colors.red;
  if (priorityTag === "Orange") return colors.pinOrange;
  return colors.green;
}

function esc(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function buildMapHtml(center: { latitude: number; longitude: number }, zoom: number, points: MapPoint[]): string {
  return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />`
    + `<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />`
    + `<style>html,body,#m{height:100%;margin:0;padding:0;background:#e9ede6}.leaflet-container{font:12px/1.4 system-ui,sans-serif}</style></head><body><div id="m"></div>`
    + `<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script><script>`
    + `var map=L.map('m',{zoomControl:true}).setView([${center.latitude},${center.longitude}],${zoom});`
    + `L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap contributors'}).addTo(map);`
    + `var PTS=${JSON.stringify(points)};`
    + `PTS.forEach(function(p){L.circleMarker([p.latitude,p.longitude],{radius:p.radius,color:'#ffffff',weight:2,fillColor:p.color,fillOpacity:0.95}).addTo(map).bindPopup('<b>'+p.title+'</b><br/>'+p.detail);});`
    + `</script></body></html>`;
}

export default function ResidentMapScreen({ navigation: _navigation }: Props) {
  const { session } = useAuth();
  const [households, setHouseholds] = useState<HouseholdInfo[]>([]);
  const [reports, setReports] = useState<CasualtyReport[]>([]);
  const [userLoc, setUserLoc] = useState<{ latitude: number; longitude: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const home = session?.household;

  useEffect(() => {
    let active = true;
    Promise.all([householdsApi.list(), reportsApi.list()])
      .then(([householdRows, reportRows]) => {
        if (!active) return;
        setHouseholds(householdRows);
        setReports(reportRows);
      })
      .catch((cause) => { if (active) setError(getErrorMessage(cause)); })
      .finally(() => { if (active) setLoading(false); });
    Location.requestForegroundPermissionsAsync()
      .then((permission) => {
        if (permission.status !== "granted") return null;
        return Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      })
      .then((position) => {
        if (active && position) setUserLoc({ latitude: position.coords.latitude, longitude: position.coords.longitude });
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  const center = home ? { latitude: home.latitude, longitude: home.longitude } : DEFAULT_CENTER;

  const html = useMemo(() => {
    const points: MapPoint[] = households.map((household) => ({
      latitude: household.latitude,
      longitude: household.longitude,
      color: household.householdId === home?.householdId ? colors.maroon : colors.pinOrange,
      radius: household.householdId === home?.householdId ? 10 : 7,
      title: esc(household.householdId === home?.householdId ? "Your household" : `Household ${household.householdId}`),
      detail: esc(household.address),
    }));
    for (const report of reports) {
      points.push({
        latitude: report.latitude,
        longitude: report.longitude,
        color: priorityColor(report.priorityTag),
        radius: 8,
        title: esc(`Report ${report.reportId} (${report.disasterType ?? "Incident"})`),
        detail: esc(report.status),
      });
    }
    if (userLoc) {
      points.push({ latitude: userLoc.latitude, longitude: userLoc.longitude, color: "#2563eb", radius: 8, title: "You are here", detail: "GPS location" });
    }
    return buildMapHtml(center, home ? 16 : 15, points);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [households, reports, userLoc, home?.householdId]);

  const openDirections = () => {
    if (!home) return;
    const query = `${home.latitude},${home.longitude}`;
    void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`);
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScreenHeader title="Resident map" onBack={() => _navigation.goBack()} />
      <View style={styles.mapWrap}>
        <WebView source={{ html }} style={styles.map} javaScriptEnabled domStorageEnabled originWhitelist={["*"]} />
        {loading && <View style={styles.loading}><ActivityIndicator size="large" color={colors.maroon} /><Txt size={12} weight="semibold">Loading households and reports…</Txt></View>}
        {error && <View style={styles.error}><ErrorBanner message={error} /></View>}
        <View style={styles.legend}>
          <View style={styles.legendRow}><MapPin size={14} color={colors.maroon} /><Txt size={10}>Your household</Txt></View>
          <View style={styles.legendRow}><TriangleAlert size={14} color={colors.pinOrange} /><Txt size={10}>Casualty report</Txt></View>
        </View>
        <Pressable style={styles.locate} onPress={openDirections} accessibilityRole="button" accessibilityLabel="Open your location in maps"><LocateFixed size={20} color={colors.maroon} /></Pressable>
      </View>
      <View style={styles.footer}>
        <View style={styles.footerText}><Txt size={14} weight="bold">{home?.zone ?? "Barangay Tabangao Ambulong"}</Txt><Txt size={10} color={colors.muted} numberOfLines={1}>{home?.address ?? "Household location is not linked to this account"}</Txt></View>
        <Pressable onPress={openDirections} style={styles.directions} accessibilityRole="button"><Navigation size={17} color={colors.white} /><Txt size={11} weight="bold" color={colors.white}>Directions</Txt></Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  mapWrap: { flex: 1, position: "relative" },
  map: { flex: 1 },
  loading: { position: "absolute", alignSelf: "center", top: 18, flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderRadius: 10, backgroundColor: colors.white },
  error: { position: "absolute", top: 10, left: 10, right: 10 },
  legend: { position: "absolute", left: 12, bottom: 12, gap: 7, padding: 10, borderRadius: 9, backgroundColor: colors.white },
  legendRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  locate: { position: "absolute", right: 13, bottom: 15, width: 42, height: 42, alignItems: "center", justifyContent: "center", borderRadius: 22, backgroundColor: colors.white },
  footer: { flexDirection: "row", alignItems: "center", gap: 10, padding: 13, borderTopWidth: 1, borderColor: colors.border },
  footerText: { flex: 1, gap: 4 },
  directions: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 8, backgroundColor: colors.maroon },
});
