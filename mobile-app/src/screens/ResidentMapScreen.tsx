import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Linking, Pressable, StyleSheet, View } from "react-native";
import * as Location from "expo-location";
import { WebView } from "react-native-webview";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { LocateFixed, MapPin, Navigation, ShieldCheck } from "lucide-react-native";
import { GradientHeader } from "../components/GradientHeader";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { usePolling } from "../hooks/usePolling";
import { bulletinVisibleToPurok } from "../hooks/useUnreadBulletins";
import { RootStackParamList } from "../navigation/types";
import {
  broadcastsApi,
  BroadcastFeedItem,
  evacuationCentersApi,
  EvacuationCenter,
  getErrorMessage,
  MapReport,
  reportsApi,
} from "../services/api";
import { buildMapHtml, esc, MapArea, MapPoint } from "../services/mapHtml";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "ResidentMap">;
const DEFAULT_CENTER = { latitude: 13.716877, longitude: 121.076546 };
const GPS_COLOR = "#2563eb";
const EVAC_COLOR = "#0f766e";
const AREA_COLOR = { Evacuate: "#D62828", Advisory: "#F28C1B", "All clear": "#2E9B57" } as const;
const PRIORITY_COLOR = { Red: "#D62828", Orange: "#F28C1B", Green: "#2E9B57" } as const;

function formatDistance(meters: number): string {
  return meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1)} km`;
}

/** Great-circle distance in meters (same formula as the backend). */
function haversineMeters(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/**
 * Household and live-location pins sit behind toggle chips; evacuation
 * centers are fetched once and pinned in a third colour. Distance is measured
 * from live GPS when it is on, otherwise from the household, so the pins and
 * the popup distances always match the reference the resident can see.
 */
export default function ResidentMapScreen({ navigation: _navigation }: Props) {
  const { session } = useAuth();
  const [userLoc, setUserLoc] = useState<{ latitude: number; longitude: number } | null>(null);
  const [showHousehold, setShowHousehold] = useState(true);
  const [showEvac, setShowEvac] = useState(true);
  const [showSafetyAreas, setShowSafetyAreas] = useState(true);
  const [showReports, setShowReports] = useState(true);
  const [evacCenters, setEvacCenters] = useState<EvacuationCenter[]>([]);
  const [broadcasts, setBroadcasts] = useState<BroadcastFeedItem[]>([]);
  const [mapReports, setMapReports] = useState<MapReport[]>([]);
  const [safetyNotice, setSafetyNotice] = useState<string | null>(null);
  const [evacNotice, setEvacNotice] = useState<string | null>(null);
  const [liveOn, setLiveOn] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  const watchRef = useRef<Location.LocationSubscription | null>(null);
  const home = session?.household;

  // Live location runs only while the toggle is on: one fix when enabled,
  // then the pin keeps following the resident until it is turned off.
  useEffect(() => {
    if (!liveOn) return;
    let cancelled = false;
    (async () => {
      try {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (permission.status !== "granted") {
          if (!cancelled) {
            setLocationNotice("Location permission was not granted. Your location is not shown.");
            setLiveOn(false);
          }
          return;
        }
        const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        if (cancelled) return;
        setUserLoc({ latitude: position.coords.latitude, longitude: position.coords.longitude });
        watchRef.current = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.Balanced },
          (next) => {
            if (!cancelled) {
              setUserLoc({ latitude: next.coords.latitude, longitude: next.coords.longitude });
            }
          }
        );
      } catch (cause) {
        if (!cancelled) {
          setLocationNotice(getErrorMessage(cause));
          setLiveOn(false);
        }
      }
    })();
    return () => {
      cancelled = true;
      watchRef.current?.remove();
      watchRef.current = null;
    };
  }, [liveOn]);

  // Centers are static rows, so one fetch is enough for the session.
  useEffect(() => {
    let cancelled = false;
    evacuationCentersApi.list()
      .then((centers) => {
        if (!cancelled) {
          setEvacCenters(centers);
          setEvacNotice(null);
        }
      })
      .catch(() => { if (!cancelled) setEvacNotice("Couldn't load evacuation centers."); });
    return () => { cancelled = true; };
  }, []);

  const refreshSafetyLayers = useCallback(async () => {
    const [reportsResult, broadcastsResult] = await Promise.allSettled([
      reportsApi.map(),
      broadcastsApi.list(50),
    ]);
    const failures: string[] = [];
    if (reportsResult.status === "fulfilled") setMapReports(reportsResult.value);
    else failures.push("active incidents");
    if (broadcastsResult.status === "fulfilled") setBroadcasts(broadcastsResult.value);
    else failures.push("broadcast zones");
    setSafetyNotice(failures.length ? `Couldn't load ${failures.join(" and ")}. Try again later.` : null);
  }, []);

  useEffect(() => { void refreshSafetyLayers(); }, [refreshSafetyLayers]);
  usePolling(refreshSafetyLayers, 30000);

  const center = home ? { latitude: home.latitude, longitude: home.longitude } : DEFAULT_CENTER;
  // Distances follow live GPS when it is on, otherwise the household.
  const reference = liveOn && userLoc ? userLoc : home;
  const visibleBroadcasts = broadcasts.filter((item) => bulletinVisibleToPurok(item, home?.zone ?? null));

  const html = useMemo(() => {
    const points: MapPoint[] = [];
    const areas: MapArea[] = [];
    const tracked: { latitude: number; longitude: number }[] = [];
    const include = (point: { latitude: number; longitude: number }) => { tracked.push(point); };

    if (showReports) {
      mapReports.forEach((report) => {
        const point = { latitude: Number(report.latitude), longitude: Number(report.longitude) };
        points.push({
          ...point,
          color: PRIORITY_COLOR[report.priorityTag],
          radius: 8,
          title: esc(`${report.disasterType ?? "Open incident"} · ${report.priorityTag} priority`),
          detail: esc(`Open incident · ${report.priorityTag} assigned priority`),
        });
        include(point);
      });
    }

    if (showSafetyAreas) {
      visibleBroadcasts.forEach((item) => {
        const color = AREA_COLOR[item.kind as keyof typeof AREA_COLOR];
        const zone = item.zone;
        if (!color || !zone) return;
        const title = esc(item.title);
        const detail = esc(`${item.kind} alert area${zone.type === "purok" ? ` · ${zone.name ?? item.zoneName ?? ""}` : ""}`);
        if (zone.type === "circle" && zone.centerLat != null && zone.centerLng != null && zone.radiusM != null) {
          const centerPoint = { latitude: zone.centerLat, longitude: zone.centerLng };
          areas.push({ shape: "circle", center: centerPoint, radiusMeters: zone.radiusM, color, title, detail });
          include(centerPoint);
          include({
            latitude: zone.centerLat + zone.radiusM / 111_320,
            longitude: zone.centerLng + zone.radiusM / (111_320 * Math.cos((zone.centerLat * Math.PI) / 180)),
          });
          include({
            latitude: zone.centerLat - zone.radiusM / 111_320,
            longitude: zone.centerLng - zone.radiusM / (111_320 * Math.cos((zone.centerLat * Math.PI) / 180)),
          });
        } else if (zone.type === "polygon" && zone.points && zone.points.length >= 3) {
          const polygonPoints = zone.points.map((point) => ({ latitude: point.lat, longitude: point.lng }));
          areas.push({ shape: "polygon", points: polygonPoints, color, title, detail });
          polygonPoints.forEach(include);
        }
      });
    }

    if (showEvac) {
      evacCenters.forEach((evac) => {
        const point = { latitude: Number(evac.latitude), longitude: Number(evac.longitude) };
        const distance = reference ? haversineMeters(reference, point) : null;
        const bits = [esc(evac.address ?? evac.barangay ?? evac.municipality)];
        if (distance !== null) bits.push(`${formatDistance(distance)} away`);
        if (evac.capacity) bits.push(`Capacity ~${evac.capacity}`);
        points.push({
          ...point,
          color: EVAC_COLOR,
          radius: 11,
          shape: "pin",
          title: evac.name,
          detail: bits.join("<br/>"),
        });
        include(point);
      });
    }
    if (home && showHousehold) {
      points.push({
        latitude: home.latitude,
        longitude: home.longitude,
        color: colors.maroon,
        radius: 12,
        shape: "pin",
        title: "My house",
        detail: esc(home.address),
        label: "🏠 My house",
      });
      include({ latitude: home.latitude, longitude: home.longitude });
    }
    if (liveOn && userLoc) {
      points.push({
        latitude: userLoc.latitude,
        longitude: userLoc.longitude,
        color: GPS_COLOR,
        radius: 8,
        shape: "pin",
        title: "You are here",
        detail: "Live GPS location",
      });
      include(userLoc);
    }
    if (home) include({ latitude: home.latitude, longitude: home.longitude });
    // Keep alerts, active incidents and the household in the same initial view.
    let fitBounds: { minLat: number; minLng: number; maxLat: number; maxLng: number } | null = null;
    if (tracked.length > 1) {
      fitBounds = {
        minLat: Math.min(...tracked.map((p) => p.latitude)),
        minLng: Math.min(...tracked.map((p) => p.longitude)),
        maxLat: Math.max(...tracked.map((p) => p.latitude)),
        maxLng: Math.max(...tracked.map((p) => p.longitude)),
      };
    }
    return buildMapHtml(center, home ? 16 : 15, points, { fitBounds, areas });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showHousehold, showEvac, showSafetyAreas, showReports, liveOn, userLoc, evacCenters, mapReports, visibleBroadcasts, reference, home?.householdId, home?.latitude, home?.longitude]);

  const openDirections = () => {
    if (!home) return;
    const query = `${home.latitude},${home.longitude}`;
    void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`);
  };

  const toggleLive = () => {
    setLocationNotice(null);
    setLiveOn((on) => !on);
  };

  return (
    <View style={styles.screen}>
      <GradientHeader
        eyebrow="YOUR BARANGAY"
        title="Resident map"
        subtitle="Household, live location and evacuation centers"
        onBack={() => _navigation.goBack()}
      />
      <View style={styles.mapWrap}>
        <WebView source={{ html }} style={styles.map} javaScriptEnabled domStorageEnabled originWhitelist={["*"]} />
        <View style={styles.legend}>
          <View style={styles.legendRow}>
            <View style={[styles.legendSwatch, { backgroundColor: AREA_COLOR.Evacuate }]} />
            <Txt size={9}>Evacuate zone</Txt>
            <View style={[styles.legendSwatch, { backgroundColor: AREA_COLOR.Advisory }]} />
            <Txt size={9}>Advisory zone</Txt>
            <View style={[styles.legendSwatch, { backgroundColor: AREA_COLOR["All clear"] }]} />
            <Txt size={9}>All-clear zone</Txt>
          </View>
          <View style={styles.legendRow}>
            <View style={[styles.legendDot, { backgroundColor: PRIORITY_COLOR.Red }]} />
            <Txt size={9}>Red</Txt>
            <View style={[styles.legendDot, { backgroundColor: PRIORITY_COLOR.Orange }]} />
            <Txt size={9}>Orange</Txt>
            <View style={[styles.legendDot, { backgroundColor: PRIORITY_COLOR.Green }]} />
            <Txt size={9}>Green</Txt>
            <Txt size={9} color={colors.muted}>open-report priority</Txt>
          </View>
        </View>
        {(locationNotice || safetyNotice || evacNotice) && (
          <View style={styles.locationNotice}>
            <Txt size={10}>{[locationNotice, safetyNotice, evacNotice].filter(Boolean).join(" ")}</Txt>
          </View>
        )}
        <View style={styles.chipPanel}>
          <View style={styles.chipRow}>
            <Pressable
              onPress={() => setShowHousehold((on) => !on)}
              style={({ pressed }) => [
                styles.chip,
                showHousehold && styles.chipActiveMaroon,
                pressed && styles.chipPressed,
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: showHousehold }}
              accessibilityLabel={showHousehold ? "Hide my household on the map" : "Show my household on the map"}
            >
              <MapPin size={14} color={showHousehold ? colors.white : colors.maroon} />
              <Txt size={11} weight="semibold" color={showHousehold ? colors.white : colors.text}>
                {showHousehold ? "Hide household" : "Show household"}
              </Txt>
            </Pressable>
            <Pressable
              onPress={toggleLive}
              style={({ pressed }) => [styles.chip, liveOn && styles.chipActiveGps, pressed && styles.chipPressed]}
              accessibilityRole="button"
              accessibilityState={{ selected: liveOn }}
              accessibilityLabel={liveOn ? "Hide my live location" : "Show my live location"}
            >
              <LocateFixed size={14} color={liveOn ? colors.white : GPS_COLOR} />
              <Txt size={11} weight="semibold" color={liveOn ? colors.white : colors.text}>
                {liveOn ? "Hide live location" : "Show live location"}
              </Txt>
            </Pressable>
            <Pressable
              onPress={() => setShowEvac((on) => !on)}
              style={({ pressed }) => [
                styles.chip,
                showEvac && styles.chipActiveEvac,
                pressed && styles.chipPressed,
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: showEvac }}
              accessibilityLabel={showEvac ? "Hide evacuation centers" : "Show evacuation centers"}
            >
              <ShieldCheck size={14} color={showEvac ? colors.white : EVAC_COLOR} />
              <Txt size={11} weight="semibold" color={showEvac ? colors.white : colors.text}>
                {showEvac ? "Hide shelters" : "Show shelters"}
              </Txt>
            </Pressable>
            <Pressable
              onPress={() => setShowSafetyAreas((on) => !on)}
              style={({ pressed }) => [
                styles.chip,
                showSafetyAreas && styles.chipActiveArea,
                pressed && styles.chipPressed,
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: showSafetyAreas }}
              accessibilityLabel={showSafetyAreas ? "Hide broadcast safety areas" : "Show broadcast safety areas"}
            >
              <ShieldCheck size={14} color={showSafetyAreas ? colors.white : colors.maroon} />
              <Txt size={11} weight="semibold" color={showSafetyAreas ? colors.white : colors.text}>
                {showSafetyAreas ? "Hide alert zones" : "Show alert zones"}
              </Txt>
            </Pressable>
            <Pressable
              onPress={() => setShowReports((on) => !on)}
              style={({ pressed }) => [
                styles.chip,
                showReports && styles.chipActiveReport,
                pressed && styles.chipPressed,
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: showReports }}
              accessibilityLabel={showReports ? "Hide active incident markers" : "Show active incident markers"}
            >
              <MapPin size={14} color={showReports ? colors.white : colors.text} />
              <Txt size={11} weight="semibold" color={showReports ? colors.white : colors.text}>
                {showReports ? "Hide incidents" : "Show incidents"}
              </Txt>
            </Pressable>
          </View>
          <Txt size={9} color={colors.muted} numberOfLines={2} style={styles.chipNote}>
            {`${evacCenters.length} evacuation centers · ${mapReports.length} active incidents · ${visibleBroadcasts.filter((item) => item.zone?.type === "circle" || item.zone?.type === "polygon").length} mapped alert zones. Report colors are assigned priorities, not an automatic safety assessment. ${reference ? "Distances from " + (liveOn ? "your live location" : "your household") + ". " : ""}Live location is never saved.`}
          </Txt>
        </View>
      </View>
      <View style={styles.footer}>
        <View style={styles.footerText}>
          <Txt size={14} weight="bold">{home?.zone ?? "Barangay Tabangao Ambulong"}</Txt>
          <Txt size={10} color={colors.muted} numberOfLines={1}>
            {home?.address ?? "Household location is not linked to this account"}
          </Txt>
        </View>
        <Pressable onPress={openDirections} style={styles.directions} accessibilityRole="button">
          <Navigation size={17} color={colors.white} />
          <Txt size={11} weight="bold" color={colors.white}>Google Maps</Txt>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  mapWrap: { flex: 1, position: "relative" },
  map: { flex: 1 },
  locationNotice: {
    position: "absolute",
    top: 74,
    left: 10,
    right: 10,
    padding: 9,
    borderRadius: 8,
    backgroundColor: colors.white,
  },
  legend: {
    position: "absolute",
    top: 10,
    left: 10,
    right: 10,
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.94)",
  },
  legendRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 5 },
  legendSwatch: { width: 10, height: 10, borderRadius: 2, marginLeft: 5 },
  legendDot: { width: 8, height: 8, borderRadius: 4, marginLeft: 5 },
  chipPanel: { position: "absolute", left: 12, bottom: 12, maxWidth: "84%", gap: 6 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActiveMaroon: { backgroundColor: colors.maroon, borderColor: colors.maroon },
  chipActiveGps: { backgroundColor: GPS_COLOR, borderColor: GPS_COLOR },
  chipActiveEvac: { backgroundColor: EVAC_COLOR, borderColor: EVAC_COLOR },
  chipActiveArea: { backgroundColor: colors.maroon, borderColor: colors.maroon },
  chipActiveReport: { backgroundColor: colors.text, borderColor: colors.text },
  chipPressed: { opacity: 0.8 },
  chipNote: {
    backgroundColor: "rgba(255,255,255,0.88)",
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 3,
    alignSelf: "flex-start",
  },
  footer: { flexDirection: "row", alignItems: "center", gap: 10, padding: 13, borderTopWidth: 1, borderColor: colors.border },
  footerText: { flex: 1, gap: 4 },
  directions: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 8, backgroundColor: colors.maroon },
});
