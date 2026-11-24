import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Txt } from "../components/Txt";
import { RootStackParamList } from "../navigation/types";
import { reportsApi } from "../services/api";

type Props = NativeStackScreenProps<RootStackParamList, "ReportSubmitted">;

const ui = {
  background: "#f5f4f2",
  text: "#262626",
  muted: "#69666a",
  border: "#ddd9d5",
  white: "#ffffff",
  orange: "#ff8c00",
  dark: "#171719",
};

export default function ReportSubmittedScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const [reference, setReference] = useState<string | null>(null);

  useEffect(() => {
    reportsApi.get(route.params.reportId)
      .then((report) => setReference(`RPT-${String(report.reportId).padStart(5, "0")}`))
      .catch(() => setReference(null));
  }, [route.params.reportId]);

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(32, insets.bottom + 24) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.headerShadow, { minHeight: 228 + insets.top }]}>
          <LinearGradient
            colors={["#171719", "#8a260d", "#fe9000", "#ad4804", "#5c0007"]}
            locations={[0, 0.15385, 0.70571, 0.90504, 1]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.header}
          />
        </View>

        <View style={styles.cardOuter}>
          <View style={styles.card}>
            <View style={styles.orangeBar} />
            <Txt
              size={28}
              weight="bold"
              color={ui.text}
              accessibilityRole="header"
              style={styles.title}
            >
              Report Submitted
            </Txt>

            {reference && (
              <View style={styles.reference}>
                <Txt size={10} weight="semibold" color={ui.muted} style={styles.referenceLabel}>
                  REFERENCE NUMBER
                </Txt>
                <Txt size={18} weight="bold" color={ui.text} style={styles.referenceValue}>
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
                <Txt size={14} weight="semibold" color={ui.white} style={styles.buttonText}>
                  View report status
                </Txt>
              </Pressable>
              <Pressable
                onPress={() => navigation.popToTop()}
                accessibilityRole="button"
                style={({ pressed }) => [styles.button, styles.homeButton, pressed && styles.pressed]}
              >
                <Txt size={14} weight="semibold" color={ui.white} style={styles.buttonText}>
                  Back to home
                </Txt>
              </Pressable>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ui.background },
  content: { flexGrow: 1, alignItems: "center" },
  headerShadow: {
    width: "100%",
    backgroundColor: ui.dark,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    shadowColor: "#000000",
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  header: {
    flex: 1,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    overflow: "hidden",
  },
  cardOuter: {
    width: "100%",
    maxWidth: 520,
    paddingHorizontal: 24,
    marginTop: -56,
  },
  card: {
    width: "100%",
    padding: 24,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: ui.border,
    backgroundColor: ui.white,
    shadowColor: "#1f140f",
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  orangeBar: {
    width: 44,
    height: 4,
    alignSelf: "center",
    borderRadius: 2,
    backgroundColor: ui.orange,
  },
  title: {
    marginTop: 22,
    textAlign: "center",
    lineHeight: 36,
    fontFamily: "Inter_700Bold",
  },
  reference: {
    alignItems: "center",
    gap: 6,
    marginTop: 26,
  },
  referenceLabel: {
    letterSpacing: 0.7,
    fontFamily: "Inter_600SemiBold",
  },
  referenceValue: {
    fontFamily: "Inter_700Bold",
  },
  actions: {
    width: "100%",
    gap: 12,
    marginTop: 32,
  },
  button: {
    width: "100%",
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
  },
  statusButton: { backgroundColor: ui.orange },
  homeButton: { backgroundColor: ui.dark },
  buttonText: { fontFamily: "Inter_600SemiBold" },
  pressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
});
