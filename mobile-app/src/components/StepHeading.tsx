import React from "react";
import { StyleSheet, View } from "react-native";
import { colors } from "../theme";
import { Txt } from "./Txt";

export function StepHeading({ step, title }: { step: number; title: string }) {
  return (
    <View style={styles.row}>
      <View style={styles.number}><Txt size={11} weight="bold" color={colors.maroonDark}>{step}</Txt></View>
      <Txt size={14} weight="bold" style={styles.title}>{title}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 9 },
  number: { width: 23, height: 23, borderRadius: 12, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  title: { flex: 1 },
});