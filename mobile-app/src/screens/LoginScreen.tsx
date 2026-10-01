import React, { useRef, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Check, Eye, EyeOff, MapPin } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "../components/Button";
import { ErrorBanner } from "../components/ErrorBanner";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { getErrorMessage } from "../services/api";
import { colors, fonts } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "Login">;

export default function LoginScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { login } = useAuth();
  const passwordRef = useRef<TextInput>(null);
  const [censusId, setCensusId] = useState("");
  const [password, setPassword] = useState("");
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async () => {
    if (!censusId.trim() || !password) {
      setError("Please enter your Census ID and password.");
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
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" bounces={false}>
        <View style={[styles.brand, { paddingTop: insets.top + 9 }]}>
          <View style={styles.logoRow}>
            <View style={styles.logoCircle}><Txt size={22} weight="bold" color={colors.maroonDark}>e</Txt></View>
            <View style={styles.wordmark}><Txt size={24} weight="bold" color={colors.maroonDark}>TANOD</Txt><MapPin size={22} color={colors.maroonDark} /></View>
          </View>
          <Txt size={10} weight="medium" color={colors.muted} style={styles.tagline}>
            Every-home Tracking and Alert Network for Disaster Casualty Reporting
          </Txt>
        </View>

        <View style={[styles.form, { paddingBottom: 28 + insets.bottom }]}>
          <Txt size={18} weight="bold" color={colors.white}>Log in to your account</Txt>
          <View style={styles.input}>
            <TextInput
              style={styles.inputText}
              placeholder="Username, Census ID, or mobile number"
              placeholderTextColor={colors.muted}
              value={censusId}
              onChangeText={setCensusId}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
            />
          </View>
          <View style={[styles.input, styles.passwordInput]}>
            <TextInput
              ref={passwordRef}
              style={[styles.inputText, styles.flex]}
              placeholder="Password"
              placeholderTextColor={colors.muted}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="go"
              onSubmitEditing={onSubmit}
            />
            <Pressable onPress={() => setShowPassword((visible) => !visible)} hitSlop={12} accessibilityRole="button" accessibilityLabel={showPassword ? "Hide password" : "Show password"}>
              <EyeIcon size={17} color={colors.maroon} />
            </Pressable>
          </View>
          <View style={styles.formLinks}>
            <Pressable style={styles.remember} onPress={() => setKeepSignedIn((value) => !value)} accessibilityRole="checkbox" accessibilityState={{ checked: keepSignedIn }}>
              <View style={[styles.checkbox, keepSignedIn && styles.checkboxOn]}>{keepSignedIn ? <Check size={11} color={colors.maroonDark} strokeWidth={3} /> : null}</View>
              <Txt size={10} color={colors.white}>Keep me signed in</Txt>
            </Pressable>
            <Txt size={10} weight="semibold" color={colors.gold} onPress={() => navigation.navigate("ForgotPassword")}>Forgot Password?</Txt>
          </View>
          <ErrorBanner message={error} />
          <Button label="Log in" onPress={onSubmit} loading={submitting} />
          <Txt size={12} weight="medium" color={colors.white} style={styles.center}>
            {"Don't have an account?  "}
            <Txt size={12} weight="bold" color={colors.white} onPress={() => navigation.navigate("Register")}>Sign Up</Txt>
          </Txt>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.maroon },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  brand: { backgroundColor: colors.white, alignItems: "center", gap: 6, paddingBottom: 24, paddingHorizontal: 20 },
  logoRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  logoCircle: { width: 38, height: 38, borderRadius: 20, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  wordmark: { flexDirection: "row", alignItems: "center", gap: 2 },
  tagline: { maxWidth: 280, textAlign: "center" },
  form: { flex: 1, backgroundColor: colors.maroon, alignItems: "center", gap: 16, paddingHorizontal: 24, paddingTop: 28 },
  input: { width: "100%", backgroundColor: colors.white, borderRadius: 10, padding: 14 },
  passwordInput: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  formLinks: { width: "100%", flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  remember: { flexDirection: "row", alignItems: "center", gap: 6 },
  checkbox: { width: 15, height: 15, borderRadius: 3, borderWidth: 1, borderColor: colors.white, alignItems: "center", justifyContent: "center" },
  checkboxOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  inputText: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 17, padding: 0, color: colors.text },
  center: { textAlign: "center" },
});