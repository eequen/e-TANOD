import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronLeft, ChevronRight, CircleCheck, UserCheck } from "lucide-react-native";
import { ArrowLeft } from "lucide-react-native";
import { SvgUri } from "react-native-svg";
import { ErrorBanner } from "../components/ErrorBanner";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { usePolling } from "../hooks/usePolling";
import { RootStackParamList } from "../navigation/types";
import { CasualtyReport, getErrorMessage, reportsApi } from "../services/api";
import { fonts } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "ReportStatus">;

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const PAGE_WIDTH = SCREEN_WIDTH - 40;

const ui = {
  background: "#f5f4f2",
  text: "#171719",
  muted: "#4a4644",
  border: "#d6d0cb",
  white: "#ffffff",
  orange: "#e07800",
  orangeSoft: "#fff1df",
  red: "#d9081b",
  green: "#1f7a3f",
  greenSoft: "#DDEFE3",
  gold: "#f2c94c",
  maroon: "#5c0007",
  maroonDark: "#3d0004",
  dark: "#171719",
  pending: "#8a8582",
  responderMuted: "#F0CFCF",
};

const STATUS_ICONS = {
  submitted: Image.resolveAssetSource(
    require("../assets/icons/report status/report received.svg"),
  ).uri,
  verified: Image.resolveAssetSource(
    require("../assets/icons/report status/verifying.svg"),
  ).uri,
  resolved: Image.resolveAssetSource(
    require("../assets/icons/report status/resolved.svg"),
  ).uri,
};

const STEPS = [
  { key: "Submitted", title: "Report received", description: "The system has your report.", iconUri: STATUS_ICONS.submitted, tint: ui.green, soft: ui.greenSoft },
  { key: "Verified", title: "Being verified", description: "The barangay team is verifying the information.", iconUri: STATUS_ICONS.verified, tint: ui.orange, soft: ui.orangeSoft },
  { key: "Resolved", title: "Resolved", description: "Assistance is complete and the issue is resolved.", iconUri: STATUS_ICONS.resolved, tint: ui.dark, soft: "#ebe8e5" },
] as const;

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString();
}

export default function ReportStatusScreen({ navigation, route }: Props) {
  const { session } = useAuth();
  const insets = useSafeAreaInsets();
  const [report, setReport] = useState<CasualtyReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestSeq = useRef(0);
  const [page, setPage] = useState(0);
  const pagerRef = useRef<FlatList>(null);

  const load = useCallback(async (silent = false) => {
    const seq = ++requestSeq.current;
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const found = route.params?.reportId
        ? await reportsApi.get(route.params.reportId)
        : (await reportsApi.list()).find((item) => item.accountId === session?.accountId) ?? null;
      if (seq !== requestSeq.current) return; // a newer refresh already landed
      setReport(found);
      if (silent) setError(null);
    } catch (cause) {
      if (seq !== requestSeq.current) return;
      // Background refreshes keep the last good data instead of blanking the screen.
      if (!silent) setError(getErrorMessage(cause));
    } finally {
      if (seq === requestSeq.current && !silent) setLoading(false);
    }
  }, [route.params?.reportId, session?.accountId]);

  useEffect(() => {
    void load();
  }, [load]);

  // Admin changes (verify, resolve, responder assignment) reflect here within
  // a few seconds without the resident leaving and re-entering the screen.
  usePolling(() => { void load(true); }, 5000);

  const currentStep = report?.status === "Resolved" ? 2 : report?.status === "Verified" ? 1 : 0;
  const reference = report ? `RPT-${String(report.reportId).padStart(5, "0")}` : null;
  const severity = report?.severity;
  const severityColors = severity === "Severe" ? { bg: ui.red, fg: ui.white }
    : severity === "Moderate" ? { bg: ui.gold, fg: ui.maroonDark }
    : { bg: ui.greenSoft, fg: ui.green };
  const isActive = report?.status === "Submitted" || report?.status === "Verified";

  // Start the pager on the current step once the report loads.
  useEffect(() => {
    setPage(currentStep);
    pagerRef.current?.scrollToIndex({ index: currentStep, animated: false });
  }, [currentStep]);

  const goTo = (index: number) => {
    const next = Math.max(0, Math.min(STEPS.length - 1, index));
    pagerRef.current?.scrollToIndex({ index: next, animated: true });
    setPage(next);
  };

  function confirmResolve() {
    if (!report) return;
    Alert.alert(
      "Mark as resolved?",
      "Confirm that the issue has been addressed. The barangay will see your confirmation on this report.",
      [
        { text: "Not yet", style: "cancel" },
        {
          text: "Yes, it's resolved",
          onPress: async () => {
            try {
              const updated = await reportsApi.resolve(report.reportId);
              setReport(updated);
              setError(null);
            } catch (cause) {
              setError(getErrorMessage(cause));
            }
          },
        },
      ],
    );
  }

  if (loading) {
    return (
      <View style={[styles.screen, styles.center]}>
        <ActivityIndicator size="large" color={ui.orange} />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back" style={styles.iconButton}>
          <ArrowLeft size={26} color={ui.text} />
        </Pressable>
        <Txt size={20} weight="bold" color={ui.text} style={styles.workSansText}>Report Status</Txt>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 24) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {error && <View style={styles.pad}><ErrorBanner message={error} /></View>}

        {!report ? (
          <View style={[styles.center, { flex: 1 }]}>
            <Txt size={20} weight="bold" color={ui.text} style={styles.workSansText}>No report found</Txt>
            <Txt size={16} color={ui.muted} style={styles.center}>Submitted reports for this account will appear here.</Txt>
          </View>
        ) : (
          <View style={styles.pad}>
          {/* Summary */}
          <View style={styles.summary}>
            <Txt size={14} color={ui.muted}>Report number</Txt>
            <Txt size={24} weight="bold" color={ui.text} style={styles.workSansText}>{reference}</Txt>
            <View style={styles.summaryRow}>
              <Txt size={18} weight="semibold" color={ui.text}>{report.disasterType}</Txt>
              <View style={[styles.badge, { backgroundColor: STEPS[currentStep].soft }]}>
                <Txt size={15} weight="semibold" color={STEPS[currentStep].tint}>{STEPS[currentStep].title}</Txt>
              </View>
            </View>
            <Txt size={14} color={ui.muted}>{formatDate(report.createdAt)}</Txt>
            {severity && (
              <View style={styles.severityChip}>
                <View style={[styles.severityIndicator, { backgroundColor: severityColors.bg }]}>
                  <Txt size={10} weight="bold" color={severityColors.fg}>
                    DAMAGE SEVERITY · {severity.toUpperCase()}
                  </Txt>
                </View>
              </View>
            )}
          </View>

          {/* Responder */}
          {report.responderName && isActive && (
            <View style={styles.responder}>
              <UserCheck size={26} color={ui.white} />
              <View style={{ flex: 1 }}>
                <Txt size={14} color={ui.white}>Responder on the way</Txt>
                <Txt size={18} weight="bold" color={ui.white}>{report.responderName}</Txt>
                {report.assignedAt && (
                  <Txt size={12} color={ui.responderMuted}>Assigned {formatDate(report.assignedAt)}</Txt>
                )}
              </View>
            </View>
          )}

          {/* Horizontal step pager */}
          <Txt size={20} weight="bold" color={ui.text} style={styles.workSansText}>Where your report is now</Txt>
          <FlatList
            ref={pagerRef}
            data={STEPS}
            horizontal
            nestedScrollEnabled
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            keyExtractor={(item) => item.key}
            getItemLayout={(_, index) => ({ length: PAGE_WIDTH, offset: PAGE_WIDTH * index, index })}
            onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / PAGE_WIDTH))}
            style={styles.pager}
            renderItem={({ item, index }) => {
              const { tint, soft } = item;
              const done = index < currentStep;
              const active = index === currentStep;
              return (
                <View style={[styles.page, { width: PAGE_WIDTH }]}>
                  <View style={[styles.pageCard, { borderColor: active ? tint : ui.border }]}>
                    <View style={[styles.bigIcon, { backgroundColor: soft }]}>
                      <SvgUri uri={item.iconUri} width={64} height={64} />
                    </View>
                    <Txt size={22} weight="bold" color={ui.text} style={styles.center}>{item.title}</Txt>
                    <Txt size={18} color={ui.muted} style={styles.center}>{item.description}</Txt>
                    <Txt size={16} weight="semibold" color={done ? ui.green : active ? ui.orange : ui.pending}>
                      {done ? "Done" : active ? "In progress" : "Not yet"}
                    </Txt>
                  </View>
                </View>
              );
            }}
          />

          <View style={styles.dots}>
            {STEPS.map((s, i) => (
              <View key={s.key} style={[styles.dot, i === page && styles.dotActive]} />
            ))}
          </View>

          <View style={styles.navRow}>
            <Pressable
              onPress={() => goTo(page - 1)}
              disabled={page === 0}
              accessibilityRole="button"
              accessibilityLabel="Previous step"
              style={({ pressed }) => [styles.navButton, page === 0 && styles.disabled, pressed && styles.pressed]}
            >
              <ChevronLeft size={26} color={ui.text} />
              <Txt size={18} weight="semibold" color={ui.text}>Back</Txt>
            </Pressable>
            <Pressable
              onPress={() => goTo(page + 1)}
              disabled={page === STEPS.length - 1}
              accessibilityRole="button"
              accessibilityLabel="Next step"
              style={({ pressed }) => [styles.navButton, styles.navPrimary, page === STEPS.length - 1 && styles.disabled, pressed && styles.pressed]}
            >
              <Txt size={18} weight="semibold" color={ui.white}>Next</Txt>
              <ChevronRight size={26} color={ui.white} />
            </Pressable>
          </View>

          {/* Resolved confirmation */}
          {report.status === "Resolved" && (
            <View style={styles.resolvedBox}>
              <CircleCheck size={22} color={ui.green} />
              <Txt size={15} weight="semibold" color={ui.maroonDark} style={{ flex: 1 }}>
                {report.resolvedBy === "resident" ? "You marked this report as resolved" : report.resolvedBy === "admin" ? "The barangay marked this report as resolved" : "This report was marked as resolved"}
                {report.resolvedAt ? ` · ${formatDate(report.resolvedAt)}` : ""}
              </Txt>
            </View>
          )}

          {isActive && (
            <Pressable onPress={confirmResolve} accessibilityRole="button" style={({ pressed }) => [styles.resolveButton, pressed && styles.pressed]}>
              <Txt size={18} weight="bold" color={ui.white}>Mark as resolved</Txt>
            </Pressable>
          )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ui.background },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1, gap: 16 },
  center: { alignItems: "center", justifyContent: "center", gap: 10, padding: 20 },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingVertical: 14 },
  iconButton: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", backgroundColor: ui.white, borderWidth: 1, borderColor: ui.border },
  pad: { paddingHorizontal: 20, gap: 16 },
  summary: { backgroundColor: ui.white, borderRadius: 18, borderWidth: 1, borderColor: ui.border, padding: 20, gap: 6 },
  summaryRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 8, gap: 8 },
  badge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  severityChip: { alignSelf: "flex-start", marginTop: 6 },
  severityIndicator: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  responder: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderRadius: 16, backgroundColor: ui.maroon },
  pager: { marginHorizontal: -20, flexGrow: 0 },
  page: { paddingHorizontal: 20 },
  pageCard: { alignItems: "center", gap: 14, padding: 24, borderRadius: 18, borderWidth: 2, backgroundColor: ui.white, minHeight: 300, justifyContent: "center" },
  bigIcon: { width: 110, height: 110, borderRadius: 55, alignItems: "center", justifyContent: "center", marginBottom: 6 },
  dots: { flexDirection: "row", justifyContent: "center", gap: 10 },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: ui.border },
  dotActive: { backgroundColor: ui.orange, width: 28 },
  navRow: { flexDirection: "row", gap: 12 },
  navButton: { flex: 1, height: 60, borderRadius: 14, borderWidth: 1, borderColor: ui.border, backgroundColor: ui.white, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  navPrimary: { backgroundColor: ui.dark, borderColor: ui.dark },
  resolvedBox: { flexDirection: "row", alignItems: "center", gap: 10, padding: 16, borderRadius: 14, backgroundColor: ui.greenSoft },
  resolveButton: { height: 60, borderRadius: 14, backgroundColor: ui.orange, alignItems: "center", justifyContent: "center" },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.85 },
  workSansText: { fontFamily: fonts.workSansBold },
});