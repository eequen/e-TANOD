import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { ChevronRight, CircleAlert, Info, Megaphone } from "lucide-react-native";
import { CollapsingHeader } from "../components/CollapsingHeader";
import { ErrorBanner } from "../components/ErrorBanner";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { BROADCAST_READ_KEY, bulletinVisibleToPurok } from "../hooks/useUnreadBulletins";
import { usePolling } from "../hooks/usePolling";
import { RootStackParamList } from "../navigation/types";
import { broadcastsApi, BroadcastFeedItem, getErrorMessage } from "../services/api";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "BroadcastInbox">;

function kindTone(kind: string): { bg: string; fg: string } {
  if (kind === "Evacuate") return { bg: colors.red, fg: colors.white };
  if (kind === "All clear") return { bg: colors.white, fg: colors.green };
  return { bg: colors.gold, fg: colors.maroonDark };
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString();
}

export default function BroadcastInboxScreen({ navigation }: Props) {
  const { session } = useAuth();
  const [items, setItems] = useState<BroadcastFeedItem[]>([]);
  const [readIds, setReadIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const myPurok = session?.household?.zone?.trim() ?? null;
  const inFlight = useRef(false);

  const load = useCallback(async (silent = false) => {
    if (inFlight.current) return;
    inFlight.current = true;
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      if (silent) {
        // Refresh only the feed: read state lives in AsyncStorage and must not
        // be overwritten by a poll that started before a bulletin was opened.
        const rows = await broadcastsApi.list(50);
        setItems(rows);
        setError(null);
      } else {
        const [saved, rows] = await Promise.all([
          AsyncStorage.getItem(BROADCAST_READ_KEY),
          broadcastsApi.list(50),
        ]);
        if (saved) setReadIds(JSON.parse(saved) as number[]);
        setItems(rows);
      }
    } catch (cause) {
      // A failed background refresh keeps the last list on screen.
      if (!silent) setError(getErrorMessage(cause));
    } finally {
      inFlight.current = false;
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Pick up newly published bulletins while the inbox stays open.
  usePolling(() => { void load(true); }, 5000);

  // Purok-targeted bulletins only appear inside the recipient's own purok.
  const visible = useMemo(() => items.filter((item) => bulletinVisibleToPurok(item, myPurok)), [items, myPurok]);

  function openBulletin(item: BroadcastFeedItem) {
    if (!readIds.includes(item.broadcastId)) {
      const next = [...readIds, item.broadcastId];
      setReadIds(next);
      AsyncStorage.setItem(BROADCAST_READ_KEY, JSON.stringify(next)).catch(() => { /* device-only preference */ });
    }
    navigation.navigate("BulletinDetail", { item });
  }

  const unread = visible.filter((item) => !readIds.includes(item.broadcastId)).length;

  return (
    <CollapsingHeader
      eyebrow="STAY INFORMED"
      title="Barangay bulletins"
      subtitle="Updates from your barangay"
      onBack={() => navigation.goBack()}
      centerHeaderContent
      contentGap={11}
      contentStyle={{ paddingHorizontal: 17, paddingBottom: 40 }}
    >
      <View style={styles.note}><Info size={16} color={colors.maroon} /><Txt size={11} color={colors.maroonDark} style={styles.noteText}>Bulletins appear here once the barangay publishes them, and are also pushed to your device. SMS is not available.</Txt></View>
      {unread > 0 && <View style={styles.unreadRow}><Megaphone size={16} color={colors.maroon} /><Txt size={12} weight="bold" color={colors.maroon}>{unread} unread bulletin{unread === 1 ? "" : "s"}</Txt></View>}
      {error && <ErrorBanner message={error} />}
      {loading && <ActivityIndicator color={colors.maroon} />}
      {!loading && visible.map((item) => {
        const tone = kindTone(item.kind);
        const isRead = readIds.includes(item.broadcastId);
        return (
          <Pressable key={item.broadcastId} onPress={() => openBulletin(item)} style={styles.bulletin}>
            <View style={styles.bulletinTop}>
              <View style={styles.bulletinTopLeft}>
                <View style={[styles.kindPill, { backgroundColor: tone.bg }]}><Txt size={9} weight="bold" color={tone.fg}>{item.kind.toUpperCase()}</Txt></View>
                {!isRead && <View style={styles.newPill}><Txt size={9} weight="bold" color={colors.white}>NEW</Txt></View>}
              </View>
              <Txt size={11} color={colors.muted}>{formatDate(item.sentAt ?? item.createdAt)}</Txt>
            </View>
            <View style={styles.titleRow}>
              {!isRead && <View style={styles.dot} />}
              <Txt size={14} weight="bold" style={styles.titleText}>{item.title}</Txt>
              <ChevronRight size={16} color={colors.muted} />
            </View>
            {item.zoneName && <Txt size={10} weight="bold" color={colors.maroon}>For Purok {item.zoneName} only</Txt>}
          </Pressable>
        );
      })}
      {!loading && !error && visible.length === 0 && (
        <View style={styles.empty}><CircleAlert size={22} color={colors.goldBorder} /><Txt size={12} color={colors.muted}>No bulletins yet from the barangay.</Txt></View>
      )}
    </CollapsingHeader>
  );
}

const styles = StyleSheet.create({
  note: { flexDirection: "row", gap: 8, padding: 11, borderRadius: 9, backgroundColor: colors.blush },
  noteText: { flex: 1, lineHeight: 16 },
  unreadRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  bulletin: { gap: 6, padding: 16, borderRadius: 16, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, shadowColor: "#1F140F", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.07, shadowRadius: 12, elevation: 2 },
  bulletinTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 2 },
  bulletinTopLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  kindPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderColor: colors.border },
  newPill: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8, backgroundColor: colors.red },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.red },
  titleText: { flex: 1 },
  empty: { alignItems: "center", padding: 20, gap: 9 },
});
