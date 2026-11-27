import React, { useEffect, useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { SvgUri } from "react-native-svg";
import { Txt } from "../components/Txt";
import { RootStackParamList } from "../navigation/types";
import { reportsApi } from "../services/api";

type Props = NativeStackScreenProps<RootStackParamList, "ReportSubmitted">;
const reportSubmittedIcon = Image.resolveAssetSource(
  require("../assets/icons/icon-report-submitted.svg"),
).uri;

const ui = {
  text: "#262626",
  muted: "#69666a",
  border: "#ddd9d5",
  white: "#ffffff",
  orange: "#ff8c00",
  dark: "#171719",
};

export default function ReportSubmittedScreen({ navigation, route }: Props) {
  const [reference, setReference] = useState<string | null>(null);

  useEffect(() => {
    reportsApi.get(route.params.reportId)
      .then((report) => setReference(`RPT-${String(report.reportId).padStart(5, "0")}`))
      .catch(() => setReference(null));
  }, [route.params.reportId]);

  return (
    <View style={styles.overlay}>
      <View style={styles.card}>
        <View
          style={styles.iconSlot}
          accessible
          accessibilityLabel="Report submitted successfully"
        >
          <SvgUri uri={reportSubmittedIcon} width={72} height={72} />
        </View>

        <Txt size={24} weight="bold" color={ui.text} accessibilityRole="header" style={styles.title}>
          Report Submitted
        </Txt>

        <Txt size={14} color={ui.muted} style={styles.body}>
          Your report has been successfully submitted. Track your status as responders are making their way to you.
        </Txt>

        {reference && (
          <View style={styles.reference}>
            <Txt size={10} weight="semibold" color={ui.muted} style={styles.referenceLabel}>
              REFERENCE NUMBER
            </Txt>
            <Txt size={18} weight="bold" color={ui.text}>
              {reference}
            </Txt>
          </View>
        )}

        <View style={styles.actions}>
          <Pressable
            onPress={() => navigation.replace("ReportStatus", { reportId: route.params.reportId })}
            accessibilityRole="button"
            style={({ pressed }) => [styles.button, styles.statusButton, pressed && styles.pressed]}
          >
            <Txt size={14} weight="semibold" color={ui.white}>
              View report status
            </Txt>
          </Pressable>
          <Pressable
            onPress={() => navigation.popToTop()}
            accessibilityRole="button"
            style={({ pressed }) => [styles.button, styles.homeButton, pressed && styles.pressed]}
          >
            <Txt size={14} weight="semibold" color={ui.dark}>
              Back to home
            </Txt>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    backgroundColor: "rgba(0, 0, 0, 0.55)",
  },
  card: {
    width: "100%",
    maxWidth: 400,
    padding: 24,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: ui.border,
    backgroundColor: ui.white,
    alignItems: "center",
    shadowColor: "#1f140f",
    shadowOpacity: 0.2,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  iconSlot: {
    width: 72,
    height: 72,
    marginBottom: 16,
  },
  title: {
    textAlign: "center",
    fontFamily: "Inter_700Bold",
  },
  body: {
    marginTop: 10,
    textAlign: "center",
    lineHeight: 20,
  },
  reference: {
    alignItems: "center",
    gap: 6,
    marginTop: 18,
  },
  referenceLabel: {
    letterSpacing: 0.7,
    fontFamily: "Inter_600SemiBold",
  },
  actions: {
    width: "100%",
    gap: 12,
    marginTop: 24,
  },
  button: {
    width: "100%",
    height: 50,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
  },
  statusButton: { backgroundColor: ui.dark },
  homeButton: {
    backgroundColor: ui.white,
    borderWidth: 1,
    borderColor: ui.dark,
  },
  pressed: { opacity: 0.85 },
});