import React, { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ErrorBanner } from "../components/ErrorBanner";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { CasualtyReport, getErrorMessage, reportsApi } from "../services/api";
import { fonts } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "ReportStatus">;
const STEPS = ["Submitted", "Verified", "Resolved"] as const;
const STEP_DESCRIPTIONS: Record<(typeof STEPS)[number], string> = {
  Submitted: "Your report has been received by the system",
  Verified: "Our barangay team is verifying the information",
  Resolved: "Assistance and action have been completed and the issue is resolved",
};

const ui = {
  background: "#f5f4f2",
  text: "#262626",
  muted: "#69666a",
  border: "#ddd9d5",
  white: "#ffffff",
  orange: "#ff8c00",
  current: "#fff1df",
  red: "#d9081b",
  dark: "#171719",
  pending: "#8a8582",
};

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString();
}

export default function ReportStatusScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const [report, setReport] = useState<CasualtyReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const found = route.params?.reportId
          ? await reportsApi.get(route.params.reportId)
          : (await reportsApi.list()).find((item) => item.accountId === session?.accountId) ?? null;
        if (active) setReport(found);
      } catch (cause) {
        if (active) setError(getErrorMessage(cause));
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [route.params?.reportId, session?.accountId]);

  const currentStep = report?.status === "Resolved" ? 2 : report?.status === "Verified" ? 1 : 0;
  const reference = report ? `RPT-${String(report.reportId).padStart(5, "0")}` : null;

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <View style={styles.headerShadow}>
        <View style={[styles.header, { height: 105 + insets.top, paddingTop: insets.top }]}>
          <LinearGradient
            colors={["#171719", "#8a260d", "#fe9000", "#ad4804", "#5c0007"]}
            locations={[0, 0.15385, 0.70571, 0.90504, 1]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
          <Pressable
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          >
            <Txt size={28} color={ui.white} style={styles.backArrow}>←</Txt>
          </Pressable>
          <Txt
            size={24}
            weight="bold"
            color={ui.white}
            accessibilityRole="header"
            style={styles.headerTitle}
          >
            Report Status
          </Txt>
        </View>
      </View>
      <ScrollView
        contentContainerStyle={[
          styles.body,
          { paddingBottom: 24 + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {loading ? <ActivityIndicator size="large" color={ui.dark} /> : error ? <ErrorBanner message={error} /> : !report ? (
          <View style={styles.empty}>
            <Txt size={18} weight="bold" style={styles.workSansText}>No report found</Txt>
            <Txt size={12} color={ui.muted} style={styles.bodyText}>Submitted reports for this account will appear here.</Txt>
          </View>
        ) : (
          <>
            <View style={styles.reportCard}>
              <Txt size={22} weight="bold" color={ui.text} style={styles.workSansText}>
                Report #{reference}
              </Txt>
              <View style={styles.reportStatusBadge}>
                <Txt size={12} weight="semibold" color={ui.text} style={styles.nunitoSemibold}>
                  {report.status}
                </Txt>
              </View>
              <Txt size={16} weight="semibold" color={ui.text} style={styles.nunitoSemibold}>
                {report.disasterType}
              </Txt>
              <Txt size={14} color={ui.muted} style={styles.bodyText}>
                Household {report.householdId}
              </Txt>
              <Txt size={12} color={ui.muted} style={styles.bodyText}>
                {formatDate(report.createdAt)}
              </Txt>
            </View>

            <View style={styles.sectionHeading}>
              <Txt size={22} weight="bold" color={ui.text} style={styles.workSansText}>
                Status Timeline
              </Txt>
              <Txt size={14} color={ui.muted} style={styles.bodyText}>
                Here's the current status and progress of your report
              </Txt>
            </View>

            <View style={styles.timeline}>
              {STEPS.map((step, index) => {
                const complete = index < currentStep;
                const isCurrent = index === currentStep;
                const pending = index > currentStep;
                return (
                  <View
                    key={step}
                    style={[
                      styles.stepCard,
                      complete ? styles.stepComplete : isCurrent ? styles.stepCurrent : styles.stepPending,
                    ]}
                  >
                    <View
                      style={[
                        styles.dot,
                        complete ? styles.dotComplete : isCurrent ? styles.dotCurrent : styles.dotPending,
                      ]}
                    />
                    <View style={styles.stepContent}>
                      <View style={styles.stepHeading}>
                        <Txt
                          size={17}
                          weight="bold"
                          color={pending ? ui.pending : ui.text}
                          style={styles.workSansText}
                        >
                          {step}
                        </Txt>
                        {isCurrent && (
                          <View style={styles.progressBadge}>
                            <Txt size={11} weight="semibold" color={ui.text} style={styles.nunitoSemibold}>
                              {currentStep === 2 ? "Completed" : "In Progress"}
                            </Txt>
                          </View>
                        )}
                      </View>
                      <Txt size={13} color={pending ? ui.pending : ui.muted} style={styles.bodyText}>
                        {STEP_DESCRIPTIONS[step]}
                      </Txt>
                      {index === 0 && (
                        <Txt size={12} color={ui.muted} style={styles.bodyText}>
                          {formatDate(report.createdAt)}
                        </Txt>
                      )}
                      {pending && (
                        <Txt size={12} weight="semibold" color={ui.pending} style={styles.nunitoSemibold}>
                          Pending
                        </Txt>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>

            <View style={styles.updateBox}>
              <Txt size={22} weight="bold" color={ui.white} style={styles.workSansText}>
                Latest Updates
              </Txt>
              <Txt size={14} color={ui.white} style={styles.bodyText}>
                {report.status === "Verified"
                  ? "Your report is currently being verified by the Barangay Response Team. We'll update you once we have more details."
                  : report.status === "Resolved"
                    ? "Your report has been resolved. Thank you for reaching out."
                    : "Your report has been received. The Barangay Response Team will review it soon."}
              </Txt>
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ui.background },
  headerShadow: {
    backgroundColor: ui.dark,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    shadowColor: "#000000",
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 24,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    overflow: "hidden",
  },
  backButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.2)",
  },
  backArrow: { lineHeight: 32, marginTop: -3 },
  headerTitle: { flex: 1, fontFamily: fonts.workSansBold, lineHeight: 32 },
  body: {
    padding: 20,
    gap: 16,
    flexGrow: 1,
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
  },
  reportCard: {
    gap: 8,
    padding: 20,
    borderRadius: 16,
    backgroundColor: ui.white,
    borderWidth: 1,
    borderColor: ui.text,
  },
  reportStatusBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: ui.orange,
    borderWidth: 1,
    borderColor: ui.text,
  },
  sectionHeading: { gap: 4 },
  timeline: { gap: 12 },
  stepCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
  },
  stepComplete: { backgroundColor: ui.white, borderColor: ui.border },
  stepCurrent: { backgroundColor: ui.current, borderColor: ui.orange },
  stepPending: { backgroundColor: ui.background, borderColor: ui.border },
  dot: { width: 14, height: 14, marginTop: 4, borderRadius: 7 },
  dotComplete: { backgroundColor: ui.red },
  dotCurrent: { backgroundColor: ui.orange },
  dotPending: { backgroundColor: "transparent", borderWidth: 2, borderColor: ui.pending },
  stepContent: { flex: 1, gap: 6 },
  stepHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  progressBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: ui.white,
  },
  updateBox: {
    gap: 10,
    padding: 20,
    borderRadius: 16,
    backgroundColor: ui.dark,
  },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 11, minHeight: 280 },
  workSansText: { fontFamily: fonts.workSansBold },
  bodyText: { fontFamily: fonts.nunitoRegular, lineHeight: 20 },
  nunitoSemibold: { fontFamily: fonts.nunitoSemibold },
  pressed: { opacity: 0.8 },
});