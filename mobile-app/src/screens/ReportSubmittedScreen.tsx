import React, { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { ArrowRight, CircleCheck } from "lucide-react-native";
import { Button } from "../components/Button";
import { Txt } from "../components/Txt";
import { RootStackParamList } from "../navigation/types";
import { reportsApi } from "../services/api";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "ReportSubmitted">;

export default function ReportSubmittedScreen({ navigation, route }: Props) {
  const [reference, setReference] = useState<string | null>(null);

  useEffect(() => {
    reportsApi.get(route.params.reportId)
      .then((report) => setReference(`RPT-${String(report.reportId).padStart(5, "0")}`))
      .catch(() => setReference(null));
  }, [route.params.reportId]);

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <View style={styles.mark}><CircleCheck size={57} color={colors.green} strokeWidth={1.8} /></View>
      <Txt size={30} weight="bold" color={colors.maroonDark} style={styles.title}>Report submitted</Txt>
      <Txt size={13} color={colors.muted} style={styles.copy}>Your report has been received by the barangay response team.</Txt>
      {reference && <View style={styles.reference}><Txt size={10} weight="semibold" color={colors.muted}>REFERENCE NUMBER</Txt><Txt size={18} weight="bold" color={colors.maroon}>{reference}</Txt></View>}
      <View style={styles.actions}>
        <Button label="View report status" onPress={() => navigation.replace("ReportStatus", { reportId: route.params.reportId })} icon={<ArrowRight size={17} color={colors.maroonDark} />} />
        <Button label="Back to home" variant="dark" onPress={() => navigation.popToTop()} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface, padding: 27, gap: 17 },
  mark: { width: 112, height: 112, alignItems: "center", justifyContent: "center", borderRadius: 60, backgroundColor: "#E6F3EA" },
  title: { textAlign: "center" },
  copy: { textAlign: "center", maxWidth: 285, lineHeight: 20 },
  reference: { alignItems: "center", gap: 5, padding: 14, width: "100%", borderRadius: 10, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  actions: { width: "100%", gap: 11, marginTop: 7 },
});