import React, { useEffect, useMemo, useRef, useState } from "react";
import { Linking, Pressable, StyleSheet, View } from "react-native";
import * as Location from "expo-location";
import { WebView } from "react-native-webview";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { LocateFixed, MapPin, Navigation, ShieldCheck } from "lucide-react-native";
import { GradientHeader } from "../components/GradientHeader";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { evacuationCentersApi, EvacuationCenter, getErrorMessage } from "../services/api";
import { buildMapHtml, esc, MapPoint } from "../services/mapHtml";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "ResidentMap">;
const DEFAULT_CENTER = { latitude: 13.716877, longitude: 121.076546 };
const GPS_COLOR = "#2563eb";
const EVAC_COLOR = "#0f766e";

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
  const [evacCenters, setEvacCenters] = useState<EvacuationCenter[]>([]);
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
    evacuationCentersApi
      .list()
      .then((centers) => { if (!cancelled) setEvacCenters(centers); })
      .catch(() => { /* shown by the empty state below */ });
    return () => { cancelled = true; };
  }, []);

  const center = home ? { latitude: home.latitude, longitude: home.longitude } : DEFAULT_CENTER;
  // Distances follow live GPS when it is on, otherwise the household.
  const reference = liveOn && userLoc ? userLoc : home;

  const html = useMemo(() => {
    const points: MapPoint[] = [];
    const tracked: { latitude: number; longitude: number }[] = [];
    const include = (point: { latitude: number; longitude: number }) => { tracked.push(point); };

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
    // Fit everything in view when centers are on, else keep the old close zoom.
    let fitBounds: { minLat: number; minLng: number; maxLat: number; maxLng: number } | null = null;
    if (showEvac && tracked.length > 0) {
      fitBounds = {
        minLat: Math.min(...tracked.map((p) => p.latitude)),
        minLng: Math.min(...tracked.map((p) => p.longitude)),
        maxLat: Math.max(...tracked.map((p) => p.latitude)),
        maxLng: Math.max(...tracked.map((p) => p.longitude)),
      };
    }
    return buildMapHtml(center, home ? 16 : 15, points, { fitBounds });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showHousehold, showEvac, liveOn, userLoc, evacCenters, reference, home?.householdId, home?.latitude, home?.longitude]);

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
        {locationNotice && (
          <View style={styles.locationNotice}>
            <Txt size={10}>{locationNotice}</Txt>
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
          </View>
          <Txt size={9} color={colors.muted} numberOfLines={2} style={styles.chipNote}>
            {evacCenters.length > 0
              ? `${evacCenters.length} evacuation centers pinned${reference ? " · distances from " + (liveOn ? "your live location" : "your household") : ""}. Live location is never saved.`
              : "Live location is only shown while the toggle is on — it is never saved to your account."}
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
    top: 10,
    left: 10,
    right: 10,
    padding: 9,
    borderRadius: 8,
    backgroundColor: colors.white,
  },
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
