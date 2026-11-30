import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { GradientHeader } from "../components/GradientHeader";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { usePolling } from "../hooks/usePolling";
import { bulletinVisibleToPurok } from "../hooks/useUnreadBulletins";
import { RootStackParamList } from "../navigation/types";
import { broadcastsApi, BroadcastFeedItem, getErrorMessage } from "../services/api";
import { buildMapHtml, esc, MapArea } from "../services/mapHtml";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "ResidentMap">;
const DEFAULT_CENTER = { latitude: 13.716877, longitude: 121.076546 };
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
  const inFlight = useRef(false);
  const home = session?.household;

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

  const visibleBroadcasts = useMemo(
    () => broadcasts.filter((item) => bulletinVisibleToPurok(item, home?.zone ?? null)),
    [broadcasts, home?.zone],
  );
  const mapBroadcasts = useMemo(() => {
    const latestAdvisory = visibleBroadcasts.reduce<BroadcastFeedItem | null>((latest, item) => {
      if (item.kind !== "Advisory") return latest;
      if (!latest || broadcastTime(item) > broadcastTime(latest) ||
        (broadcastTime(item) === broadcastTime(latest) && item.broadcastId > latest.broadcastId)) {
        return item;
      }
      return latest;
    }, null);
    return visibleBroadcasts.filter((item) =>
      item.kind !== "Advisory" || item.broadcastId === latestAdvisory?.broadcastId
    );
  }, [visibleBroadcasts]);

  const center = home
    ? { latitude: home.latitude, longitude: home.longitude }
    : DEFAULT_CENTER;

  const map = useMemo(() => {
    const areas: MapArea[] = [];
    const tracked: { latitude: number; longitude: number }[] = [];
    const include = (point: { latitude: number; longitude: number }) => { tracked.push(point); };

    mapBroadcasts.forEach((item) => {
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
      html: buildMapHtml(center, home ? 14 : 13, [], { fitBounds, areas }),
      hasAreas: areas.length > 0,
    };
  }, [center.latitude, center.longitude, home, mapBroadcasts]);

  return (
    <View style={styles.screen}>
      <GradientHeader
        eyebrow="YOUR BARANGAY"
        title="Broadcast map"
        subtitle="Published alerts and affected areas"
        onBack={() => navigation.goBack()}
      />
      <View style={styles.mapWrap}>
        <WebView source={{ html: map.html }} style={styles.map} javaScriptEnabled domStorageEnabled originWhitelist={["*"]} />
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
        {(loading || notice || !map.hasAreas) && (
          <View style={styles.notice}>
            {loading
              ? <ActivityIndicator size="small" color={colors.maroon} />
              : <Txt size={11} color={notice ? colors.red : colors.muted} style={styles.noticeText}>
                {notice ?? "No mapped broadcast areas right now."}
              </Txt>}
          </View>
        )}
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
    right: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.94)",
  },
  legendRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 7 },
  legendSwatch: { width: 10, height: 10, borderRadius: 2, marginLeft: 5 },
  notice: {
    position: "absolute",
    left: 10,
    right: 10,
    bottom: 10,
    alignItems: "center",
    padding: 9,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.94)",
  },
  noticeText: { textAlign: "center" },
});
