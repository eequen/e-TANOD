import React, { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Info, KeyRound, ShieldCheck, UserRound } from "lucide-react-native";
import { ScreenHeader } from "../components/ScreenHeader";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { authApi, getErrorMessage } from "../services/api";
import { colors, fonts } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "SecuritySettings">;

export default function SecuritySettingsScreen({ navigation }: Props) {
  const { session } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  const name = session?.member ? `${session.member.firstName} ${session.member.lastName}` : "Resident";

  const submit = async () => {
    if (!current || !next || !confirm) {
      Alert.alert("Missing fields", "Fill in all three password fields.");
      return;
    }
    if (next.length < 8) {
      Alert.alert("Password too short", "New password must be at least 8 characters.");
      return;
    }
    if (next !== confirm) {
      Alert.alert("Passwords do not match", "Retype the new password and its confirmation.");
      return;
    }
    if (!session) return;

    setBusy(true);
    try {
      await authApi.changePassword(session.accountId, current, next);
      setCurrent("");
      setNext("");
      setConfirm("");
      Alert.alert("Password updated", "Your password has been changed. Use it the next time you sign in.");
    } catch (cause) {
      Alert.alert("Could not update password", getErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScreenHeader title="Security" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.account}>
          <View style={styles.accountIcon}><UserRound size={20} color={colors.white} /></View>
          <View style={styles.accountText}>
            <Txt size={13} weight="bold" color={colors.white}>Signed in as {name}</Txt>
            <Txt size={10} color="#F2D8D4">Account {session?.accountId ?? "—"} · resident session on this device</Txt>
          </View>
        </View>

        <View style={styles.sectionTitle}><KeyRound size={18} color={colors.maroon} /><Txt size={15} weight="bold">Change password</Txt></View>
        <View style={styles.form}>
          <View style={styles.field}>
            <Txt size={10} color={colors.muted}>Current password</Txt>
            <TextInput value={current} onChangeText={setCurrent} placeholder="Enter your current password" placeholderTextColor={colors.muted} secureTextEntry autoCapitalize="none" style={styles.input} />
          </View>
          <View style={styles.field}>
            <Txt size={10} color={colors.muted}>New password</Txt>
            <TextInput value={next} onChangeText={setNext} placeholder="At least 8 characters" placeholderTextColor={colors.muted} secureTextEntry autoCapitalize="none" style={styles.input} />
          </View>
          <View style={styles.field}>
            <Txt size={10} color={colors.muted}>Confirm new password</Txt>
            <TextInput value={confirm} onChangeText={setConfirm} placeholder="Retype the new password" placeholderTextColor={colors.muted} secureTextEntry autoCapitalize="none" style={styles.input} />
          </View>
          <Pressable accessibilityRole="button" disabled={busy} style={({ pressed }) => [styles.submit, busy && styles.submitBusy, pressed && !busy && styles.pressed]} onPress={() => { void submit(); }}>
            <ShieldCheck size={17} color={colors.white} />
            <Txt size={14} weight="bold" color={colors.white}>{busy ? "Updating…" : "Update password"}</Txt>
          </Pressable>
        </View>

        <View style={styles.note}><Info size={16} color={colors.maroon} /><Txt size={11} color={colors.maroonDark} style={styles.noteText}>There is no self-service password reset yet — if you forget it, visit the Barangay Hall with your valid ID to recover your account.</Txt></View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  body: { padding: 17, gap: 12 },
  account: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 12, backgroundColor: colors.maroon },
  accountIcon: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: colors.maroonDark },
  accountText: { flex: 1, gap: 3 },
  sectionTitle: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 2 },
  form: { gap: 11, padding: 14, borderRadius: 12, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  field: { gap: 5 },
  input: { width: "100%", backgroundColor: colors.surface, borderRadius: 10, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, paddingVertical: 12, fontFamily: fonts.regular, fontSize: 13, color: colors.text },
  submit: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 48, borderRadius: 10, backgroundColor: colors.maroon, marginTop: 2 },
  submitBusy: { opacity: 0.7 },
  pressed: { opacity: 0.8 },
  note: { flexDirection: "row", gap: 8, padding: 11, borderRadius: 9, backgroundColor: colors.blush },
  noteText: { flex: 1, lineHeight: 16 },
});
