import React, { useRef, useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Check, Eye, EyeOff } from "lucide-react-native";
import Svg, {
  Circle,
  Defs,
  LinearGradient as SvgLinearGradient,
  Rect,
  Stop,
} from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BrandLogo } from "../components/BrandLogo";
import { ErrorBanner } from "../components/ErrorBanner";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { getErrorMessage } from "../services/api";
import { useResponsive } from "../hooks/useResponsive";
import { fonts } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "Login">;

const backgroundImage = require("../assets/images/landing_tanodbg.png");

export default function LoginScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useResponsive();
  const { login } = useAuth();
  const passwordRef = useRef<TextInput>(null);

  const [censusId, setCensusId] = useState("");
  const [password, setPassword] = useState("");
  const [keepSignedIn, setKeepSignedIn] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async () => {
    if (!censusId.trim() || !password) {
      setError(
        "Please enter your username, Census ID, or mobile number and password."
      );
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await login(censusId.trim(), password, keepSignedIn);
    } catch (cause) {
      setError(getErrorMessage(cause));
      setSubmitting(false);
    }
  };

  const EyeIcon = showPassword ? EyeOff : Eye;

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={0}
    >
      <StatusBar style="light" />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        bounces={false}
        showsVerticalScrollIndicator={false}
      >
        {/* ========== GRADIENT HEADER ========== */}
        <View style={styles.header}>
          <Svg
            width="100%"
            height="100%"
            viewBox="0 0 400 320"
            preserveAspectRatio="xMidYMid slice"
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          >
            <Defs>
              <SvgLinearGradient
                id="loginHeaderGradient"
                x1="0%"
                y1="50%"
                x2="100%"
                y2="50%"
              >
                <Stop offset="0%" stopColor="#171719" />
                <Stop offset="15%" stopColor="#8A260D" />
                <Stop offset="79%" stopColor="#FE9000" />
                <Stop offset="90%" stopColor="#A34A05" />
                <Stop offset="100%" stopColor="#320508" />
              </SvgLinearGradient>
            </Defs>
            <Rect width="400" height="320" fill="url(#loginHeaderGradient)" />
            <Circle cx="330" cy="90" r="155" fill="#FE9000" opacity={0.12} />
          </Svg>

          {/* Faded hero background image */}
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Image
              source={backgroundImage}
              style={[styles.heroImage, { left: (width - 929) / 2 }]}
              resizeMode="cover"
            />
          </View>

          {/* Logo */}
          <View style={[styles.logoContainer, { top: insets.top + 100}]}>
            <BrandLogo height={64} variant="light" />
          </View>

          {/* Title */}
          <Txt
            size={24}
            weight="bold"
            color="#FFFFFF"
            style={styles.headerTitle}
          >
            Log in to your Account
          </Txt>
        </View>

        {/* ========== FORM ========== */}
        <View
          style={[
            styles.form,
            { paddingBottom: 32 + insets.bottom },
          ]}
        >
          {/* Census ID */}
          <View style={styles.field}>
            <Txt size={14} weight="semibold" color="#262626" style={styles.label}>
              Census ID
            </Txt>
            <TextInput
              style={styles.input}
              placeholder="Enter username, Census ID, or Mobile Number"
              placeholderTextColor="#69666A"
              value={censusId}
              onChangeText={setCensusId}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
            />
          </View>

          {/* Password */}
          <View style={styles.field}>
            <Txt size={14} weight="semibold" color="#262626" style={styles.label}>
              Password
            </Txt>
            <View style={styles.passwordWrapper}>
              <TextInput
                ref={passwordRef}
                style={[styles.input, styles.passwordInput]}
                placeholder="Enter your password"
                placeholderTextColor="#69666A"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="password"
                returnKeyType="go"
                onSubmitEditing={onSubmit}
              />
              <Pressable
                onPress={() => setShowPassword((v) => !v)}
                style={styles.eyeButton}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? "Hide password" : "Show password"}
              >
                <EyeIcon size={20} color="#8A260D" />
              </Pressable>
            </View>
          </View>

          {/* Keep me signed in + Forgot Password */}
          <View style={styles.linksRow}>
            {Platform.OS === "web" ? (
              <Txt size={12} color="#69666A">
                Browser session ends when this tab closes.
              </Txt>
            ) : (
              <Pressable
                style={styles.remember}
                onPress={() => setKeepSignedIn((v) => !v)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: keepSignedIn }}
              >
                <View style={[styles.checkbox, keepSignedIn && styles.checkboxOn]}>
                  {keepSignedIn && (
                    <Check size={12} color="#FFFFFF" strokeWidth={3} />
                  )}
                </View>
                <Txt
                  size={14}
                  weight={keepSignedIn ? "semibold" : "regular"}
                  color={keepSignedIn ? "#8A260D" : "#262626"}
                >
                  Keep me signed in
                </Txt>
              </Pressable>
            )}

            <Pressable onPress={() => navigation.navigate("ForgotPassword")}>
              <Txt size={14} color="#262626" style={styles.forgot}>
                Forgot Password?
              </Txt>
            </Pressable>
          </View>

          {/* Error */}
          <ErrorBanner message={error} />

          {/* Log in button */}
          <Pressable
            onPress={onSubmit}
            disabled={submitting}
            style={({ pressed }) => [
              styles.loginButton,
              pressed && styles.loginButtonPressed,
              submitting && styles.loginButtonDisabled,
            ]}
          >
            <Txt size={20} weight="bold" color="#FFFFFF">
              {submitting ? "Logging in..." : "Log in"}
            </Txt>
          </Pressable>

          {/* Register link */}
          <Pressable
            onPress={() => navigation.navigate("Register")}
            style={styles.registerLink}
          >
            <Txt size={12} color="#69666A" style={styles.registerText}>
              Do you have an account?{" "}
              <Txt size={12} weight="semibold" color="#8A260D">
                Register here
              </Txt>
            </Txt>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  scrollContent: {
    flexGrow: 1,
  },

  /* ===== Header ===== */
  header: {
    height: 298,
    overflow: "hidden",
    // subtle shadow like Figma
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 8,
  },
  heroImage: {
    position: "absolute",
    top: -101,
    width: 929,
    height: 929,
    opacity: 0.18,
  },
  logoContainer: {
    position: "absolute",
    left: 24,
    right: 24,
    height: 80,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    position: "absolute",
    bottom: 28,
    left: 24,
    right: 24,
    textAlign: "center",
    lineHeight: 28,
  },

  /* ===== Form ===== */
  form: {
    width: "100%",
    maxWidth: 390,
    alignSelf: "center",
    paddingHorizontal: 24,
    paddingTop: 44,
    gap: 20,

    // White card with rounded top
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
  },
  field: {
    gap: 8,
  },
  label: {},
  input: {
    height: 52,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DDD9D5",
    borderRadius: 12,
    paddingHorizontal: 15,
    fontFamily: fonts.regular,
    fontSize: 14,
    color: "#262626",
  },
  passwordWrapper: {
    position: "relative",
    justifyContent: "center",
  },
  passwordInput: {
    paddingRight: 48,
  },
  eyeButton: {
    position: "absolute",
    right: 14,
    height: 32,
    width: 32,
    alignItems: "center",
    justifyContent: "center",
  },

  /* Links row */
  linksRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 24,
  },
  remember: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: "#8A260D",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },
  checkboxOn: {
    backgroundColor: "#8A260D",
    borderColor: "#8A260D",
  },
  forgot: {},

  /* Login button */
  loginButton: {
    height: 52,
    backgroundColor: "#171719",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  loginButtonPressed: {
    backgroundColor: "#000000",
  },
  loginButtonDisabled: {
    opacity: 0.7,
  },

  /* Register */
  registerLink: {
    alignItems: "center",
    paddingVertical: 8,
  },
  registerText: {
    textAlign: "center",
  },
});