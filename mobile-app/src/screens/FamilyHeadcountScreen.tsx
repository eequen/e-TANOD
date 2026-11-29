import React, { useEffect, useState } from "react";
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { CircleAlert, CircleCheck, User, Phone, ShieldCheck, ShieldAlert } from "lucide-react-native";
import type { SvgProps } from "react-native-svg";
import BoyIcon from "../assets/icons/icon-boy.svg";
import GirlIcon from "../assets/icons/icon-girl.svg";
import GrandpaIcon from "../assets/icons/icon-grandpa.svg";
import GrandmotherIcon from "../assets/icons/icon-grandmother.svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CollapsingHeader, serviceHeaderDesign, ServiceHeaderContent } from "../components/CollapsingHeader";
import { ErrorBanner } from "../components/ErrorBanner";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { getErrorMessage, HouseholdMember, membersApi } from "../services/api";
import { fonts } from "../theme";
import AsyncStorage from "@react-native-async-storage/async-storage";

type Props = NativeStackScreenProps<RootStackParamList, "FamilyHeadcount">;

const avatarIcons = {
  boy: BoyIcon,
  girl: GirlIcon,
  grandpa: GrandpaIcon,
  grandmother: GrandmotherIcon,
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
  orange: "#ff8c00",
  orangeBackground: "#fff4e6",
  red: "#d9081b",
  redBackground: "#fdeaea",
};

function getAvatarSource(member: HouseholdMember): React.ComponentType<SvgProps> | null {
  const relationship = member.relationshipToHead?.trim().toLowerCase();
  if (relationship === "son") return avatarIcons.boy;
  if (relationship === "daughter") return avatarIcons.girl;
  if (relationship === "grandfather") return avatarIcons.grandpa;
  if (relationship === "grandmother") return avatarIcons.grandmother;
  return null;
}

function getStorageKey(householdId: number): string {
  return `family_safe_status_${householdId}`;
}

function loadSafeStatus(householdId: number): Promise<Record<number, boolean>> {
  return AsyncStorage.getItem(getStorageKey(householdId))
    .then((json) => (json ? JSON.parse(json) : {}))
    .catch(() => ({}));
}

function saveSafeStatus(householdId: number, status: Record<number, boolean>): Promise<void> {
  return AsyncStorage.setItem(getStorageKey(householdId), JSON.stringify(status));
}

export default function FamilyHeadcountScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const [members, setMembers] = useState<HouseholdMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [safeStatus, setSafeStatus] = useState<Record<number, boolean>>({});

  useEffect(() => {
    let active = true;
    const householdId = session?.household?.householdId;
    if (!householdId) {
      setError("Your account is not linked to a household.");
      setLoading(false);
      return;
    }
    membersApi.forHousehold(householdId)
      .then((rows) => {
        if (active) setMembers(rows);
      })
      .catch((cause) => { if (active) setError(getErrorMessage(cause)); })
      .finally(() => { if (active) setLoading(false); });

    loadSafeStatus(householdId).then((status) => {
      if (active) setSafeStatus(status);
    });

    return () => { active = false; };
  }, [session?.household?.householdId]);

  const headName = session?.member
    ? `${session.member.firstName} ${session.member.lastName}`
    : "Not linked";

  const isHead = session?.member?.memberId !== undefined;

  const handleCall = (phoneNumber: string | null | undefined) => {
    if (!phoneNumber) return;
    const cleanNumber = phoneNumber.replace(/\D/g, "");
    const url = `tel:${cleanNumber}`;
    Linking.openURL(url).catch(() => {
      // Silently fail if phone dialer not available
    });
  };

  const toggleSafe = async (memberId: number) => {
    const householdId = session?.household?.householdId;
    if (!householdId) return;
    const newStatus = { ...safeStatus, [memberId]: !safeStatus[memberId] };
    setSafeStatus(newStatus);
    await saveSafeStatus(householdId, newStatus);
  };

  return (
    <View style={styles.screen}>
      <CollapsingHeader
        title="Family Headcount"
        onBack={() => navigation.goBack()}
        design={serviceHeaderDesign(160, 20)}
        centerHeaderContent
        contentGap={0}
        renderHeaderContent={(progress) => (
          <ServiceHeaderContent
            progress={progress}
            title="Family Headcount"
            onBack={() => navigation.goBack()}
          />
        )}
        contentStyle={[styles.body, { paddingBottom: 24 + insets.bottom }]}
      >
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
              {isHead && (
                <View style={styles.legendItem}>
                  <ShieldCheck size={13} color={ui.green} />
                  <Txt size={10} color={ui.green} style={styles.bodyText}>
                    Safe
                  </Txt>
                </View>
              )}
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
                  const AvatarIcon = getAvatarSource(member);
                  const initials = `${member.firstName.slice(0, 1)}${member.lastName.slice(0, 1)}`;
                  const isSafe = safeStatus[member.memberId] === true;
                  const isCurrentUser = member.memberId === session?.member?.memberId;

                  return (
                    <View key={member.memberId} style={styles.member}>
                      <View style={styles.avatar}>
                        {AvatarIcon ? (
                          <AvatarIcon width={48} height={48} />
                        ) : (
                          <Txt size={16} weight="bold" color={ui.text} style={styles.workSansText}>
                            {initials}
                          </Txt>
                        )}
                      </View>
                      <View style={styles.memberText}>
                        <Txt size={15} weight="semibold" color={ui.text} style={styles.nunitoSemibold}>
                          {member.firstName} {member.lastName}
                          {isCurrentUser && <Txt size={11} weight="bold" color={ui.orange} style={{ marginLeft: 6, fontFamily: fonts.nunitoSemibold }}> (You)</Txt>}
                        </Txt>
                        <Txt size={12} color={ui.muted} style={styles.bodyText}>
                          {member.relationshipToHead ?? "Household member"}{member.age !== null ? ` · ${member.age} yrs` : ""}
                        </Txt>
                        {member.contactNumber && (
                          <Txt size={11} color={ui.muted} style={styles.bodyText}>
                            📞 {member.contactNumber}
                          </Txt>
                        )}
                      </View>
                      <View style={styles.actions}>
                        {member.contactNumber && (
                          <Pressable
                            onPress={() => handleCall(member.contactNumber)}
                            style={styles.actionButton}
                            accessibilityLabel={`Call ${member.firstName} ${member.lastName}`}
                          >
                            <Phone size={20} color={ui.dark} />
                          </Pressable>
                        )}
                        {isHead && !isCurrentUser && (
                          <Pressable
                            onPress={() => toggleSafe(member.memberId)}
                            style={[styles.actionButton, isSafe && styles.actionButtonActive]}
                            accessibilityLabel={isSafe ? `Mark ${member.firstName} as unsafe` : `Mark ${member.firstName} as safe`}
                            accessibilityState={{ selected: isSafe }}
                          >
                            {isSafe ? (
                              <ShieldCheck size={20} color={ui.green} />
                            ) : (
                              <ShieldAlert size={20} color={ui.orange} />
                            )}
                          </Pressable>
                        )}
                        {isCurrentUser && (
                          <View style={styles.present}>
                            <User size={12} color={ui.green} />
                            <Txt size={10} weight="semibold" color={ui.green} style={styles.nunitoSemibold}>
                              Listed
                            </Txt>
                          </View>
                        )}
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </View>
      </CollapsingHeader>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ui.background },
  body: { flexGrow: 1, alignItems: "center" },
  householdOuter: {
    width: "100%",
    maxWidth: 560,
    paddingHorizontal: 20,
    marginTop: 0,
  },
  householdCard: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 20,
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
  actions: { flexDirection: "row", alignItems: "center", gap: 8 },
  actionButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    backgroundColor: ui.white,
    borderWidth: 1,
    borderColor: ui.border,
  },
  actionButtonActive: {
    backgroundColor: ui.greenBackground,
    borderColor: ui.green,
  },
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