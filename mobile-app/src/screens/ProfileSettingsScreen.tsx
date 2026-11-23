import { Alert, Pressable, StyleSheet, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Bell,
  ChevronRight,
  CircleHelp,
  LockKeyhole,
  LogOut,
  MapPin,
  UserRound,
  UsersRound,
} from "lucide-react-native";
import type { LucideIcon } from "lucide-react-native";
import { CollapsingHeader, PROFILE_HEADER_DESIGN } from "../components/CollapsingHeader";
import { ResidentBottomBar } from "../components/ResidentBottomBar";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "ProfileSettings">;
type SettingIconName =
  | "personal"
  | "household"
  | "notifications"
  | "security"
  | "help";

const SETTINGS_ICON_PLACEHOLDERS: Record<SettingIconName, LucideIcon> = {
  personal: UserRound,
  household: UsersRound,
  notifications: Bell,
  security: LockKeyhole,
  help: CircleHelp,
};

export default function ProfileSettingsScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { session, logout } = useAuth();

  const name = session?.member
    ? `${session.member.firstName} ${session.member.lastName}`
    : "Resident";

  const memberId = session?.member?.memberId ?? "Not linked";
  const address = session?.household?.address;

  const settings = [
    {
      key: "personal",
      title: "Personal Information",
      subtitle: "View and update your personal details",
      icon: "personal" as const,
      route: "PersonalInfo" as const,
    },
    {
      key: "household",
      title: "Household Information",
      subtitle: "View your household and family members",
      icon: "household" as const,
      route: "HouseholdInfo" as const,
    },
    {
      key: "notifications",
      title: "Notifications",
      subtitle: "Manage your alerts and message preferences",
      icon: "notifications" as const,
      route: "NotificationSettings" as const,
    },
    {
      key: "security",
      title: "Security",
      subtitle: "Change your password and security settings.",
      icon: "security" as const,
      route: "SecuritySettings" as const,
    },
    {
      key: "help",
      title: "Help & Support",
      subtitle: "Get help or contact the barangay.",
      icon: "help" as const,
      route: "HelpSupport" as const,
    },
  ];

  const handleLogout = () => {
    Alert.alert("Log out?", "You can sign in again anytime.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Log out",
        style: "destructive",
        onPress: () => {
          void logout();
        },
      },
    ]);
  };

  return (
    <CollapsingHeader
      eyebrow="YOUR ACCOUNT"
      title="Profile Settings"
      subtitle="Account and household settings"
      onBack={() => navigation.goBack()}
      design={PROFILE_HEADER_DESIGN}
      contentGap={20}
      footer={
        <View style={{ paddingBottom: Math.max(insets.bottom, 16) - 12 }}>
          <ResidentBottomBar />
        </View>
      }
    >
      <ProfileCard name={name} memberId={memberId} address={address} />

      {/* Settings list */}
      <View style={styles.settingsSection}>
        <Txt size={12} weight="semibold" color="#817B78" style={styles.sectionLabel}>
          ACCOUNT & PREFERENCES
        </Txt>
        <View style={styles.list}>
          {settings.map((item) => (
            <Pressable
              key={item.key}
              style={({ pressed }) => [
                styles.row,
                item.key !== "personal" && styles.rowSeparated,
                pressed && styles.rowPressed,
              ]}
              onPress={() => navigation.navigate(item.route)}
              accessibilityRole="button"
              accessibilityLabel={item.title}
              accessibilityHint={`Opens ${item.title.toLowerCase()} settings`}
            >
              <SettingsIconPlaceholder name={item.icon} />

              <View style={styles.rowText}>
                <Txt size={14} weight="semibold" color="#262626">
                  {item.title}
                </Txt>
                <Txt size={13} color="#69666A">
                  {item.subtitle}
                </Txt>
              </View>

              <ChevronRight size={22} color="#A8A29E" />
            </Pressable>
          ))}
        </View>
      </View>

      {/* Log out */}
      <Pressable
        style={({ pressed }) => [
          styles.logoutRow,
          pressed && styles.logoutPressed,
        ]}
        onPress={handleLogout}
        accessibilityRole="button"
        accessibilityLabel="Log out"
      >
        <View style={styles.logoutIcon}>
          <LogOut size={20} color={colors.red} />
        </View>

        <View style={styles.rowText}>
          <Txt size={14} weight="semibold" color={colors.red}>
            Log Out
          </Txt>
          <Txt size={13} color="#817B78">
            Sign out from your account.
          </Txt>
        </View>
      </Pressable>
    </CollapsingHeader>
  );
}

/**
 * Profile summary card in the normal scroll flow, below the collapsing header.
 */
function ProfileCard({
  name,
  memberId,
  address,
}: {
  name: string;
  memberId: string | number;
  address?: string;
}) {
  return (
    <View style={styles.profileCard}>
      <View style={styles.avatar}>
        <UserRound size={28} color="#FFFFFF" />
      </View>

      <View style={styles.profileText}>
        <Txt size={20} weight="bold" color="#262626" numberOfLines={1}>
          {name}
        </Txt>
        <View style={{ gap: 5 }}>
          <View style={styles.memberId}>
            <Txt size={11} weight="semibold" color="#69666A">
              MEMBER ID
            </Txt>
            <Txt size={12} color="#69666A" numberOfLines={1}>
              {memberId}
            </Txt>
          </View>
          {address ? (
            <View style={styles.address}>
              <MapPin size={14} color={colors.pinOrange} />
              <Txt size={12} color="#69666A" numberOfLines={2} style={styles.addressText}>
                {address}
              </Txt>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

function SettingsIconPlaceholder({ name }: { name: SettingIconName }) {
  // Keep the icon slot isolated so each placeholder can be replaced by an SVG asset.
  const Icon = SETTINGS_ICON_PLACEHOLDERS[name];
  return (
    <View style={styles.rowIcon}>
      <Icon size={20} color={colors.maroonDark} />
    </View>
  );
}

const styles = StyleSheet.create({
  /* Profile card */
  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#E7E1DD",
    shadowColor: "#1F140F",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  avatar: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.maroonDark,
  },
  profileText: {
    flex: 1,
    gap: 5,
  },
  memberId: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  address: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 5,
    marginTop: 2,
  },
  addressText: {
    flex: 1,
  },

  /* Settings rows */
  settingsSection: {
    gap: 9,
  },
  sectionLabel: {
    marginLeft: 2,
    letterSpacing: 0.8,
  },
  list: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E7E1DD",
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    minHeight: 76,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  rowSeparated: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#E7E1DD",
  },
  rowPressed: {
    backgroundColor: "#FAF6F2",
  },
  rowIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "#F8E9E9",
    alignItems: "center",
    justifyContent: "center",
  },
  rowText: {
    flex: 1,
    gap: 4,
  },

  /* Log out */
  logoutRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    minHeight: 72,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#F0D8D6",
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  logoutPressed: {
    backgroundColor: "#FFF7F6",
  },
  logoutIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "#FCECEB",
    alignItems: "center",
    justifyContent: "center",
  },
});
