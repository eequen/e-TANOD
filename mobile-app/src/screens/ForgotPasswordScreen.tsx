import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { AlertTriangle, BadgeHelp, ShieldAlert } from "lucide-react-native";
import { BrandLogo } from "../components/BrandLogo";
import { Button } from "../components/Button";
import { ScreenHeader } from "../components/ScreenHeader";
import { Txt } from "../components/Txt";
import { RootStackParamList } from "../navigation/types";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "ForgotPassword">;

export default function ForgotPasswordScreen({ navigation }: Props) {
  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScreenHeader title="Account recovery" onBack={() => navigation.goBack()} />
      <View style={styles.content}>
        <View style={styles.icon}><BadgeHelp size={42} color={colors.maroon} /><ShieldAlert size={18} color={colors.red} style={styles.alertIcon} /></View>
        <Txt size={22} weight="bold" color={colors.maroonDark} style={styles.title}>Forgot password?</Txt>
        <View style={styles.notice}>
          <AlertTriangle size={23} color={colors.red} />
          <Txt size={16} weight="bold" color={colors.maroonDark}>Account assistance required</Txt>
          <Txt size={13} color={colors.text} style={styles.body}>Please visit your Barangay Hall to reset or recover your account. Bring your valid ID for verification.</Txt>
          <Button label="Got it!" onPress={() => navigation.navigate("Login")} />
        </View>
        <Pressable onPress={() => navigation.navigate("Login")} accessibilityRole="button">
          <Txt size={12} color={colors.muted}>Remember your password? <Txt size={12} weight="bold" color={colors.maroon}>Log in</Txt></Txt>
        </Pressable>
        <BrandLogo height={26} variant="dark" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  content: { flex: 1, alignItems: "center", justifyContent: "center", gap: 22, padding: 24 },
  icon: { position: "relative", marginBottom: 4 },
  alertIcon: { position: "absolute", right: -7, top: -5 },
  title: { textAlign: "center" },
  notice: { width: "100%", alignItems: "center", gap: 13, padding: 20, borderRadius: 14, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  body: { textAlign: "center", lineHeight: 20 },
});