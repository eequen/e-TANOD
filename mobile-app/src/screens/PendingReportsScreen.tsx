import React, { useCallback, useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { ChevronLeft, CloudUpload, RotateCw, Trash2 } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import {
  discardQueuedReport,
  getQueuedReports,
  QueuedReport,
  retryQueuedReport,
  subscribeToQueuedReports,
} from "../services/offlineReports";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "PendingReports">;

export default function PendingReportsScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const [reports, setReports] = useState<QueuedReport[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!session) return;
    try {
      setReports(await getQueuedReports(session.accountId));
      setError(null);
    } catch {
      setError("Saved reports could not be loaded. Please try again.");
    }
  }, [session]);

  useEffect(() => {
    void refresh();
    const subscription = subscribeToQueuedReports(() => void refresh());
    return () => subscription.remove();
  }, [refresh]);

  const retry = async (item: QueuedReport) => {
    if (!session) return;
    setBusyId(item.queueId);
    setError(null);
    try {
      await retryQueuedReport(item.queueId, session.accountId);
      await refresh();
    } catch {
      setError("The report could not be retried. Please try again.");
    } finally {
      setBusyId(null);
    }
  };

  const confirmRemove = (item: QueuedReport) => {
    Alert.alert(
      "Remove saved report?",
      "This deletes the report and its saved photo from this device. It will not be sent to the barangay.",
      [
        { text: "Keep report", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => {
            if (!session) return;
            setBusyId(item.queueId);
            void discardQueuedReport(item.queueId, session.accountId)
              .then(refresh)
              .catch(() => setError("The saved report could not be removed."))
              .finally(() => setBusyId(null));
          },
        },
      ],
    );
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={styles.back}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <ChevronLeft size={24} color={colors.text} />
        </Pressable>
        <Txt size={19} weight="bold" color={colors.text} style={styles.headerTitle}>
          Saved reports
        </Txt>
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 24 + insets.bottom }]}>
        <View style={styles.infoCard}>
          <CloudUpload size={23} color={colors.maroon} />
          <Txt size={13} color={colors.text} style={styles.infoText}>
            Reports waiting here are saved only on this device. They reach the barangay after a successful upload.
          </Txt>
        </View>

        {error && (
          <Txt size={13} color={colors.red} style={styles.error}>
            {error}
          </Txt>
        )}

        {reports.length === 0 ? (
          <View style={styles.empty}>
            <Txt size={15} weight="semibold" color={colors.text}>
              No saved reports
            </Txt>
            <Txt size={13} color={colors.muted} style={styles.emptyText}>
              No reports are waiting to be sent from this device.
            </Txt>
          </View>
        ) : reports.map((item) => (
          <View key={item.queueId} style={styles.reportCard}>
            <View style={styles.reportHeading}>
              <View style={styles.reportHeadingText}>
                <Txt size={15} weight="bold" color={colors.text}>
                  {item.payload.disasterType} report
                </Txt>
                <Txt size={11} color={colors.muted}>
                  Saved {new Date(item.createdAt).toLocaleString()}
                </Txt>
              </View>
              <View style={[styles.badge, item.status === "failed" && styles.failedBadge]}>
                <Txt size={10} weight="semibold" color={item.status === "failed" ? colors.red : colors.maroon}>
                  {item.status === "syncing" ? "SENDING" : item.status === "failed" ? "NEEDS ATTENTION" : "WAITING"}
                </Txt>
              </View>
            </View>
            <Txt size={12} color={colors.text} numberOfLines={3} style={styles.description}>
              {item.payload.description}
            </Txt>
            {item.lastError && (
              <Txt size={12} color={colors.red} style={styles.failureText}>
                {item.lastError}
              </Txt>
            )}
            <View style={styles.actions}>
              {item.status !== "syncing" && (
                <Pressable
                  onPress={() => void retry(item)}
                  disabled={busyId === item.queueId}
                  style={[styles.actionButton, styles.retryButton]}
                  accessibilityRole="button"
                  accessibilityLabel={item.status === "failed" ? "Retry report" : "Resubmit report"}
                >
                  <RotateCw size={15} color={colors.white} />
                  <Txt size={12} weight="semibold" color={colors.white}>
                    {busyId === item.queueId
                      ? item.status === "failed" ? "Retrying…" : "Resubmitting…"
                      : item.status === "failed" ? "Retry" : "Resubmit"}
                  </Txt>
                </Pressable>
              )}
              {item.status !== "syncing" && (
                <Pressable
                  onPress={() => confirmRemove(item)}
                  disabled={busyId === item.queueId}
                  style={[styles.actionButton, styles.removeButton]}
                  accessibilityRole="button"
                >
                  <Trash2 size={15} color={colors.red} />
                  <Txt size={12} weight="semibold" color={colors.red}>
                    Remove
                  </Txt>
                </Pressable>
              )}
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  header: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  back: { width: 40, height: 44, justifyContent: "center" },
  headerTitle: { marginLeft: 4 },
  content: { padding: 18, gap: 14 },
  infoCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 14,
    backgroundColor: colors.blush,
  },
  infoText: { flex: 1, lineHeight: 19 },
  error: { lineHeight: 18 },
  empty: {
    alignItems: "center",
    padding: 28,
    borderRadius: 14,
    backgroundColor: colors.white,
  },
  emptyText: { marginTop: 6, textAlign: "center" },
  reportCard: {
    padding: 15,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  reportHeading: { flexDirection: "row", alignItems: "center", gap: 8 },
  reportHeadingText: { flex: 1, gap: 3 },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: colors.blush,
  },
  failedBadge: { backgroundColor: "#FCE8E6" },
  description: { marginTop: 12, lineHeight: 18 },
  failureText: { marginTop: 9, lineHeight: 18 },
  actions: { flexDirection: "row", justifyContent: "flex-end", gap: 9, marginTop: 14 },
  actionButton: {
    minHeight: 36,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: 9,
  },
  retryButton: { backgroundColor: colors.maroon },
  removeButton: { borderWidth: 1, borderColor: colors.border },
});
