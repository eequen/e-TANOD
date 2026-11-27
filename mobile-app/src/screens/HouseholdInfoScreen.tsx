import React, { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CircleAlert, Navigation, UsersRound } from "lucide-react-native";
import { SvgUri } from "react-native-svg";
import { CollapsingHeader } from "../components/CollapsingHeader";
import { ErrorBanner } from "../components/ErrorBanner";
import { ResidentBottomBar } from "../components/ResidentBottomBar";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { getErrorMessage, HouseholdMember, membersApi } from "../services/api";
import { fonts } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "HouseholdInfo">;

const HOUSEHOLD_INFO_ICONS = {
  householdId: Image.resolveAssetSource(
    require("../assets/icons/householdinfo/icon-householdid.svg"),
  ).uri,
  address: Image.resolveAssetSource(
    require("../assets/icons/householdinfo/icon-address.svg"),
  ).uri,
  purok: Image.resolveAssetSource(
    require("../assets/icons/householdinfo/icon-purok.svg"),
  ).uri,
  mapLocation: Image.resolveAssetSource(
    require("../assets/icons/householdinfo/icon-maplocation.svg"),
  ).uri,
};

const ui = {
  background: "#f5f4f2",
  text: "#262626",
  muted: "#69666a",
  border: "#ddd9d5",
  white: "#ffffff",
  orange: "#ff8c00",
  red: "#d9081b",
  dark: "#171719",
  chipBackground: "#fff1df",
};

export default function HouseholdInfoScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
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
        { iconUri: HOUSEHOLD_INFO_ICONS.householdId, label: "Household ID", value: String(household.householdId) },
        { iconUri: HOUSEHOLD_INFO_ICONS.address, label: "Address", value: household.address },
        { iconUri: HOUSEHOLD_INFO_ICONS.purok, label: "Purok / zone", value: household.zone ?? "No purok assigned" },
        { iconUri: HOUSEHOLD_INFO_ICONS.mapLocation, label: "Map location", value: `${household.latitude.toFixed(5)}, ${household.longitude.toFixed(5)}` },
      ]
    : [];

  return (
    <CollapsingHeader
      eyebrow="YOUR HOUSEHOLD"
      title="Household Information"
      subtitle="Your household and family members"
      onBack={() => navigation.navigate("ProfileSettings")}
      centerHeaderContent
      contentStyle={{
        flexGrow: 1,
        width: "100%",
        maxWidth: 520,
        alignSelf: "center",
        paddingHorizontal: 24,
        paddingBottom: 24 + insets.bottom,
      }}
      footer={
        <View style={{ paddingBottom: Math.max(insets.bottom - 20, 0) }}>
          <ResidentBottomBar />
        </View>
      }
    >
      {!household && <ErrorBanner message="Your account is not linked to a household. Visit the Barangay Hall to get linked." />}
      {household && (
        <View style={styles.card}>
          {details.map(({ iconUri, label, value }) => (
            <View key={label} style={styles.row}>
              <View style={styles.rowIcon} accessible accessibilityLabel={`${label} icon`}>
                <SvgUri uri={iconUri} width={26} height={27} />
              </View>
              <View style={styles.rowText}>
                <Txt size={12} color={ui.muted} style={styles.bodyText}>{label}</Txt>
                <Txt size={14} color={ui.text} numberOfLines={2} style={styles.bodyText}>{value}</Txt>
              </View>
            </View>
          ))}
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [styles.mapButton, pressed && styles.pressed]}
            onPress={() => navigation.navigate("ResidentMap")}
          >
            <Navigation size={20} color={ui.white} />
            <Txt size={14} color={ui.white} style={styles.bodyText}>Show my household on the map</Txt>
          </Pressable>
        </View>
      )}
      <View style={styles.legend}>
        <UsersRound size={22} color={ui.red} />
        <Txt size={20} weight="bold" color={ui.text}>Household members</Txt>
        <View style={styles.memberCount}>
          <Txt size={12} weight="semibold" color={ui.text} style={styles.nunitoSemibold}>{loading ? "…" : members.length}</Txt>
        </View>
      </View>
      {error && <ErrorBanner message={error} />}
      {loading && <ActivityIndicator color={ui.dark} />}
      {!loading && members.map((member) => (
        <View key={member.memberId} style={styles.member}>
          <View style={styles.avatar}>
            <Txt size={16} weight="semibold" color={ui.white} style={styles.nunitoSemibold}>{member.firstName.slice(0, 1)}{member.lastName.slice(0, 1)}</Txt>
          </View>
          <View style={styles.memberText}>
            <Txt size={14} color={ui.text} style={styles.bodyText}>{member.firstName} {member.lastName}</Txt>
            <Txt size={12} color={ui.muted} style={styles.bodyText}>{member.relationshipToHead ?? "Household member"}{member.age !== null ? ` · ${member.age} yrs` : ""}</Txt>
            {(member.memberId === session?.member?.memberId || member.isSeniorCitizen || member.isPwd) && (
              <View style={styles.chips}>
                {member.memberId === session?.member?.memberId && <View style={[styles.chip, styles.chipYou]}><Txt size={11} weight="semibold" color={ui.text} style={styles.nunitoSemibold}>You</Txt></View>}
                {member.isSeniorCitizen && <View style={[styles.chip, styles.chipSenior]}><Txt size={11} weight="semibold" color={ui.text} style={styles.nunitoSemibold}>Senior</Txt></View>}
                {member.isPwd && <View style={[styles.chip, styles.chipPwd]}><Txt size={11} weight="semibold" color={ui.text} style={styles.nunitoSemibold}>PWD</Txt></View>}
              </View>
            )}
          </View>
        </View>
      ))}
      {!loading && !error && members.length === 0 && (
        <View style={styles.empty}><CircleAlert size={22} color={ui.orange} /><Txt size={14} color={ui.muted} style={styles.bodyText}>No members are linked to this household yet.</Txt></View>
      )}
    </CollapsingHeader>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 20,
    gap: 16,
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
  row: { flexDirection: "row", alignItems: "center", gap: 14 },
  rowIcon: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
  },
  rowText: { flex: 1, gap: 3 },
  mapButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    width: "100%",
    height: 52,
    borderRadius: 12,
    backgroundColor: ui.dark,
  },
  pressed: { opacity: 0.8 },
  legend: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  memberCount: {
    minWidth: 26,
    height: 26,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 9,
    borderRadius: 15,
    backgroundColor: ui.orange,
  },
  member: {
    minHeight: 88,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 16,
    backgroundColor: ui.white,
    borderWidth: 1,
    borderColor: ui.border,
  },
  avatar: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 24,
    backgroundColor: ui.dark,
  },
  memberText: { flex: 1, gap: 4 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 2 },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, borderWidth: 1 },
  chipYou: { backgroundColor: ui.orange, borderColor: ui.orange },
  chipSenior: { backgroundColor: ui.chipBackground, borderColor: ui.orange },
  chipPwd: { backgroundColor: ui.background, borderColor: ui.border },
  empty: { alignItems: "center", padding: 20, gap: 9 },
  bodyText: { fontFamily: fonts.nunitoRegular, lineHeight: 20 },
  nunitoSemibold: { fontFamily: fonts.nunitoSemibold },
});
