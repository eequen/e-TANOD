import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { CircleAlert, User, Phone, ShieldCheck, ShieldAlert, BadgeCheck } from "lucide-react-native";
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
import { getErrorMessage, HouseholdMember, MemberSafeStatus, membersApi } from "../services/api";
import { fonts } from "../theme";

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
  blue: "#1d4ed8",
  blueBackground: "#e8effd",
};

function getAvatarSource(member: HouseholdMember): React.ComponentType<SvgProps> | null {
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
  const [safeStatus, setSafeStatus] = useState<Record<number, MemberSafeStatus>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  /** Shown when members loaded but safe status did not (e.g. backend not yet updated). */
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [pendingMemberId, setPendingMemberId] = useState<number | null>(null);

  const householdId = session?.household?.householdId;
  const ownMemberId = session?.member?.memberId;

  const load = useCallback(async () => {
    if (!householdId) {
      setError("Your account is not linked to a household.");
      setLoading(false);
      return;
    }
    // Members first: a safe-status failure must not hide the family list.
    try {
      const rows = await membersApi.forHousehold(householdId);
      setMembers(rows);
      setError(null);
    } catch (cause) {
      setError(getErrorMessage(cause));
      setLoading(false);
      return;
    }

    try {
      const statuses = await membersApi.safeStatus(householdId);
      setSafeStatus(Object.fromEntries(statuses.map((status) => [status.memberId, status])));
      setStatusNotice(null);
    } catch (cause) {
      console.warn("[family] safe status unavailable", cause);
      setSafeStatus({});
      setStatusNotice("Safe status is unavailable right now — showing the family list only.");
    } finally {
      setLoading(false);
    }
  }, [householdId]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const headMember = useMemo(() => members.find((member) => member.isHead) ?? null, [members]);
  const headName = headMember
    ? `${headMember.firstName} ${headMember.lastName}`
    : session?.member
      ? `${session.member.firstName} ${session.member.lastName}`
      : "Not linked";

  const iAmHead = useMemo(
    () => members.some((member) => member.isHead && member.memberId === ownMemberId),
    [members, ownMemberId],
  );

  const handleCall = (phoneNumber: string | null | undefined) => {
    if (!phoneNumber) return;
    const cleanNumber = phoneNumber.replace(/\D/g, "");
    Linking.openURL(`tel:${cleanNumber}`).catch(() => {
      // Silently fail if phone dialer not available
    });
  };

  /** Everyone can mark their own safe/unsafe status (persisted on the server).
   *  The family head may also set a member's status on their behalf. */
  const toggleSafe = async (memberId: number, byHead = false) => {
    const current = safeStatus[memberId];
    const nextSafe = !(current?.isSafe ?? false);
    // Optimistic update; replaced with the server response below.
    setSafeStatus((prev) => ({
      ...prev,
      [memberId]: {
        ...prev[memberId],
        memberId,
        isSafe: nextSafe,
        markedBySelf: !byHead,
        verifiedByHead: byHead,
        verifiedAt: byHead ? new Date().toISOString() : null,
        markedAt: new Date().toISOString(),
      },
    }));
    setPendingMemberId(memberId);
    try {
      const updated = await membersApi.setSafeStatus(memberId, nextSafe);
      setSafeStatus((prev) => ({ ...prev, [memberId]: updated }));
    } catch (cause) {
      setError(getErrorMessage(cause));
      await load();
    } finally {
      setPendingMemberId(null);
    }
  };

  /** Only the family head can verify another member's safe status. */
  const verifyMember = async (memberId: number) => {
    const current = safeStatus[memberId];
    const nextVerified = !(current?.verifiedByHead ?? false);
    setPendingMemberId(memberId);
    try {
      const updated = await membersApi.verifySafeStatus(memberId, nextVerified);
      setSafeStatus((prev) => ({ ...prev, [memberId]: updated }));
      setError(null);
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setPendingMemberId(null);
    }
  };

  const safeCount = useMemo(
    () => members.filter((member) => safeStatus[member.memberId]?.isSafe).length,
    [members, safeStatus],
  );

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
              {!loading && members.length > 0 && (
                <View style={styles.legendItem}>
                  <ShieldCheck size={13} color={ui.green} />
                  <Txt size={10} color={ui.muted} style={styles.bodyText}>
                    {safeCount} safe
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
              <View style={styles.listStack}>
                {statusNotice && <ErrorBanner message={statusNotice} />}
                <View style={styles.memberList}>
                {members.map((member) => {
                  const AvatarIcon = getAvatarSource(member);
                  const initials = `${member.firstName.slice(0, 1)}${member.lastName.slice(0, 1)}`;
                  const status = safeStatus[member.memberId];
                  const isSafe = status?.isSafe === true;
                  const isVerified = status?.verifiedByHead === true;
                  const isCurrentUser = member.memberId === ownMemberId;
                  const busy = pendingMemberId === member.memberId;
                  // Safe-status actions are hidden while the API cannot serve them.
                  const statusAvailable = statusNotice === null;
                  // Head verifies a self-report that has not been verified yet…
                  const canVerify = statusAvailable && iAmHead && !isCurrentUser && (status?.markedBySelf ?? false) && !isVerified;
                  // …otherwise the head may set the member's status on their behalf.
                  const canHeadMark = statusAvailable && iAmHead && !isCurrentUser && !canVerify;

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
                          {member.isHead && (
                            <Txt size={11} weight="bold" color={ui.blue} style={{ marginLeft: 6, fontFamily: fonts.nunitoSemibold }}>
                              (Head)
                            </Txt>
                          )}
                        </Txt>
                        <Txt size={12} color={ui.muted} style={styles.bodyText}>
                          {member.relationshipToHead ?? "Household member"}{member.age !== null ? ` · ${member.age} yrs` : ""}
                        </Txt>
                        {member.contactNumber && (
                          <Txt size={11} color={ui.muted} style={styles.bodyText}>
                            📞 {member.contactNumber}
                          </Txt>
                        )}
                        {statusNotice === null && (
                          <View style={styles.statusRow}>
                          {status ? (
                            <View style={[styles.statusPill, isSafe ? styles.pillSafe : styles.pillUnsafe]}>
                              {isSafe ? <ShieldCheck size={11} color={ui.green} /> : <ShieldAlert size={11} color={ui.red} />}
                              <Txt size={10} weight="semibold" color={isSafe ? ui.green : ui.red} style={styles.nunitoSemibold}>
                                {isSafe ? "Safe" : "Unsafe"}
                              </Txt>
                            </View>
                          ) : (
                            <View style={styles.statusPill}>
                              <Txt size={10} color={ui.muted} style={styles.nunitoSemibold}>Not marked</Txt>
                            </View>
                          )}
                          {isVerified && (
                            <View style={[styles.statusPill, styles.pillVerified]}>
                              <BadgeCheck size={11} color={ui.blue} />
                              <Txt size={10} weight="semibold" color={ui.blue} style={styles.nunitoSemibold}>
                                Verified by head
                              </Txt>
                            </View>
                          )}
                          </View>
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
                        {isCurrentUser && statusNotice === null && (
                          <Pressable
                            onPress={() => toggleSafe(member.memberId)}
                            disabled={busy}
                            style={[styles.actionButton, isSafe && styles.actionButtonActive, busy && { opacity: 0.5 }]}
                            accessibilityLabel={isSafe ? "Mark yourself as unsafe" : "Mark yourself as safe"}
                            accessibilityState={{ selected: isSafe, busy }}
                          >
                            {busy ? (
                              <ActivityIndicator size="small" color={ui.dark} />
                            ) : isSafe ? (
                              <ShieldCheck size={20} color={ui.green} />
                            ) : (
                              <ShieldAlert size={20} color={ui.orange} />
                            )}
                          </Pressable>
                        )}
                        {canVerify && (
                          <Pressable
                            onPress={() => verifyMember(member.memberId)}
                            disabled={busy}
                            style={[styles.actionButton, busy && { opacity: 0.5 }]}
                            accessibilityLabel={`Verify ${member.firstName} is safe`}
                          >
                            {busy ? (
                              <ActivityIndicator size="small" color={ui.dark} />
                            ) : (
                              <BadgeCheck size={20} color={ui.blue} />
                            )}
                          </Pressable>
                        )}
                        {canHeadMark && (
                          <Pressable
                            onPress={() => toggleSafe(member.memberId, true)}
                            disabled={busy}
                            style={[styles.actionButton, isSafe && styles.actionButtonActive, busy && { opacity: 0.5 }]}
                            accessibilityLabel={isSafe ? `Mark ${member.firstName} as unsafe` : `Mark ${member.firstName} as safe`}
                            accessibilityState={{ selected: isSafe, busy }}
                          >
                            {busy ? (
                              <ActivityIndicator size="small" color={ui.dark} />
                            ) : isSafe ? (
                              <ShieldCheck size={20} color={ui.green} />
                            ) : (
                              <ShieldAlert size={20} color={ui.orange} />
                            )}
                          </Pressable>
                        )}
                        {isCurrentUser && !isSafe && (
                          <View style={styles.present}>
                            <User size={12} color={ui.muted} />
                            <Txt size={10} weight="semibold" color={ui.muted} style={styles.nunitoSemibold}>
                              Listed
                            </Txt>
                          </View>
                        )}
                      </View>
                    </View>
                  );
                })}
                </View>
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
  listStack: { gap: 12 },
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
  statusRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 3 },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: "#f1efec",
  },
  pillSafe: { backgroundColor: ui.greenBackground },
  pillUnsafe: { backgroundColor: ui.redBackground },
  pillVerified: { backgroundColor: ui.blueBackground },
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
    backgroundColor: ui.background,
  },
  pressed: { opacity: 0.82 },
  empty: { alignItems: "center", padding: 20, gap: 9 },
});
