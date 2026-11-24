import React, { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { CircleAlert, CircleCheck, User } from "lucide-react-native";
import { SvgUri } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ErrorBanner } from "../components/ErrorBanner";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { getErrorMessage, HouseholdMember, membersApi } from "../services/api";
import { fonts } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "FamilyHeadcount">;

const avatarIcons = {
  boy: require("../assets/icons/icon-boy.svg"),
  girl: require("../assets/icons/icon-girl.svg"),
  grandpa: require("../assets/icons/icon-grandpa.svg"),
  grandmother: require("../assets/icons/icon-grandmother.svg"),
};

const ui = {
  background: "#f5f4f2",
  text: "#262626",
  muted: "#69666a",
  border: "#ddd9d5",
  white: "#ffffff",
  dark: "#171719",
  green: "#2d6a3a",
  greenBackground: "#e6f3ea",
};

function getAvatarSource(member: HouseholdMember): number | null {
  const relationship = member.relationshipToHead?.trim().toLowerCase();
  if (relationship === "son") return avatarIcons.boy;
  if (relationship === "daughter") return avatarIcons.girl;
  if (relationship === "grandfather") return avatarIcons.grandpa;
  if (relationship === "grandmother") return avatarIcons.grandmother;
  return null;
}

export default function FamilyHeadcountScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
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

  const headName = session?.member
    ? `${session.member.firstName} ${session.member.lastName}`
    : "Not linked";

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={[
          styles.body,
          { paddingBottom: 24 + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerShadow}>
          <View style={[styles.header, { minHeight: 160 + insets.top, paddingTop: insets.top }]}>
            <LinearGradient
              colors={["#171719", "#8a260d", "#fe9000", "#ad4804", "#5c0007"]}
              locations={[0, 0.15385, 0.70571, 0.90504, 1]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={StyleSheet.absoluteFill}
            />
            <Pressable
              onPress={() => navigation.goBack()}
              accessibilityRole="button"
              accessibilityLabel="Go back"
              style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
            >
              <Txt size={28} color={ui.white} style={styles.backArrow}>←</Txt>
            </Pressable>
            <Txt
              size={24}
              weight="bold"
              color={ui.white}
              accessibilityRole="header"
              style={styles.headerTitle}
            >
              Family Headcount
            </Txt>
          </View>
        </View>

        <View style={styles.householdOuter}>
          <View style={styles.householdCard}>
            <View style={styles.householdIcon}>
              <User size={30} color={ui.white} />
            </View>
            <View style={styles.householdText}>
              <Txt size={22} weight="bold" color={ui.text} style={styles.workSansText}>
                My Household
              </Txt>
              <Txt size={14} color={ui.text} style={styles.bodyText}>
                Head: {headName}
              </Txt>
              {session?.household && (
                <Txt size={12} color={ui.muted} style={styles.bodyText}>
                  {session.household.address}
                </Txt>
              )}
            </View>
          </View>
        </View>

        <View style={styles.familySection}>
          <View style={styles.familyHeading}>
            <Txt size={22} weight="bold" color={ui.text} style={[styles.familyTitle, styles.workSansText]}>
              Family members
            </Txt>
            <View style={styles.familyMeta}>
              <Txt size={11} weight="semibold" color={ui.muted} style={styles.nunitoSemibold}>
                {loading ? "…" : members.length}
              </Txt>
              <View style={styles.legendItem}>
                <CircleCheck size={13} color={ui.green} />
                <Txt size={10} color={ui.muted} style={styles.bodyText}>
                  Registered
                </Txt>
              </View>
            </View>
          </View>

          <View style={styles.membersCard}>
            {error ? (
              <ErrorBanner message={error} />
            ) : loading ? (
              <ActivityIndicator color={ui.dark} />
            ) : members.length === 0 ? (
              <View style={styles.empty}>
                <CircleAlert size={22} color="#d9a929" />
                <Txt size={12} color={ui.muted} style={styles.bodyText}>
                  No members are linked to this household yet.
                </Txt>
              </View>
            ) : (
              <View style={styles.memberList}>
                {members.map((member) => {
                  const avatarSource = getAvatarSource(member);
                  const initials = `${member.firstName.slice(0, 1)}${member.lastName.slice(0, 1)}`;

                  return (
                    <View key={member.memberId} style={styles.member}>
                      <View style={styles.avatar}>
                        {avatarSource ? (
                          <SvgUri
                            uri={Image.resolveAssetSource(avatarSource).uri}
                            width={48}
                            height={48}
                          />
                        ) : (
                          <Txt size={16} weight="bold" color={ui.text} style={styles.workSansText}>
                            {initials}
                          </Txt>
                        )}
                      </View>
                      <View style={styles.memberText}>
                        <Txt size={15} weight="semibold" color={ui.text} style={styles.nunitoSemibold}>
                          {member.firstName} {member.lastName}
                        </Txt>
                        <Txt size={12} color={ui.muted} style={styles.bodyText}>
                          {member.relationshipToHead ?? "Household member"}{member.age !== null ? ` · ${member.age} yrs` : ""}
                        </Txt>
                      </View>
                      <View style={styles.present}>
                        <User size={12} color={ui.green} />
                        <Txt size={10} weight="semibold" color={ui.green} style={styles.nunitoSemibold}>
                          Listed
                        </Txt>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ui.background },
  body: { flexGrow: 1, alignItems: "center" },
  headerShadow: {
    width: "100%",
    backgroundColor: ui.dark,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    shadowColor: "#000000",
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    overflow: "hidden",
  },
  backButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.2)",
  },
  backArrow: { lineHeight: 32, marginTop: -3 },
  headerTitle: { flex: 1, fontFamily: fonts.workSansBold, lineHeight: 32 },
  householdOuter: {
    width: "100%",
    maxWidth: 560,
    paddingHorizontal: 20,
    marginTop: -34,
  },
  householdCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: ui.text,
    backgroundColor: ui.white,
    shadowColor: "#1f140f",
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  householdIcon: {
    width: 64,
    height: 64,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 32,
    backgroundColor: ui.dark,
  },
  householdText: { flex: 1, gap: 4 },
  workSansText: { fontFamily: fonts.workSansBold },
  bodyText: { fontFamily: fonts.nunitoRegular, lineHeight: 18 },
  nunitoSemibold: { fontFamily: fonts.nunitoSemibold },
  familySection: {
    width: "100%",
    maxWidth: 560,
    paddingHorizontal: 20,
    marginTop: 24,
  },
  familyHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 12,
  },
  familyTitle: { flex: 1, lineHeight: 28 },
  familyMeta: { flexDirection: "row", alignItems: "center", gap: 9 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  membersCard: {
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: ui.border,
    backgroundColor: ui.white,
    shadowColor: "#1f140f",
    shadowOpacity: 0.07,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  memberList: { gap: 14 },
  member: { minHeight: 60, flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: {
    width: 56,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 28,
    backgroundColor: "#e7eef8",
    overflow: "hidden",
  },
  memberText: { flex: 1, gap: 3 },
  present: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: ui.greenBackground,
  },
  pressed: { opacity: 0.82 },
  empty: { alignItems: "center", padding: 20, gap: 9 },
});
