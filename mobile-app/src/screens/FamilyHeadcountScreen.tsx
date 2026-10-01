import React, { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { CircleAlert, CircleCheck, MapPin, UsersRound } from "lucide-react-native";
import { ErrorBanner } from "../components/ErrorBanner";
import { ResidentBottomBar } from "../components/ResidentBottomBar";
import { ScreenHeader } from "../components/ScreenHeader";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { getErrorMessage, HouseholdMember, membersApi } from "../services/api";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "FamilyHeadcount">;

export default function FamilyHeadcountScreen({ navigation: _navigation }: Props) {
  const { session } = useAuth();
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

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScreenHeader title="Family headcount" onBack={() => _navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.household}>
          <View style={styles.houseIcon}><UsersRound size={23} color={colors.white} /></View>
          <View style={styles.householdText}><Txt size={15} weight="bold">My Household</Txt><Txt size={10} color={colors.muted}>Head: {session?.member ? `${session.member.firstName} ${session.member.lastName}` : "Not linked"}</Txt>{session?.household && <View style={styles.address}><MapPin size={11} color={colors.maroon} /><Txt size={9} color={colors.muted} style={styles.addressText}>{session.household.address}</Txt></View>}</View>
          <Txt size={16} weight="bold" color={colors.maroon}>{loading ? "…" : members.length}</Txt>
        </View>
        <View style={styles.legend}><Txt size={18} weight="bold" style={styles.flex}>Family Members</Txt><View style={styles.legendItem}><CircleCheck size={13} color={colors.green} /><Txt size={9} color={colors.muted}>Registered</Txt></View></View>
        {error && <ErrorBanner message={error} />}
        {loading ? <ActivityIndicator color={colors.maroon} /> : members.map((member, index) => (
          <View key={member.memberId} style={styles.member}>
            <View style={[styles.avatar, index % 2 === 0 && styles.avatarWarm]}><Txt size={14} weight="bold" color={colors.maroon}>{member.firstName.slice(0, 1)}{member.lastName.slice(0, 1)}</Txt></View>
            <View style={styles.memberText}><Txt size={12} weight="bold">{member.firstName} {member.lastName}</Txt><Txt size={10} color={colors.muted}>{member.relationshipToHead ?? "Household member"}{member.age !== null ? ` · ${member.age} yrs` : ""}</Txt></View>
            <View style={styles.present}><CircleCheck size={12} color={colors.green} /><Txt size={9} weight="bold" color={colors.green}>Listed</Txt></View>
          </View>
        ))}
        {!loading && !error && members.length === 0 && <View style={styles.empty}><CircleAlert size={22} color={colors.goldBorder} /><Txt size={12} color={colors.muted}>No members are linked to this household yet.</Txt></View>}
      </ScrollView>
      <ResidentBottomBar active="Home" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  body: { flexGrow: 1, padding: 17, gap: 11 },
  flex: { flex: 1 },
  household: { minHeight: 76, flexDirection: "row", alignItems: "center", gap: 11, padding: 12, borderRadius: 11, backgroundColor: colors.maroon },
  houseIcon: { width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 10, backgroundColor: colors.maroonDark },
  householdText: { flex: 1, gap: 3 },
  address: { flexDirection: "row", alignItems: "center", gap: 4 },
  addressText: { flex: 1 },
  legend: { flexDirection: "row", alignItems: "center", marginTop: 5 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  member: { minHeight: 61, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 11, borderRadius: 11, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  avatar: { width: 37, height: 37, alignItems: "center", justifyContent: "center", borderRadius: 20, backgroundColor: "#E7EEF8" },
  avatarWarm: { backgroundColor: colors.blush },
  memberText: { flex: 1, gap: 3 },
  present: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 7, paddingVertical: 5, borderRadius: 10, backgroundColor: "#E6F3EA" },
  empty: { alignItems: "center", padding: 20, gap: 9 },
});