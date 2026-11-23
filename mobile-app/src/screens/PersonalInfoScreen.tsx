import { StyleSheet, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
} from "react-native-reanimated";
import { UserRound } from "lucide-react-native";
import { CollapsingHeader, useCollapsingProgress } from "../components/CollapsingHeader";
import { ResidentBottomBar } from "../components/ResidentBottomBar";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "PersonalInfo">;

// Design palette (from the web Personal Information design)
const design = {
  charcoal: "#171719",
  ink: "#262626",
  muted: "#69666a",
  canvas: "#f5f4f2",
  hairline: "#ddd9d5",
  pillBg: "#fff0e0",
};

export default function PersonalInfoScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const member = session?.member;
  const household = session?.household;
  const name = member ? `${member.firstName} ${member.lastName}` : "Resident";

  const details = [
    { key: "member-id", label: "Member ID", value: member ? String(member.memberId) : "Not linked" },
    { key: "contact", label: "Contact number", value: member?.contactNumber ?? "Not on file" },
    { key: "account", label: "Account ID", value: session ? String(session.accountId) : "Unavailable" },
    { key: "address", label: "Household address", value: household?.address ?? "Not linked" },
  ];

  return (
    <CollapsingHeader
      eyebrow="YOUR ACCOUNT"
      title="Personal information"
      subtitle="Your resident details"
      onBack={() => navigation.goBack()}
      onSettings={() => navigation.navigate("ProfileSettings")}
      pinnedChild={
        <View style={styles.pinnedRow}>
          <View style={styles.pinnedAvatar}>
            <UserRound size={17} color="#FFFFFF" />
          </View>
          <Txt size={14} weight="semibold" color={design.ink} numberOfLines={1}>
            {name}
          </Txt>
        </View>
      }
      footer={
        <View style={{ paddingBottom: Math.max(insets.bottom, 16) - 12 }}>
          <ResidentBottomBar />
        </View>
      }
    >
      {/* Identity */}
      <IdentityCard
        name={name}
        censusLine={
          member ? `Barangay census member ${member.memberId}` : "Not linked to the census"
        }
      />

      {/* Account details */}
      <View style={styles.sectionHeading}>
        <Txt size={12} weight="semibold" color={design.muted}>
          PERSONAL DETAILS
        </Txt>
        <Txt size={12} color={design.muted}>
          Information linked to your resident account
        </Txt>
      </View>
      <View style={styles.card}>
        {details.map(({ key, label, value }, index) => (
          <View key={key} style={[styles.row, index > 0 && styles.rowBorder]}>
            <IconPlaceholder name={key} />
            <View style={styles.rowText}>
              <Txt size={12} color={design.muted}>
                {label}
              </Txt>
              <Txt size={14} weight="semibold" color={design.ink} numberOfLines={3}>
                {value}
              </Txt>
            </View>
          </View>
        ))}

        {/* Account status */}
        <View style={[styles.row, styles.rowBorder]}>
          <IconPlaceholder name="account-status" />
          <View style={styles.rowText}>
            <Txt size={12} color={design.muted}>
              Account status
            </Txt>
            <View
              style={[
                styles.pill,
                session?.isVerified ? styles.verifiedPill : styles.pendingPill,
              ]}
            >
              <View
                style={[
                  styles.statusDot,
                  session?.isVerified ? styles.verifiedDot : styles.pendingDot,
                ]}
              />
              <Txt size={13} weight="semibold" color={design.ink}>
                {session?.isVerified ? "Verified resident account" : "Verification pending"}
              </Txt>
            </View>
          </View>
        </View>
      </View>

      {/* Info note */}
      <View style={styles.note}>
        <IconPlaceholder name="information" />
        <Txt size={14} color={design.muted} style={styles.noteText}>
          These details come from the barangay census record matched when you registered. Visit the Barangay Hall to correct or update them.
        </Txt>
      </View>
    </CollapsingHeader>
  );
}

/**
 * The big identity card. Fades out as it passes behind the collapsing
 * header while the compact pinned row takes over.
 */
function IdentityCard({ name, censusLine }: { name: string; censusLine: string }) {
  const progress = useCollapsingProgress();
  const fadeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.7, 1], [1, 0], Extrapolation.CLAMP),
  }));

  return (
    <Animated.View
      style={[styles.identity, fadeStyle]}
      accessible
      accessibilityLabel="Resident identity"
    >
      <View style={styles.avatar} />
      <View style={styles.identityText}>
        <Txt size={20} weight="bold" color={design.ink} numberOfLines={1}>
          {name}
        </Txt>
        <Txt size={14} color={design.muted}>
          {censusLine}
        </Txt>
      </View>
    </Animated.View>
  );
}

function IconPlaceholder({ name }: { name: string }) {
  return (
    <View
      style={styles.rowIcon}
      accessible
      accessibilityLabel={`${name} icon placeholder`}
    />
  );
}

const styles = StyleSheet.create({
  pinnedRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: design.hairline,
    shadowColor: "#1F140F",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  pinnedAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.maroonDark,
    alignItems: "center",
    justifyContent: "center",
  },

  identity: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 18,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: design.hairline,
    backgroundColor: colors.white,
    shadowColor: "#1F140F",
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 2,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 20,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "#D8B9A2",
    backgroundColor: design.pillBg,
    alignItems: "center",
    justifyContent: "center",
  },
  identityText: { flex: 1, gap: 4 },

  sectionHeading: { gap: 3, marginLeft: 2 },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: design.hairline,
    backgroundColor: colors.white,
    overflow: "hidden",
    shadowColor: "#1F140F",
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 2,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    minHeight: 72,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  rowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: design.hairline,
  },
  rowIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "#D8B9A2",
    backgroundColor: "#FFF9F3",
  },
  rowText: { flex: 1, gap: 4 },

  pill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  verifiedPill: {
    backgroundColor: "#EDF6EF",
    borderColor: "#D7E9DA",
  },
  pendingPill: {
    backgroundColor: design.pillBg,
    borderColor: "#F0D8BF",
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  verifiedDot: {
    backgroundColor: colors.green,
  },
  pendingDot: {
    backgroundColor: colors.pinOrange,
  },

  note: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: design.hairline,
    backgroundColor: colors.white,
  },
  noteText: { flex: 1, lineHeight: 18 },
});