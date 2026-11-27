import { useRef, useState } from "react";
import { Alert, Image, LayoutChangeEvent, Pressable, StyleSheet, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SvgUri } from "react-native-svg";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
} from "react-native-reanimated";
import type { DerivedValue } from "react-native-reanimated";
import {
  ChevronRight,
  LogOut,
  MapPin,
  UserRound,
} from "lucide-react-native";
import { CollapsingHeader, PROFILE_HEADER_DESIGN } from "../components/CollapsingHeader";
import { ResidentBottomBar } from "../components/ResidentBottomBar";
import { Txt } from "../components/Txt";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "ProfileSettings">;

const PROFILE_CARD_OVERLAP = 28;
const PROFILE_CARD_COLLAPSED_OVERLAP = 16;
const ESTIMATED_PROFILE_CARD_HEIGHT = 126;


const SETTINGS_ICONS = {
  personal: Image.resolveAssetSource(require("../assets/icons/icon-personalinfo.svg")).uri,
  household: Image.resolveAssetSource(require("../assets/icons/icon-householdinfo.svg")).uri,
  notifications: Image.resolveAssetSource(require("../assets/icons/icon-notification.svg")).uri,
  security: Image.resolveAssetSource(require("../assets/icons/icon-security.svg")).uri,
  help: Image.resolveAssetSource(require("../assets/icons/icon-help.svg")).uri,
};

export default function ProfileSettingsScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { session, logout } = useAuth();

  const name = session?.member
    ? `${session.member.firstName} ${session.member.lastName}`
    : "Resident";

  const memberId = session?.member?.memberId ?? "Not linked";
  const address = session?.household?.address;

  const settings: {
    key: string;
    title: string;
    subtitle: string;
    iconUri: string;
    route: "PersonalInfo" | "HouseholdInfo" | "NotificationSettings" | "SecuritySettings" | "HelpSupport";
  }[] = [
    {
      key: "personal",
      title: "Personal Information",
      subtitle: "View and update your personal details",
      iconUri: SETTINGS_ICONS.personal,
      route: "PersonalInfo",
    },
    {
      key: "household",
      title: "Household Information",
      subtitle: "View your household and family members",
      iconUri: SETTINGS_ICONS.household,
      route: "HouseholdInfo",
    },
    {
      key: "notifications",
      title: "Notifications",
      subtitle: "Manage your alerts and message preferences",
      iconUri: SETTINGS_ICONS.notifications,
      route: "NotificationSettings",
    },
    {
      key: "security",
      title: "Security",
      subtitle: "Change your password and security settings.",
      iconUri: SETTINGS_ICONS.security,
      route: "SecuritySettings",
    },
    {
      key: "help",
      title: "Help & Support",
      subtitle: "Get help or contact the barangay.",
      iconUri: SETTINGS_ICONS.help,
      route: "HelpSupport",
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
      renderStickyContent={(progress) => (
        <ProfileCard
          progress={progress}
          name={name}
          memberId={memberId}
          address={address}
        />
      )}
      stickyContentOverlap={PROFILE_CARD_OVERLAP}
      collapsedStickyContentOverlap={PROFILE_CARD_COLLAPSED_OVERLAP}
      estimatedStickyContentHeight={ESTIMATED_PROFILE_CARD_HEIGHT}
      contentGap={20}
      footer={
        <View style={{ paddingBottom: Math.max(insets.bottom, 16) - 12 }}>
          <ResidentBottomBar />
        </View>
      }
    >
      {/* Settings list */}
      <View style={styles.settingsSection}>
        <Txt size={12} weight="semibold" color="#817B78" style={styles.sectionLabel}>
          ACCOUNT & PREFERENCES
        </Txt>
        <View style={styles.list}>
          {settings.map((item) => {
            return (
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
                <View
                  style={styles.rowIcon}
                  accessible
                  accessibilityLabel={`${item.title} icon`}
                >
                  <SvgUri uri={item.iconUri} width={30} height={50} />
                </View>

                <View style={styles.rowText}>
                  <Txt size={15} weight="bold" color="#262626">
                    {item.title}
                  </Txt>
                  <Txt size={12} color="#69666A">
                    {item.subtitle}
                  </Txt>
                </View>

                <ChevronRight size={22} color="#A8A29E" />
              </Pressable>
            );
          })}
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

function ProfileCard({
  progress,
  name,
  memberId,
  address,
}: {
  progress: DerivedValue<number>;
  name: string;
  memberId: string | number;
  address?: string;
}) {
  const [secondaryHeight, setSecondaryHeight] = useState(0);
  const secondaryMeasured = useRef(false);

  const handleSecondaryLayout = (event: LayoutChangeEvent) => {
    if (secondaryMeasured.current) return;
    const height = event.nativeEvent.layout.height;
    if (height > 0) {
      secondaryMeasured.current = true;
      setSecondaryHeight(height);
    }
  };
  const profileCardStyle = useAnimatedStyle(() => ({
    padding: interpolate(progress.value, [0, 1], [18, 10]),
    gap: interpolate(progress.value, [0, 1], [14, 10]),
  }));
  const avatarStyle = useAnimatedStyle(() => {
    const size = interpolate(progress.value, [0, 1], [60, 40]);
    return {
      width: size,
      height: size,
      borderRadius: interpolate(progress.value, [0, 1], [22, 14]),
    };
  });
  const avatarIconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(progress.value, [0, 1], [1, 0.7]) }],
  }));
  const nameStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(progress.value, [0, 1], [1, 0.8]) }],
  }));
  const secondaryStyle = useAnimatedStyle(() => ({
    height:
      secondaryHeight > 0
        ? interpolate(progress.value, [0, 1], [secondaryHeight, 0])
        : undefined,
    opacity: interpolate(progress.value, [0, 0.6], [1, 0], Extrapolation.CLAMP),
  }));

  return (
    <Animated.View style={[styles.profileCard, profileCardStyle]}>
      <Animated.View style={[styles.avatar, avatarStyle]}>
        <Animated.View style={avatarIconStyle}>
          <UserRound size={28} color="#FFFFFF" />
        </Animated.View>
      </Animated.View>

      <View style={styles.profileText}>
        <Animated.View style={[styles.name, nameStyle]}>
          <Txt size={20} weight="bold" color="#262626" numberOfLines={1}>
            {name}
          </Txt>
        </Animated.View>
        <Animated.View
          onLayout={handleSecondaryLayout}
          style={[styles.profileSecondary, secondaryStyle]}
        >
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
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  /* Profile card */
  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 18,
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
    width: 60,
    height: 60,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.maroonDark,
  },
  profileText: {
    flex: 1,
    gap: 5,
  },
  name: {
    alignSelf: "flex-start",
    transformOrigin: "0% 0%",
  },
  profileSecondary: {
    gap: 5,
    overflow: "hidden",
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
    width: 40,
    height: 40,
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
