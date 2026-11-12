import React, { useEffect, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Check, Circle, CircleCheck, ClipboardList, MessageSquareText, UserCheck } from "lucide-react-native";
import { Button } from "../components/Button";
import { ErrorBanner } from "../components/ErrorBanner";
import { ResidentBottomBar } from "../components/ResidentBottomBar";
import { ScreenHeader } from "../components/ScreenHeader";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { CasualtyReport, getErrorMessage, reportsApi } from "../services/api";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "ReportStatus">;
const STEPS = ["Submitted", "Verified", "Resolved"] as const;

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString();
}

export default function ReportStatusScreen({ navigation, route }: Props) {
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
  const severity = report?.severity;
  const severityColors = severity === "Severe" ? { bg: colors.red, fg: colors.white }
    : severity === "Moderate" ? { bg: colors.gold, fg: colors.maroonDark }
    : { bg: "#DDEFE3", fg: colors.green };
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
      <StatusBar style="light" />
      <ScreenHeader title="Report status" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.body}>
        {loading ? <ActivityIndicator size="large" color={colors.maroon} /> : error ? <ErrorBanner message={error} /> : !report ? (
          <View style={styles.empty}><ClipboardList size={36} color={colors.maroon} /><Txt size={18} weight="bold">No report found</Txt><Txt size={12} color={colors.muted}>Submitted reports for this account will appear here.</Txt></View>
        ) : (
          <>
            <View style={styles.reportCard}>
              <View style={styles.reportIcon}><ClipboardList size={22} color={colors.maroon} /></View>
              <View style={styles.reportInfo}><Txt size={14} weight="bold">{reference}</Txt><Txt size={11} color={colors.muted}>{report.disasterType} · Household {report.householdId}</Txt><Txt size={10} color={colors.muted}>{formatDate(report.createdAt)}</Txt></View>
              <View style={[styles.badge, currentStep === 2 && styles.badgeDone]}><Txt size={9} weight="bold" color={colors.maroonDark}>{report.status}</Txt></View>
            </View>
            {severity && <View style={[styles.severityChip, { backgroundColor: severityColors.bg }]}><Txt size={10} weight="bold" color={severityColors.fg}>DAMAGE SEVERITY · {severity.toUpperCase()}</Txt></View>}
            {report.responderName && isActive && (
              <View style={styles.responderCard}>
                <View style={styles.responderIcon}><UserCheck size={20} color={colors.white} /></View>
                <View style={styles.responderInfo}>
                  <Txt size={9} weight="bold" color={colors.white}>RESPONDER INCOMING</Txt>
                  <Txt size={15} weight="bold" color={colors.white}>{report.responderName}</Txt>
                  {report.assignedAt && <Txt size={10} color="#F0CFCF">Assigned {formatDate(report.assignedAt)}</Txt>}
                </View>
              </View>
            )}
            {report.status === "Resolved" && (
              <View style={styles.resolvedBox}>
                <CircleCheck size={18} color={colors.green} />
                <Txt size={11} weight="semibold" style={styles.resolvedText}>
                  {report.resolvedBy === "resident" ? "You marked this report as resolved" : report.resolvedBy === "admin" ? "The barangay marked this report as resolved" : "This report was marked as resolved"}
                  {report.resolvedAt ? ` · ${formatDate(report.resolvedAt)}` : ""}
                </Txt>
              </View>
            )}
            <Txt size={19} weight="bold">Status timeline</Txt>
            <Txt size={11} color={colors.muted}>Track the latest progress from the barangay response team.</Txt>
            <View style={styles.timeline}>
              {STEPS.map((step, index) => {
                const complete = index <= currentStep;
                const isCurrent = index === currentStep;
                return (
                  <View key={step} style={styles.stepRow}>
                    <View style={styles.track}>{complete ? <View style={styles.completeDot}><Check size={15} color={colors.white} /></View> : <Circle size={25} color={colors.border} fill={colors.surface} />}{index < STEPS.length - 1 && <View style={[styles.connector, index < currentStep && styles.connectorDone]} />}</View>
                    <View style={[styles.stepCard, isCurrent && styles.stepCurrent]}><Txt size={14} weight="bold">{step}</Txt><Txt size={11} color={colors.muted}>{step === "Submitted" ? "Your report has been received by the system." : step === "Verified" ? "The barangay team is reviewing the information." : "Assistance was recorded as complete."}</Txt>{isCurrent && <Txt size={9} weight="semibold" color={colors.maroon}>CURRENT STATUS · {formatDate(report.createdAt)}</Txt>}</View>
                  </View>
                );
              })}
            </View>
            {isActive && <Button label="Mark as resolved" onPress={confirmResolve} icon={<Check size={17} color={colors.maroonDark} />} />}
            <View style={styles.updateBox}><MessageSquareText size={16} color={colors.white} /><Txt size={11} weight="medium" color={colors.white} style={styles.updateText}>Updates will appear here when the report status changes.</Txt></View>
          </>
        )}
      </ScrollView>
      <ResidentBottomBar active="Home" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  body: { padding: 17, gap: 12, flexGrow: 1 },
  reportCard: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 11, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  reportIcon: { width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: colors.blush },
  reportInfo: { flex: 1, gap: 3 },
  badge: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: 12, backgroundColor: colors.gold },
  badgeDone: { backgroundColor: "#DDEFE3" },
  severityChip: { alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  responderCard: { flexDirection: "row", alignItems: "center", gap: 11, padding: 13, borderRadius: 11, backgroundColor: colors.maroon },
  responderIcon: { width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 20, backgroundColor: colors.maroonDark },
  responderInfo: { flex: 1, gap: 3 },
  resolvedBox: { flexDirection: "row", alignItems: "center", gap: 9, padding: 12, borderRadius: 10, backgroundColor: "#DDEFE3" },
  resolvedText: { flex: 1, color: colors.maroonDark },
  timeline: { gap: 0, marginTop: 3 },
  stepRow: { flexDirection: "row", gap: 10, minHeight: 91 },
  track: { width: 29, alignItems: "center" },
  completeDot: { width: 25, height: 25, alignItems: "center", justifyContent: "center", borderRadius: 13, backgroundColor: colors.green },
  connector: { width: 2, flex: 1, backgroundColor: colors.border, marginVertical: 2 },
  connectorDone: { backgroundColor: colors.green },
  stepCard: { flex: 1, alignSelf: "flex-start", gap: 5, padding: 12, borderRadius: 10, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  stepCurrent: { backgroundColor: "#FFF5D4", borderColor: colors.goldBorder },
  updateBox: { flexDirection: "row", alignItems: "center", gap: 9, padding: 12, borderRadius: 9, backgroundColor: colors.maroon },
  updateText: { flex: 1 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 11, minHeight: 280 },
});