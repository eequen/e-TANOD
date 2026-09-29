import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { colors } from "../theme";
import { Txt } from "./Txt";

interface Props {
  label: string;
  onPress: () => void;
  loading?: boolean;
  variant?: "dark" | "light";
  icon?: React.ReactNode;
}

export function Button({ label, onPress, loading = false, variant = "light", icon }: Props) {
  const dark = variant === "dark";
  return (
    <Pressable
      accessibilityRole="button"
      disabled={loading}
      onPress={onPress}
      style={({ pressed }) => [styles.button, dark && styles.dark, pressed && styles.pressed]}
    >
      {loading ? <ActivityIndicator color={dark ? colors.white : colors.maroonDark} /> : (
        <View style={styles.content}>
          {icon}
          <Txt size={14} weight="bold" color={dark ? colors.white : colors.maroonDark}>{label}</Txt>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 48, width: "100%", borderRadius: 10, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  dark: { backgroundColor: colors.maroonDark },
  content: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  pressed: { opacity: 0.82 },
});