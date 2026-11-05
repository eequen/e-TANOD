import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Hash, MapPin, Phone, Shield, UserRound } from "lucide-react-native";
import { ScreenHeader } from "../components/ScreenHeader";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "PersonalInfo">;

export default function PersonalInfoScreen({ navigation }: Props) {
  const { session } = useAuth();
  const member = session?.member;
  const household = session?.household;
  const name = member ? `${member.firstName} ${member.lastName}` : "Resident";

  const details = [
    { icon: Hash, label: "Member ID", value: member ? String(member.memberId) : "Not linked" },
    { icon: Phone, label: "Contact number", value: member?.contactNumber ?? "Not on file" },
    { icon: UserRound, label: "Account ID", value: session ? String(session.accountId) : "Unavailable" },
    { icon: MapPin, label: "Household address", value: household?.address ?? "Not linked" },
    { icon: Shield, label: "Account status", value: session?.isVerified ? "Verified resident account" : "Verification pending" },
  ];

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScreenHeader title="Personal information" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.identity}>
          <View style={styles.avatar}><UserRound size={26} color={colors.white} /></View>
          <View style={styles.identityText}>
            <Txt size={16} weight="bold" color={colors.white}>{name}</Txt>
            <Txt size={11} color="#F2D8D4">{member ? `Barangay census member ${member.memberId}` : "Not linked to the census"}</Txt>
          </View>
        </View>
        <View style={styles.card}>
          {details.map(({ icon: Icon, label, value }, index) => (
            <View key={label} style={[styles.row, index > 0 && styles.rowBorder]}>
              <View style={styles.rowIcon}><Icon size={17} color={colors.maroon} /></View>
              <View style={styles.rowText}>
                <Txt size={10} color={colors.muted}>{label}</Txt>
                <Txt size={13} weight="semibold" numberOfLines={2}>{value}</Txt>
              </View>
            </View>
          ))}
        </View>
        <View style={styles.note}><Shield size={15} color={colors.maroon} /><Txt size={11} color={colors.maroonDark} style={styles.noteText}>These details come from the barangay census record matched when you registered. Visit the Barangay Hall to correct or update them.</Txt></View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  body: { padding: 17, gap: 13 },
  identity: { flexDirection: "row", alignItems: "center", gap: 13, padding: 15, borderRadius: 12, backgroundColor: colors.maroon },
  avatar: { width: 54, height: 54, borderRadius: 28, alignItems: "center", justifyContent: "center", backgroundColor: colors.maroonDark },
  identityText: { flex: 1, gap: 3 },
  card: { borderRadius: 12, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 11, padding: 12 },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  rowIcon: { width: 34, height: 34, alignItems: "center", justifyContent: "center", borderRadius: 17, backgroundColor: colors.blush },
  rowText: { flex: 1, gap: 3 },
  note: { flexDirection: "row", gap: 8, padding: 11, borderRadius: 9, backgroundColor: colors.blush },
  noteText: { flex: 1, lineHeight: 16 },
});
