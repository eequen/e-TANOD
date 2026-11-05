import React from "react";
import { Alert, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Bell, ChevronRight, CircleHelp, LockKeyhole, LogOut, MapPin, Shield, UserRound, UsersRound } from "lucide-react-native";
import { ResidentBottomBar } from "../components/ResidentBottomBar";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "ProfileSettings">;

export default function ProfileSettingsScreen({ navigation }: Props) {
  const { session, logout } = useAuth();
  const name = session?.member ? `${session.member.firstName} ${session.member.lastName}` : "Resident";
  const settings = [
    { title: "Personal information", subtitle: "View your profile details", icon: UserRound, route: "PersonalInfo" as const },
    { title: "Household information", subtitle: "View household and members", icon: UsersRound, route: "HouseholdInfo" as const },
    { title: "Notifications", subtitle: "Manage alert preferences", icon: Bell, route: "NotificationSettings" as const },
    { title: "Security", subtitle: "Password and sign-in settings", icon: LockKeyhole, route: "SecuritySettings" as const },
    { title: "Help & support", subtitle: "Get help from your barangay", icon: CircleHelp, route: "HelpSupport" as const },
  ];

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <View style={styles.heading}><Txt size={24} weight="bold" color={colors.white}>Profile</Txt><Txt size={12} color={colors.white}>Account and household settings</Txt></View>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.identity}>
          <View style={styles.avatar}><UserRound size={26} color={colors.white} /></View>
          <View style={styles.identityText}><Txt size={15} weight="bold">{name}</Txt><Txt size={11} color={colors.muted}>Member ID {session?.member?.memberId ?? "Not linked"}</Txt>
            {session?.household && <View style={styles.address}><MapPin size={12} color={colors.maroon} /><Txt size={10} color={colors.muted} numberOfLines={2}>{session.household.address}</Txt></View>}
          </View>
        </View>
        <View style={styles.list}>
          {settings.map(({ title, subtitle, icon: Icon, route }) => (
            <Pressable key={title} style={styles.row} onPress={() => navigation.navigate(route)} accessibilityRole="button">
              <View style={styles.rowIcon}><Icon size={19} color={colors.maroon} /></View>
              <View style={styles.rowText}><Txt size={13} weight="bold">{title}</Txt><Txt size={10} color={colors.muted}>{subtitle}</Txt></View>
              <ChevronRight size={17} color={colors.muted} />
            </Pressable>
          ))}
        </View>
        <Pressable style={styles.logout} onPress={() => Alert.alert("Log out?", "You can sign in again anytime.", [
          { text: "Cancel", style: "cancel" },
          { text: "Log out", style: "destructive", onPress: () => { void logout(); } },
        ])} accessibilityRole="button">
          <LogOut size={18} color={colors.maroon} /><View style={styles.rowText}><Txt size={13} weight="bold" color={colors.maroon}>Log out</Txt><Txt size={10} color={colors.muted}>Sign out from your account</Txt></View>
        </Pressable>
        <View style={styles.verified}><Shield size={15} color={colors.green} /><Txt size={10} weight="semibold" color={colors.green}>Census profile linked</Txt></View>
      </ScrollView>
      <ResidentBottomBar active="ProfileSettings" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  heading: { paddingHorizontal: 20, paddingTop: 56, paddingBottom: 20, backgroundColor: colors.maroon, gap: 4 },
  body: { padding: 17, gap: 15 },
  identity: { flexDirection: "row", alignItems: "center", gap: 13, padding: 15, borderRadius: 12, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  avatar: { width: 54, height: 54, borderRadius: 28, alignItems: "center", justifyContent: "center", backgroundColor: colors.maroon },
  identityText: { flex: 1, gap: 3 },
  address: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  list: { gap: 8 },
  row: { minHeight: 65, flexDirection: "row", alignItems: "center", gap: 11, paddingHorizontal: 11, paddingVertical: 9, borderRadius: 10, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  rowIcon: { width: 36, height: 36, alignItems: "center", justifyContent: "center", borderRadius: 20, backgroundColor: colors.blush },
  rowText: { flex: 1, gap: 3 },
  logout: { flexDirection: "row", alignItems: "center", gap: 11, padding: 14, borderRadius: 10, backgroundColor: colors.blush, borderWidth: 1, borderColor: colors.red },
  verified: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6 },
});