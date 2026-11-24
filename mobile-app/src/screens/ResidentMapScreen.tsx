import React, { useEffect, useMemo, useRef, useState } from "react";
import { Linking, Pressable, StyleSheet, View } from "react-native";
import * as Location from "expo-location";
import { WebView } from "react-native-webview";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { LocateFixed, MapPin, Navigation } from "lucide-react-native";
import { GradientHeader } from "../components/GradientHeader";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { getErrorMessage } from "../services/api";
import { buildMapHtml, esc, MapPoint } from "../services/mapHtml";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "ResidentMap">;
const DEFAULT_CENTER = { latitude: 13.716877, longitude: 121.076546 };
const GPS_COLOR = "#2563eb";

/**
 * The map only ever shows two pins — the resident's household and their live
 * location — each behind a toggle chip. Report/status pins live in the
 * dashboard, not here.
 */
export default function ResidentMapScreen({ navigation: _navigation }: Props) {
  const { session } = useAuth();
  const [userLoc, setUserLoc] = useState<{ latitude: number; longitude: number } | null>(null);
  const [showHousehold, setShowHousehold] = useState(true);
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

  const center = home ? { latitude: home.latitude, longitude: home.longitude } : DEFAULT_CENTER;

  const html = useMemo(() => {
    const points: MapPoint[] = [];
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
    }
    return buildMapHtml(center, home ? 16 : 15, points);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showHousehold, liveOn, userLoc, home?.householdId, home?.latitude, home?.longitude]);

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
        subtitle="Household and live location"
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
          </View>
          <Txt size={9} color={colors.muted} numberOfLines={2} style={styles.chipNote}>
            Live location is only shown while the toggle is on — it is never saved to your account.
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
