import React, { useCallback, useState } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { UserCheck } from "lucide-react-native";
import { Button } from "./Button";
import { Txt } from "./Txt";
import { RootStackParamList } from "../navigation/types";
import { CasualtyReport, reportsApi } from "../services/api";
import { colors } from "../theme";

type Nav = NativeStackNavigationProp<RootStackParamList>;

/** Device-local map of reportId → the assignedAt the resident already acknowledged. */
const ACK_KEY = "etanod.responderAcks";

function parseAcks(raw: string | null): Record<string, string> {
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, string>;
  } catch {
    return {};
  }
}

/**
 * In-app pop-up shown on Home when the barangay has assigned a responder to
 * one of this resident's reports and the resident has not acknowledged it yet.
 * (Push notifications are not available in this prototype — this is the
 * in-app equivalent and appears whenever the resident opens the app.)
 */
export function ResponderIncomingModal() {
  const navigation = useNavigation<Nav>();
  const [pending, setPending] = useState<CasualtyReport | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        try {
          const [rawAcks, reports] = await Promise.all([
            AsyncStorage.getItem(ACK_KEY).catch(() => null),
            reportsApi.list(),
          ]);
          if (!active) return;
          const acks = parseAcks(rawAcks);
          const next = reports.find((report) => {
            if (!report.responderName || !report.assignedAt) return false;
            if (report.status !== "Submitted" && report.status !== "Verified") return false;
            const ackedAt = acks[String(report.reportId)];
            return !ackedAt || new Date(report.assignedAt).getTime() > new Date(ackedAt).getTime();
          }) ?? null;
          if (next) setPending(next);
        } catch {
          // Feed unreachable: stay quiet rather than showing a stale alert.
        }
      })();
      return () => { active = false; };
    }, [])
  );

  async function acknowledge(openStatus: boolean) {
    if (!pending) return;
    const reportId = pending.reportId;
    try {
      const rawAcks = await AsyncStorage.getItem(ACK_KEY);
      const acks = parseAcks(rawAcks);
      acks[String(reportId)] = pending.assignedAt ?? new Date().toISOString();
      await AsyncStorage.setItem(ACK_KEY, JSON.stringify(acks));
    } catch {
      // Device-only preference; worst case the pop-up shows again.
    }
    setPending(null);
    if (openStatus) navigation.navigate("ReportStatus", { reportId });
  }

  if (!pending) return null;
  const reference = `RPT-${String(pending.reportId).padStart(5, "0")}`;
  const severityTone = pending.severity === "Severe" ? { bg: colors.red, fg: colors.white }
    : pending.severity === "Moderate" ? { bg: colors.gold, fg: colors.maroonDark }
    : { bg: "#DDEFE3", fg: colors.green };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => void acknowledge(false)}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.iconCircle}><UserCheck size={26} color={colors.white} /></View>
          <Txt size={10} weight="bold" color={colors.maroon} style={styles.center}>RESPONDER INCOMING</Txt>
          <Txt size={19} weight="bold" style={styles.center}>{pending.responderName}</Txt>
          <Txt size={12} color={colors.muted} style={styles.center}>
            {pending.disasterType} report · {reference}
          </Txt>
          {pending.severity && (
            <View style={[styles.severityChip, { backgroundColor: severityTone.bg }]}>
              <Txt size={10} weight="bold" color={severityTone.fg}>DAMAGE SEVERITY · {pending.severity.toUpperCase()}</Txt>
            </View>
          )}
          <Txt size={11} color={colors.muted} style={styles.center}>
            The barangay assigned a responder to your report. You can track the progress and confirm once it is resolved.
          </Txt>
          <Button label="View report status" onPress={() => void acknowledge(true)} icon={<UserCheck size={17} color={colors.maroonDark} />} />
          <Pressable onPress={() => void acknowledge(false)} hitSlop={10}>
            <Txt size={12} weight="bold" color={colors.muted}>Dismiss</Txt>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: "rgba(44, 12, 16, 0.55)" },
  card: { width: "100%", maxWidth: 360, gap: 11, padding: 22, borderRadius: 16, backgroundColor: colors.white, alignItems: "center" },
  iconCircle: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.maroon, alignItems: "center", justifyContent: "center" },
  center: { textAlign: "center" },
  severityChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
});
