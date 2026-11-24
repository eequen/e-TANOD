import React from "react";
import { Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { SvgUri } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BrandLogo } from "../components/BrandLogo";
import { Txt } from "../components/Txt";
import { RootStackParamList } from "../navigation/types";
import { colors, fonts } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "ForgotPassword">;

const forgotPasswordIconSource = require("../assets/icons/icon-forgot-password.svg");

const ui = {
  bg: "#f5f4f2",
  text: "#262626",
  muted: "#69666a",
  border: "#ddd9d5",
  card: "#ffffff",
  button: "#262626",
  maroon: "#8a260d",
  linkHover: "#ad4804",
};

export default function ForgotPasswordScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const goToLogin = () => navigation.navigate("Login");

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />

      <View style={styles.headerShadow}>
        <View
          style={[
            styles.header,
            { minHeight: 105 + insets.top, paddingTop: insets.top },
          ]}
        >
          <LinearGradient
            colors={["#171719", "#8a260d", "#fe9000", "#ad4804", "#5c0007"]}
            locations={[0, 0.15385, 0.70571, 0.90504, 1]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
          <Txt
            size={28}
            weight="bold"
            color={colors.white}
            accessibilityRole="header"
            style={styles.headerTitle}
          >
            Forgot Password?
          </Txt>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(48, insets.bottom + 24) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={styles.illustration}
          accessible
          accessibilityLabel="Account recovery identification"
        >
          <SvgUri
            uri={Image.resolveAssetSource(forgotPasswordIconSource).uri}
            width={82}
            height={118}
          />
        </View>

        <View style={styles.card}>
          <Txt
            size={20}
            weight="bold"
            color={ui.text}
            accessibilityRole="header"
            style={styles.cardTitle}
          >
            Account Assistance Required
          </Txt>
          <Txt size={14} color={ui.muted} style={styles.cardBody}>
            Please visit your Barangay Hall to reset or recover your account.
            Bring your valid ID for verification.
          </Txt>
          <Pressable
            onPress={goToLogin}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.button,
              pressed && {
                opacity: 0.85,
                transform: [{ scale: 0.99 }],
              },
            ]}
          >
            <Txt size={14} weight="semibold" color={colors.white}>
              Got it!
            </Txt>
          </Pressable>
        </View>

        <Pressable onPress={goToLogin} accessibilityRole="button">
          <Txt size={14} color={ui.text} style={styles.loginPrompt}>
            Remember your password?{" "}
            <Txt
              size={14}
              weight="semibold"
              color={ui.linkHover}
              style={styles.loginLink}
            >
              Log In
            </Txt>
          </Txt>
        </Pressable>

        <BrandLogo height={49} variant="dark" />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ui.bg },
  headerShadow: {
    backgroundColor: "#171719",
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  header: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    overflow: "hidden",
  },
  headerTitle: {
    width: "100%",
    maxWidth: 520,
    textAlign: "center",
    fontFamily: fonts.bold,
    lineHeight: 36,
  },
  content: {
    flexGrow: 1,
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    alignItems: "center",
    gap: 24,
    paddingHorizontal: 24,
    paddingTop: 52,
    paddingBottom: 48,
  },
  illustration: {
    width: 82,
    height: 118,
    alignItems: "center",
    justifyContent: "center",
  },
  card: {
    width: "100%",
    padding: 24,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: ui.border,
    backgroundColor: ui.card,
    shadowColor: "#1f140f",
    shadowOpacity: 0.07,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  cardTitle: { lineHeight: 28 },
  cardBody: {
    marginTop: 16,
    lineHeight: 20,
  },
  button: {
    marginTop: 16,
    height: 52,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    borderRadius: 12,
    backgroundColor: ui.button,
  },
  loginPrompt: { textAlign: "center", lineHeight: 20 },
  loginLink: { textDecorationLine: "underline" },
});
