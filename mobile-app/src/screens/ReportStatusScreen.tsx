import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, StyleSheet, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, CircleCheck, UserCheck } from "lucide-react-native";
import { Button } from "../components/Button";
import { CollapsingHeader, serviceHeaderDesign, ServiceHeaderContent } from "../components/CollapsingHeader";
import { ErrorBanner } from "../components/ErrorBanner";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { usePolling } from "../hooks/usePolling";
import { RootStackParamList } from "../navigation/types";
import { CasualtyReport, getErrorMessage, reportsApi } from "../services/api";
import { colors, fonts } from "../theme";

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
  green: "#1f7a3f",
  greenSoft: "#DDEFE3",
  gold: "#f2c94c",
  maroon: "#5c0007",
  maroonDark: "#3d0004",
  responderMuted: "#F0CFCF",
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
  const requestSeq = useRef(0);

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
            } catch (cause) { setError(getErrorMessage(cause)); }
          },
        },
      ],
    );
  }

  return (
    <View style={styles.screen}>
      <CollapsingHeader
        title="Report Status"
        onBack={() => navigation.goBack()}
        design={serviceHeaderDesign(105, 24)}
        centerHeaderContent
        contentTopGap={20}
        renderHeaderContent={(progress) => (
          <ServiceHeaderContent
            progress={progress}
            title="Report Status"
            onBack={() => navigation.goBack()}
          />
        )}
        contentStyle={[styles.body, { paddingBottom: 24 + insets.bottom }]}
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

            {severity && <View style={[styles.severityChip, { backgroundColor: severityColors.bg }]}><Txt size={10} weight="bold" color={severityColors.fg}>DAMAGE SEVERITY · {severity.toUpperCase()}</Txt></View>}
            {report.responderName && isActive && (
              <View style={styles.responderCard}>
                <View style={styles.responderIcon}><UserCheck size={20} color={ui.white} /></View>
                <View style={styles.responderInfo}>
                  <Txt size={9} weight="bold" color={ui.white}>RESPONDER INCOMING</Txt>
                  <Txt size={15} weight="bold" color={ui.white}>{report.responderName}</Txt>
                  {report.assignedAt && <Txt size={10} color={ui.responderMuted}>Assigned {formatDate(report.assignedAt)}</Txt>}
                </View>
              </View>
            )}
            {report.status === "Resolved" && (
              <View style={styles.resolvedBox}>
                <CircleCheck size={18} color={ui.green} />
                <Txt size={11} weight="semibold" style={styles.resolvedText}>
                  {report.resolvedBy === "resident" ? "You marked this report as resolved" : report.resolvedBy === "admin" ? "The barangay marked this report as resolved" : "This report was marked as resolved"}
                  {report.resolvedAt ? ` · ${formatDate(report.resolvedAt)}` : ""}
                </Txt>
              </View>
            )}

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
            {isActive && <Button label="Mark as resolved" onPress={confirmResolve} icon={<Check size={17} color={colors.maroonDark} />} />}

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
      </CollapsingHeader>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ui.background },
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
  severityChip: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  responderCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    padding: 16,
    borderRadius: 16,
    backgroundColor: ui.maroon,
  },
  responderIcon: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    backgroundColor: ui.maroonDark,
  },
  responderInfo: { flex: 1, gap: 3 },
  resolvedBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    padding: 14,
    borderRadius: 14,
    backgroundColor: ui.greenSoft,
  },
  resolvedText: { flex: 1, color: ui.maroonDark, lineHeight: 17 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 11, minHeight: 280 },
  workSansText: { fontFamily: fonts.workSansBold },
  bodyText: { fontFamily: fonts.nunitoRegular, lineHeight: 20 },
  nunitoSemibold: { fontFamily: fonts.nunitoSemibold },
  pressed: { opacity: 0.8 },
});