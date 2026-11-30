import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from "react-native";
import * as Location from "expo-location";
import { WebView } from "react-native-webview";
import { useIsFocused } from "@react-navigation/native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Layers, LocateFixed, MapPin, MapPinned, Navigation } from "lucide-react-native";
import { GradientHeader } from "../components/GradientHeader";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { usePolling } from "../hooks/usePolling";
import { bulletinVisibleToPurok } from "../hooks/useUnreadBulletins";
import { RootStackParamList } from "../navigation/types";
import { broadcastsApi, BroadcastFeedItem, evacuationCentersApi, EvacuationCenter, getErrorMessage } from "../services/api";
import { buildMapHtml, esc, MapArea, MapPoint } from "../services/mapHtml";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "ResidentMap">;
const DEFAULT_CENTER = { latitude: 13.716877, longitude: 121.076546 };
const GPS_COLOR = "#2563eb";
const AREA_COLOR = { Evacuate: "#D62828", Advisory: "#F28C1B", "All clear": "#2E9B57" } as const;

function broadcastTime(item: BroadcastFeedItem): number {
  const timestamp = Date.parse(item.sentAt ?? item.createdAt);
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

export default function ResidentMapScreen({ navigation }: Props) {
  const { session } = useAuth();
  const [broadcasts, setBroadcasts] = useState<BroadcastFeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [userLoc, setUserLoc] = useState<{ latitude: number; longitude: number } | null>(null);
  const [initialLiveLocation, setInitialLiveLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [liveOn, setLiveOn] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  const [showEvac, setShowEvac] = useState(false);
  const [showBroadcastAreas, setShowBroadcastAreas] = useState(true);
  const [evacCenters, setEvacCenters] = useState<EvacuationCenter[]>([]);
  const [evacNotice, setEvacNotice] = useState<string | null>(null);
  const inFlight = useRef(false);
  const watchRef = useRef<Location.LocationSubscription | null>(null);
  const webViewRef = useRef<WebView | null>(null);
  const isFocused = useIsFocused();
  const home = session?.household;

  useEffect(() => {
    if (!liveOn || !isFocused) return;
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
        const current = { latitude: position.coords.latitude, longitude: position.coords.longitude };
        setUserLoc(current);
        setInitialLiveLocation((previous) => previous ?? current);
        setLocationNotice(null);
        const subscription = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.Balanced, distanceInterval: 10, timeInterval: 5000 },
          (next) => {
            if (!cancelled) {
              setUserLoc({ latitude: next.coords.latitude, longitude: next.coords.longitude });
            }
          },
        );
        if (cancelled) subscription.remove();
        else watchRef.current = subscription;
      } catch (cause) {
        if (!cancelled) {
          setLocationNotice(getErrorMessage(cause));
          setUserLoc(null);
          setInitialLiveLocation(null);
          setLiveOn(false);
        }
      }
    })();
    return () => {
      cancelled = true;
      watchRef.current?.remove();
      watchRef.current = null;
    };
  }, [isFocused, liveOn]);

  const refreshBroadcasts = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      setBroadcasts(await broadcastsApi.list(50));
      setNotice(null);
    } catch (cause) {
      setNotice(getErrorMessage(cause));
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refreshBroadcasts(); }, [refreshBroadcasts]);
  usePolling(refreshBroadcasts, 10000);

  // Shelter pins are static data; fetch once (and again when the screen refocuses).
  useEffect(() => {
    if (!isFocused) return;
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
  }, [isFocused]);

  const visibleBroadcasts = useMemo(
    () => broadcasts.filter((item) => bulletinVisibleToPurok(item, home?.zone ?? null)),
    [broadcasts, home?.zone],
  );
  const mapBroadcasts = useMemo(() => {
    const latestBroadcast = visibleBroadcasts.reduce<BroadcastFeedItem | null>((latest, item) => {
      if (!latest || broadcastTime(item) > broadcastTime(latest) ||
        (broadcastTime(item) === broadcastTime(latest) && item.broadcastId > latest.broadcastId)) {
        return item;
      }
      return latest;
    }, null);
    return latestBroadcast ? [latestBroadcast] : [];
  }, [visibleBroadcasts]);

  const center = home
    ? { latitude: home.latitude, longitude: home.longitude }
    : DEFAULT_CENTER;

  const map = useMemo(() => {
    const areas: MapArea[] = [];
    const points: MapPoint[] = [];
    const tracked: { latitude: number; longitude: number }[] = [];
    const include = (point: { latitude: number; longitude: number }) => { tracked.push(point); };

    if (showBroadcastAreas) mapBroadcasts.forEach((item) => {
      const color = AREA_COLOR[item.kind as keyof typeof AREA_COLOR];
      const zone = item.zone;
      if (!color || !zone) return;

      const title = esc(item.title);
      const detail = esc(`${item.kind} alert area${zone.name ? ` · ${zone.name}` : ""}`);
      if (zone.type === "circle" && zone.centerLat != null && zone.centerLng != null && zone.radiusM != null) {
        areas.push({
          shape: "circle",
          center: { latitude: zone.centerLat, longitude: zone.centerLng },
          radiusMeters: zone.radiusM,
          color,
          title,
          detail,
        });
        const latitudeDelta = zone.radiusM / 111_320;
        const longitudeDelta = zone.radiusM /
          (111_320 * Math.max(Math.abs(Math.cos((zone.centerLat * Math.PI) / 180)), 0.01));
        include({ latitude: zone.centerLat - latitudeDelta, longitude: zone.centerLng - longitudeDelta });
        include({ latitude: zone.centerLat + latitudeDelta, longitude: zone.centerLng + longitudeDelta });
      } else if (zone.type === "polygon" && zone.points && zone.points.length >= 3) {
        const points = zone.points.map((point) => ({ latitude: point.lat, longitude: point.lng }));
        areas.push({ shape: "polygon", points, color, title, detail });
        points.forEach(include);
      }
    });

    if (showEvac) {
      evacCenters.forEach((center) => {
        const detail = [center.address, center.barangay, center.municipality]
          .filter(Boolean).join(", ");
        points.push({
          latitude: center.latitude,
          longitude: center.longitude,
          color: "#0f766e",
          radius: 9,
          title: center.name,
          detail: esc(detail || "Evacuation center"),
        });
        include({ latitude: center.latitude, longitude: center.longitude });
      });
    }
    if (home) {
      points.push({
        latitude: home.latitude,
        longitude: home.longitude,
        color: colors.maroon,
        radius: 12,
        shape: "pin",
        title: "My house",
        detail: esc(home.address),
        label: "My house",
      });
      include({ latitude: home.latitude, longitude: home.longitude });
    }
    if (initialLiveLocation) include(initialLiveLocation);

    let fitBounds: { minLat: number; minLng: number; maxLat: number; maxLng: number } | null = null;
    if (tracked.length > 1) {
      fitBounds = {
        minLat: Math.min(...tracked.map((point) => point.latitude)),
        minLng: Math.min(...tracked.map((point) => point.longitude)),
        maxLat: Math.max(...tracked.map((point) => point.latitude)),
        maxLng: Math.max(...tracked.map((point) => point.longitude)),
      };
    }
    return {
      html: buildMapHtml(center, home ? 14 : 13, points, {
        fitBounds,
        areas,
        zoomControlPosition: "bottomright",
      }),
      hasAreas: areas.length > 0,
    };
  }, [center.latitude, center.longitude, home, initialLiveLocation, mapBroadcasts, showBroadcastAreas, showEvac, evacCenters]);

  const liveLocationScript = useMemo(() => {
    const coordinates = userLoc
      ? JSON.stringify([userLoc.latitude, userLoc.longitude])
      : "null";
    return `(function(){var map=window.__etanodResidentMap;if(!map||!window.L)return true;var coords=${coordinates};var marker=window.__etanodLiveLocation;if(!coords){if(marker){map.removeLayer(marker);window.__etanodLiveLocation=null;}return true;}if(marker){marker.setLatLng(coords);return true;}var icon=L.divIcon({className:'',html:'<svg width="26" height="34" viewBox="0 0 28 36" style="filter:drop-shadow(0 1px 2px rgba(0,0,0,.35))"><path d="M14 1C7.4 1 2 6.4 2 13c0 9.2 12 21 12 21s12-11.8 12-21C26 6.4 20.6 1 14 1z" fill="${GPS_COLOR}" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/><circle cx="14" cy="13" r="4.5" fill="#ffffff"/></svg>',iconSize:[26,34],iconAnchor:[13,33],popupAnchor:[0,-34]});marker=L.marker(coords,{icon:icon}).addTo(map);marker.bindPopup('<b>You are here</b><br/>Live GPS location');marker.bindTooltip('You are here',{permanent:true,direction:'top',offset:[0,-37],className:'own-label'});window.__etanodLiveLocation=marker;return true;})();true;`;
  }, [userLoc]);

  const syncLiveLocation = useCallback(() => {
    webViewRef.current?.injectJavaScript(liveLocationScript);
  }, [liveLocationScript]);

  useEffect(() => { syncLiveLocation(); }, [syncLiveLocation]);

  const toggleLive = () => {
    setLocationNotice(null);
    if (liveOn) {
      setUserLoc(null);
      setInitialLiveLocation(null);
      setLiveOn(false);
    } else {
      setLiveOn(true);
    }
  };

  const openDirections = () => {
    if (!home) return;
    const query = `${home.latitude},${home.longitude}`;
    void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`)
      .catch(() => setLocationNotice("Couldn't open Google Maps."));
  };

  return (
    <View style={styles.screen}>
      <GradientHeader
        eyebrow="YOUR BARANGAY"
        title="Resident map"
        subtitle="Broadcast areas, shelters, household and live location"
        onBack={() => navigation.goBack()}
      />
      <View style={styles.mapWrap}>
        <WebView
          ref={webViewRef}
          source={{ html: map.html }}
          style={styles.map}
          javaScriptEnabled
          domStorageEnabled
          originWhitelist={["*"]}
          onLoadEnd={syncLiveLocation}
        />
        {showBroadcastAreas && (
          <View style={styles.legend}>
            <View style={styles.legendRow}>
              <View style={[styles.legendSwatch, { backgroundColor: AREA_COLOR.Evacuate }]} />
              <Txt size={10}>Evacuate</Txt>
              <View style={[styles.legendSwatch, { backgroundColor: AREA_COLOR.Advisory }]} />
              <Txt size={10}>Advisory</Txt>
              <View style={[styles.legendSwatch, { backgroundColor: AREA_COLOR["All clear"] }]} />
              <Txt size={10}>All clear</Txt>
            </View>
          </View>
        )}
        <View style={styles.mapInfo}>
          <View style={styles.chipRow}>
            <Pressable
              onPress={() => setShowEvac((on) => !on)}
              style={({ pressed }) => [styles.layerChip, showEvac && styles.layerChipOn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityState={{ selected: showEvac }}
              accessibilityLabel={showEvac ? "Hide evacuation centers" : "Show evacuation centers"}
            >
              <MapPinned size={14} color={showEvac ? "#0f766e" : colors.text} />
              <Txt size={10} weight="semibold">
                {showEvac ? "Hide shelters" : "Show shelters"}
              </Txt>
            </Pressable>
            <Pressable
              onPress={() => setShowBroadcastAreas((on) => !on)}
              style={({ pressed }) => [styles.layerChip, showBroadcastAreas && styles.layerChipOn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityState={{ selected: showBroadcastAreas }}
              accessibilityLabel={showBroadcastAreas ? "Hide broadcast areas" : "Show broadcast areas"}
            >
              <Layers size={14} color={showBroadcastAreas ? colors.maroon : colors.text} />
              <Txt size={10} weight="semibold">
                {showBroadcastAreas ? "Hide broadcast areas" : "Show broadcast areas"}
              </Txt>
            </Pressable>
          </View>
          <View style={styles.infoRow}>
            <MapPin size={16} color={colors.maroon} />
            <Txt size={11} weight="semibold">
              {home ? "My house (from census data)" : "Household location is not linked"}
            </Txt>
          </View>
          <Pressable
            onPress={toggleLive}
            style={({ pressed }) => [styles.liveToggle, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityState={{ selected: liveOn }}
            accessibilityLabel={liveOn ? "Turn off live location" : "Show live location"}
          >
            <LocateFixed size={16} color={liveOn ? GPS_COLOR : colors.text} />
            <View style={styles.liveText}>
              <Txt size={11} weight="semibold">
                {liveOn ? (userLoc ? "Live location is on" : "Finding your live location…") : "Live location is off"}
              </Txt>
              <Txt size={9} color={colors.muted}>
                {liveOn ? "Tap to hide your location" : "Tap to show your current location"}
              </Txt>
            </View>
          </Pressable>
          <Txt size={9} color={colors.muted}>
            Live location is not saved. Map tiles are from OpenStreetMap.
          </Txt>
        </View>
        {(loading || notice || locationNotice || evacNotice || (!map.hasAreas && showBroadcastAreas)) && (
          <View style={styles.notice}>
            {loading && !notice && !locationNotice && !evacNotice
              ? <ActivityIndicator size="small" color={colors.maroon} />
              : <Txt size={11} color={notice || locationNotice || evacNotice ? colors.red : colors.muted} style={styles.noticeText}>
                {[notice, locationNotice, evacNotice].filter(Boolean).join(" ") ||
                  (map.hasAreas || !showBroadcastAreas ? "" : "No mapped broadcast areas right now.")}
              </Txt>}
          </View>
        )}
      </View>
      <View style={styles.footer}>
        <View style={styles.footerText}>
          <Txt size={14} weight="bold">Barangay Tabangao Ambulong</Txt>
          <Txt size={10} color={colors.muted} numberOfLines={1}>
            {home
              ? `Household ${home.householdId}, ${home.address}`
              : "Household location is not linked to this account"}
          </Txt>
        </View>
        <Pressable
          onPress={openDirections}
          disabled={!home}
          style={({ pressed }) => [styles.directions, !home && styles.directionsDisabled, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Open household location in Google Maps"
        >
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
  legend: {
    position: "absolute",
    top: 10,
    left: 10,
    maxWidth: "90%",
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.96)",
    shadowColor: "#1F140F",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
  mapInfo: {
    position: "absolute",
    bottom: 10,
    left: 10,
    maxWidth: "90%",
    gap: 7,
    padding: 11,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.96)",
    shadowColor: "#1F140F",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  layerChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 100,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  layerChipOn: { backgroundColor: "#e7f6f4", borderColor: "#0f766e" },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  liveToggle: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 2 },
  liveText: { gap: 2 },
  legendRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 5 },
  legendSwatch: { width: 10, height: 10, borderRadius: 2, marginLeft: 5 },
  notice: {
    position: "absolute",
    top: 58,
    right: 10,
    maxWidth: "70%",
    alignItems: "center",
    padding: 9,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.94)",
  },
  noticeText: { textAlign: "center" },
  footer: { flexDirection: "row", alignItems: "center", gap: 10, padding: 13, borderTopWidth: 1, borderColor: colors.border },
  footerText: { flex: 1, gap: 4 },
  directions: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 8, backgroundColor: colors.maroon },
  directionsDisabled: { opacity: 0.55 },
  pressed: { opacity: 0.8 },
});
