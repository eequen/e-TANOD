import React, { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { CircleAlert, Hash, MapPin, Navigation, UsersRound } from "lucide-react-native";
import { ErrorBanner } from "../components/ErrorBanner";
import { ScreenHeader } from "../components/ScreenHeader";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { getErrorMessage, HouseholdMember, membersApi } from "../services/api";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "HouseholdInfo">;

export default function HouseholdInfoScreen({ navigation }: Props) {
  const { session } = useAuth();
  const household = session?.household;
  const [members, setMembers] = useState<HouseholdMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const householdId = session?.household?.householdId;
    if (!householdId) {
      setError("Your account is not linked to a household.");
      setLoading(false);
      return;
    }
    membersApi.forHousehold(householdId)
      .then((rows) => { if (active) setMembers(rows); })
      .catch((cause) => { if (active) setError(getErrorMessage(cause)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [session?.household?.householdId]);

  const details = household
    ? [
        { icon: Hash, label: "Household ID", value: String(household.householdId) },
        { icon: MapPin, label: "Address", value: household.address },
        { icon: MapPin, label: "Purok / zone", value: household.zone ?? "No purok assigned" },
        { icon: Navigation, label: "Map location", value: `${household.latitude.toFixed(5)}, ${household.longitude.toFixed(5)}` },
      ]
    : [];

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScreenHeader title="Household information" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.body}>
        {!household && <ErrorBanner message="Your account is not linked to a household. Visit the Barangay Hall to get linked." />}
        {household && (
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
            <Pressable accessibilityRole="button" style={({ pressed }) => [styles.mapButton, pressed && styles.pressed]} onPress={() => navigation.navigate("ResidentMap")}>
              <Navigation size={15} color={colors.maroon} />
              <Txt size={12} weight="bold" color={colors.maroon}>Show my household on the map</Txt>
            </Pressable>
          </View>
        )}
        <View style={styles.legend}>
          <UsersRound size={18} color={colors.maroon} />
          <Txt size={15} weight="bold">Household members</Txt>
          <Txt size={11} color={colors.muted}>{loading ? "…" : `(${members.length})`}</Txt>
        </View>
        {error && <ErrorBanner message={error} />}
        {loading && <ActivityIndicator color={colors.maroon} />}
        {!loading && members.map((member, index) => (
          <View key={member.memberId} style={styles.member}>
            <View style={[styles.avatar, index % 2 === 0 && styles.avatarWarm]}>
              <Txt size={13} weight="bold" color={colors.maroon}>{member.firstName.slice(0, 1)}{member.lastName.slice(0, 1)}</Txt>
            </View>
            <View style={styles.memberText}>
              <Txt size={12} weight="bold">{member.firstName} {member.lastName}</Txt>
              <Txt size={10} color={colors.muted}>{member.relationshipToHead ?? "Household member"}{member.age !== null ? ` · ${member.age} yrs` : ""}</Txt>
              {(member.memberId === session?.member?.memberId || member.isSeniorCitizen || member.isPwd) && (
                <View style={styles.chips}>
                  {member.memberId === session?.member?.memberId && <View style={[styles.chip, styles.chipYou]}><Txt size={9} weight="bold" color={colors.maroon}>You</Txt></View>}
                  {member.isSeniorCitizen && <View style={[styles.chip, styles.chipSenior]}><Txt size={9} weight="bold" color={colors.maroonDark}>Senior</Txt></View>}
                  {member.isPwd && <View style={[styles.chip, styles.chipPwd]}><Txt size={9} weight="bold" color={colors.maroon}>PWD</Txt></View>}
                </View>
              )}
            </View>
          </View>
        ))}
        {!loading && !error && members.length === 0 && (
          <View style={styles.empty}><CircleAlert size={22} color={colors.goldBorder} /><Txt size={12} color={colors.muted}>No members are linked to this household yet.</Txt></View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  body: { flexGrow: 1, padding: 17, gap: 11 },
  card: { borderRadius: 12, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 11, padding: 12 },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  rowIcon: { width: 34, height: 34, alignItems: "center", justifyContent: "center", borderRadius: 17, backgroundColor: colors.blush },
  rowText: { flex: 1, gap: 3 },
  mapButton: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.blush },
  pressed: { opacity: 0.7 },
  legend: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  member: { minHeight: 61, flexDirection: "row", alignItems: "center", gap: 10, padding: 11, borderRadius: 11, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  avatar: { width: 37, height: 37, alignItems: "center", justifyContent: "center", borderRadius: 20, backgroundColor: colors.surface },
  avatarWarm: { backgroundColor: colors.blush },
  memberText: { flex: 1, gap: 3 },
  chips: { flexDirection: "row", gap: 5, marginTop: 2 },
  chip: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8, borderWidth: 1, borderColor: colors.border },
  chipYou: { backgroundColor: colors.blush, borderColor: colors.blush },
  chipSenior: { backgroundColor: colors.gold, borderColor: colors.goldBorder },
  chipPwd: { backgroundColor: colors.white },
  empty: { alignItems: "center", padding: 20, gap: 9 },
});
