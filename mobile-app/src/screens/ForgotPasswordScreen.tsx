import React from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { BadgeHelp, ShieldAlert } from "lucide-react-native";
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  Rect,
  Stop,
} from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BrandLogo } from "../components/BrandLogo";
import { Txt } from "../components/Txt";
import { RootStackParamList } from "../navigation/types";
import { colors, fonts } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "ForgotPassword">;

const ui = {
  bg: "#f5f4f2",
  text: "#262626",
  muted: "#69666a",
  border: "#ddd9d5",
  card: "#ffffff",
  orange: "#ff8c00",
  orangePressed: "#e67e00",
  maroon: "#8a260d",
  linkHover: "#ad4804",
};

export default function ForgotPasswordScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const goToLogin = () => navigation.navigate("Login");

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />

      <View
        style={[
          styles.header,
          { height: 105 + insets.top, paddingTop: insets.top },
        ]}
      >
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 400 105"
          preserveAspectRatio="xMidYMid slice"
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        >
          <Defs>
            <SvgLinearGradient
              id="forgotPasswordHeaderGradient"
              x1="0%"
              y1="50%"
              x2="100%"
              y2="50%"
            >
              <Stop offset="0%" stopColor="#171719" />
              <Stop offset="15.385%" stopColor="#8a260d" />
              <Stop offset="70.571%" stopColor="#fe9000" />
              <Stop offset="90.504%" stopColor="#ad4804" />
              <Stop offset="100%" stopColor="#5c0007" />
            </SvgLinearGradient>
          </Defs>
          <Rect width="400" height="105" fill="url(#forgotPasswordHeaderGradient)" />
        </Svg>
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
          <BadgeHelp size={70} color={ui.maroon} strokeWidth={1.8} />
          <ShieldAlert
            size={28}
            color={ui.orange}
            strokeWidth={2}
            style={styles.alertIcon}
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
                backgroundColor: ui.orangePressed,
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
  header: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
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
  alertIcon: { position: "absolute", right: 0, top: 20 },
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
    backgroundColor: ui.orange,
  },
  loginPrompt: { textAlign: "center", lineHeight: 20 },
  loginLink: { textDecorationLine: "underline" },
});
