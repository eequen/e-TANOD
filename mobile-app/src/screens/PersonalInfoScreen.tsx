import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronLeft } from "lucide-react-native";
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

// Header gradient, left to right, from the web design
const HEADER_STOPS = {
  colors: ["#171719", "#8A260D", "#FE9000", "#AD4804", "#5C0007"] as const,
  locations: [0, 0.15385, 0.70571, 0.90504, 1] as const,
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
    <View style={styles.screen}>
      <StatusBar style="light" />

      <LinearGradient
        colors={[...HEADER_STOPS.colors]}
        locations={[...HEADER_STOPS.locations]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.header}
      >
        <View style={[styles.headerContent, { paddingTop: insets.top + 12 }]}>
          <Pressable
            onPress={() => navigation.goBack()}
            style={styles.backButton}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <ChevronLeft size={22} color={colors.white} />
          </Pressable>
          <View style={styles.headerText}>
            <Txt size={11} weight="semibold" color="rgba(255,255,255,0.76)">
              YOUR ACCOUNT
            </Txt>
            <Txt size={28} weight="bold" color={colors.white} style={styles.headerTitle}>
              Personal information
            </Txt>
            <Txt size={14} color="rgba(255,255,255,0.9)">
              Your resident details
            </Txt>
          </View>
        </View>
      </LinearGradient>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
      >
        {/* Identity */}
        <View style={styles.identity}>
          <View
            style={styles.avatar}
            accessible
            accessibilityLabel="Profile image placeholder"
          />
          <View style={styles.identityText}>
            <Txt size={20} weight="bold" color={design.ink} numberOfLines={1}>
              {name}
            </Txt>
            <Txt size={14} color={design.muted}>
              {member ? `Barangay census member ${member.memberId}` : "Not linked to the census"}
            </Txt>
          </View>
        </View>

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
      </ScrollView>

      <View style={{ paddingBottom: Math.max(insets.bottom, 16) - 12 }}>
        <ResidentBottomBar />
      </View>
    </View>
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
  screen: { flex: 1, backgroundColor: design.canvas },

  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 238,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    overflow: "hidden",
    zIndex: 1,
  },
  headerContent: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
    paddingHorizontal: 20,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerText: {
    flex: 1,
    gap: 5,
  },
  headerTitle: {
    lineHeight: 36,
  },
  scroll: {
    flex: 1,
    zIndex: 2,
  },
  body: {
    paddingHorizontal: 20,
    paddingTop: 158,
    paddingBottom: 24,
    gap: 16,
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