import React, { useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronLeft, Info, KeyRound, ShieldCheck, UserRound } from "lucide-react-native";
import { ResidentBottomBar } from "../components/ResidentBottomBar";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { authApi, getErrorMessage } from "../services/api";
import { fonts } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "SecuritySettings">;

const ui = {
  background: "#f5f4f2",
  text: "#262626",
  muted: "#69666a",
  border: "#ddd9d5",
  white: "#ffffff",
  red: "#d9081b",
  dark: "#171719",
};

const HEADER_GRADIENT = {
  colors: ["#171719", "#8a260d", "#fe9000", "#ad4804", "#5c0007"] as const,
  locations: [0, 0.15385, 0.70571, 0.90504, 1] as const,
};

export default function SecuritySettingsScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  const name = session?.member
    ? `${session.member.firstName} ${session.member.lastName}`
    : "Resident";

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
      <LinearGradient
        colors={[...HEADER_GRADIENT.colors]}
        locations={[...HEADER_GRADIENT.locations]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <Pressable
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          >
            <ChevronLeft size={22} color={ui.white} />
          </Pressable>
          <Txt size={20} weight="bold" color={ui.white} accessibilityRole="header">
            Security
          </Txt>
        </View>
      </LinearGradient>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.accountCard}>
          <View style={styles.accountIcon}>
            <UserRound size={20} color={ui.white} />
          </View>
          <View style={styles.accountText}>
            <Txt size={14} weight="semibold" color={ui.text}>
              Signed in as {name}
            </Txt>
            <Txt size={11} color={ui.muted}>
              Account {session?.accountId ?? "—"} · resident session on this device
            </Txt>
          </View>
        </View>

        <View style={styles.sectionTitle}>
          <KeyRound size={20} color={ui.red} />
          <Txt size={16} weight="semibold" color={ui.text}>
            Change password
          </Txt>
        </View>

        <View style={styles.form}>
          <View style={styles.field}>
            <Txt size={12} color={ui.text}>Current password</Txt>
            <TextInput
              value={current}
              onChangeText={setCurrent}
              placeholder="Enter your current password"
              placeholderTextColor={ui.muted}
              secureTextEntry
              autoCapitalize="none"
              style={styles.input}
            />
          </View>
          <View style={styles.field}>
            <Txt size={12} color={ui.text}>New password</Txt>
            <TextInput
              value={next}
              onChangeText={setNext}
              placeholder="At least 8 characters"
              placeholderTextColor={ui.muted}
              secureTextEntry
              autoCapitalize="none"
              style={styles.input}
            />
          </View>
          <View style={styles.field}>
            <Txt size={12} color={ui.text}>Confirm new password</Txt>
            <TextInput
              value={confirm}
              onChangeText={setConfirm}
              placeholder="Retype the new password"
              placeholderTextColor={ui.muted}
              secureTextEntry
              autoCapitalize="none"
              style={styles.input}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            style={({ pressed }) => [
              styles.submit,
              busy && styles.submitBusy,
              pressed && !busy && styles.pressed,
            ]}
            onPress={() => { void submit(); }}
          >
            <ShieldCheck size={18} color={ui.white} />
            <Txt size={14} weight="semibold" color={ui.white}>
              {busy ? "Updating…" : "Update password"}
            </Txt>
          </Pressable>
        </View>

        <View style={styles.noteCard}>
          <Info size={18} color={ui.red} />
          <Txt size={12} color={ui.muted} style={styles.noteText}>
            There is no self-service password reset yet — if you forget it, visit the Barangay Hall with your valid ID to recover your account.
          </Txt>
        </View>
      </ScrollView>

      <View style={{ paddingBottom: Math.max(insets.bottom, 16) - 12 }}>
        <ResidentBottomBar />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: ui.background,
  },
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 172,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    overflow: "hidden",
    zIndex: 1,
  },
  headerContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 24,
    paddingTop: 52,
  },
  backButton: {
    width: 40,
    height: 44,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: {
    flex: 1,
    zIndex: 2,
  },
  scrollContent: {
    paddingTop: 120,
    paddingHorizontal: 24,
    paddingBottom: 40,
    gap: 16,
    flexGrow: 1,
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
  },
  accountCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 16,
    backgroundColor: ui.white,
    borderWidth: 1,
    borderColor: ui.text,
    shadowColor: "#1f140f",
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  accountIcon: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 21,
    backgroundColor: ui.dark,
  },
  accountText: {
    flex: 1,
    gap: 3,
  },
  sectionTitle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 4,
    marginTop: 4,
  },
  form: {
    gap: 12,
    padding: 16,
    borderRadius: 16,
    backgroundColor: ui.white,
    borderWidth: 1,
    borderColor: ui.border,
    shadowColor: "#1f140f",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 16,
    elevation: 2,
  },
  field: {
    gap: 5,
  },
  input: {
    width: "100%",
    height: 48,
    backgroundColor: ui.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: ui.muted,
    paddingHorizontal: 12,
    fontFamily: fonts.regular,
    fontSize: 13,
    color: ui.text,
  },
  submit: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 52,
    borderRadius: 12,
    backgroundColor: ui.dark,
    marginTop: 2,
  },
  submitBusy: {
    opacity: 0.7,
  },
  pressed: {
    opacity: 0.8,
  },
  noteCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 16,
    borderRadius: 16,
    backgroundColor: ui.white,
    borderWidth: 1,
    borderColor: ui.border,
    shadowColor: "#1f140f",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 16,
    elevation: 2,
  },
  noteText: {
    flex: 1,
    lineHeight: 18,
  },
});
