import React from "react";
import { StyleSheet, View } from "react-native";
import { CircleAlert } from "lucide-react-native";
import { colors } from "../theme";
import { Txt } from "./Txt";

export function ErrorBanner({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <View accessibilityRole="alert" style={styles.banner}>
      <CircleAlert size={17} color={colors.maroon} />
      <Txt size={12} color={colors.maroonDark} style={styles.text}>{message}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: "row", alignItems: "flex-start", gap: 8, width: "100%", backgroundColor: colors.blush, borderRadius: 8, padding: 10 },
  text: { flex: 1 },
});