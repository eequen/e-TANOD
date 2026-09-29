import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { ArrowLeft } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "../theme";
import { Txt } from "./Txt";

export function ScreenHeader({ title, onBack }: { title: string; onBack: () => void }) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.header, { paddingTop: insets.top, minHeight: 56 + insets.top }]}>
      <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Go back" style={styles.back}>
        <ArrowLeft size={20} color={colors.white} />
      </Pressable>
      <Txt size={16} weight="bold" color={colors.white} style={styles.title}>{title}</Txt>
      <View style={styles.back} />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { minHeight: 56, flexDirection: "row", alignItems: "center", backgroundColor: colors.maroon, paddingHorizontal: 12 },
  back: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  title: { flex: 1, textAlign: "center" },
});