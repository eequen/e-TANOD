import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { AtSign, Check, Lock, Phone, ShieldCheck, User } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BrandLogo } from "../components/BrandLogo";
import { Button } from "../components/Button";
import { ErrorBanner } from "../components/ErrorBanner";
import { InputRow } from "../components/InputRow";
import { ServerFixPanel } from "../components/ServerFixPanel";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { getErrorMessage } from "../services/api";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "Register">;
const MIN_PASSWORD_LENGTH = 8;

export default function RegisterScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { register } = useAuth();
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    if (!fullName.trim()) return "Please enter your full name.";
    if (mobile.replace(/\D/g, "").length < 10) return "Please enter a valid mobile number.";
    if (!/^[a-zA-Z0-9._-]{3,30}$/.test(username.trim())) return "Username must be 3-30 characters using letters, numbers, periods, underscores, or hyphens.";
    if (password.length < MIN_PASSWORD_LENGTH) return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
    if (password !== confirm) return "Passwords do not match.";
    if (!agreed) return "Please agree to the Terms and Privacy Policy.";
    return null;
  };

  const onSubmit = async () => {
    const problem = validate();
    setError(problem);
    if (problem) return;
    setSubmitting(true);
    try {
      await register(fullName.trim(), mobile.trim(), username.trim(), password);
    } catch (cause) {
      setError(getErrorMessage(cause));
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <StatusBar style="light" />
      <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
        <BrandLogo height={26} style={styles.headerLogo} />
        <Txt size={18} weight="bold" color={colors.white}>Create Your e-TANOD Account</Txt>
        <Txt size={12} color={colors.white} style={styles.headerSubtitle}>Register using your census details for a verified account.</Txt>
      </View>
      <ScrollView style={styles.flex} contentContainerStyle={[styles.body, { paddingBottom: 24 + insets.bottom }]} keyboardShouldPersistTaps="handled">
        <Txt size={18} weight="bold">Register Your Account</Txt>
        <Txt size={12} color={colors.muted}>Use your census details to create a verified resident account.</Txt>
        <InputRow label="Name" icon={User} placeholder="Enter your full name" value={fullName} onChangeText={setFullName} autoCapitalize="words" autoComplete="name" />
        <InputRow label="Mobile Number" icon={Phone} placeholder="09XX XXX XXXX" value={mobile} onChangeText={setMobile} keyboardType="phone-pad" autoComplete="tel" />
        <InputRow label="Create Username" icon={AtSign} placeholder="Choose a username" value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} />
        <InputRow label="Create Password" icon={Lock} password placeholder="Enter your password" value={password} onChangeText={setPassword} autoCapitalize="none" autoCorrect={false} />
        <InputRow label="Confirm Password" icon={Lock} password placeholder="Confirm your password" value={confirm} onChangeText={setConfirm} autoCapitalize="none" autoCorrect={false} />
        <View style={styles.verifiedCard}>
          <ShieldCheck size={22} color={colors.maroon} />
          <View style={styles.verifiedText}>
            <Txt size={13} weight="bold">Census-Verified Account</Txt>
            <Txt size={11} color={colors.muted}>Your household information will be matched with barangay census records.</Txt>
          </View>
        </View>
        <Pressable style={styles.terms} onPress={() => setAgreed((value) => !value)} accessibilityRole="checkbox" accessibilityState={{ checked: agreed }}>
          <View style={[styles.checkbox, agreed && styles.checkboxOn]}>{agreed ? <Check size={12} color={colors.maroonDark} strokeWidth={3} /> : null}</View>
          <Txt size={11} color={colors.muted}>I agree to the Terms and Privacy Policy</Txt>
        </Pressable>
        <ErrorBanner message={error} />
        <Button label="Create Account" onPress={onSubmit} loading={submitting} />
        <Txt size={12} weight="medium" color={colors.muted} style={styles.center}>
          {"Already have an account?  "}
          <Txt size={12} weight="bold" color={colors.maroon} onPress={() => navigation.navigate("Login")}>Log In</Txt>
        </Txt>
        <ServerFixPanel variant="light" />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.white },
  header: { backgroundColor: colors.maroon, paddingBottom: 24, paddingHorizontal: 20, gap: 10 },
  headerLogo: { alignSelf: "flex-start" },
  headerSubtitle: { textAlign: "center", alignSelf: "stretch" },
  body: { paddingHorizontal: 20, paddingTop: 20, gap: 16 },
  verifiedCard: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.blush, borderRadius: 10, padding: 14 },
  verifiedText: { flex: 1, gap: 2 },
  terms: { flexDirection: "row", alignItems: "center", gap: 8 },
  checkbox: { width: 16, height: 16, borderRadius: 4, borderWidth: 1.5, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  checkboxOn: { backgroundColor: colors.gold, borderColor: colors.goldBorder },
  center: { textAlign: "center" },
});