import React from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { BrandLogo } from "../components/BrandLogo";
import { useAuth } from "../context/AuthContext";
import EmergencyPhonebookScreen from "../screens/EmergencyPhonebookScreen";
import FamilyHeadcountScreen from "../screens/FamilyHeadcountScreen";
import ForgotPasswordScreen from "../screens/ForgotPasswordScreen";
import HomeScreen from "../screens/HomeScreen";
import BroadcastInboxScreen from "../screens/BroadcastInboxScreen";
import BulletinDetailScreen from "../screens/BulletinDetailScreen";
import HouseholdInfoScreen from "../screens/HouseholdInfoScreen";
import HelpSupportScreen from "../screens/HelpSupportScreen";
import LoginScreen from "../screens/LoginScreen";
import NotificationSettingsScreen from "../screens/NotificationSettingsScreen";
import PersonalInfoScreen from "../screens/PersonalInfoScreen";
import PlaceholderScreen from "../screens/PlaceholderScreen";
import ProfileSettingsScreen from "../screens/ProfileSettingsScreen";
import PreDisasterToolkitScreen from "../screens/PreDisasterToolkitScreen";
import ResidentMapScreen from "../screens/ResidentMapScreen";
import ReportStatusScreen from "../screens/ReportStatusScreen";
import ReportSubmittedScreen from "../screens/ReportSubmittedScreen";
import RegisterScreen from "../screens/RegisterScreen";
import ReportCasualtyScreen from "../screens/ReportCasualtyScreen";
import SecuritySettingsScreen from "../screens/SecuritySettingsScreen";
import WelcomeScreen from "../screens/WelcomeScreen";
import { colors } from "../theme";
import { RootStackParamList } from "./types";

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function RootNavigator() {
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <View style={styles.loading}>
        <BrandLogo height={44} variant="dark" />
        <ActivityIndicator size="large" color={colors.maroon} />
      </View>
    );
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {session ? (
        <>
          <Stack.Screen name="Home" component={HomeScreen} />
          <Stack.Screen name="ProfileSettings" component={ProfileSettingsScreen} />
          <Stack.Screen name="EmergencyPhonebook" component={EmergencyPhonebookScreen} />
          <Stack.Screen name="ReportCasualty" component={ReportCasualtyScreen} />
          <Stack.Screen name="ReportSubmitted" component={ReportSubmittedScreen} />
          <Stack.Screen name="ReportStatus" component={ReportStatusScreen} />
          <Stack.Screen name="FamilyHeadcount" component={FamilyHeadcountScreen} />
          <Stack.Screen name="ResidentMap" component={ResidentMapScreen} />
          <Stack.Screen name="PersonalInfo" component={PersonalInfoScreen} />
          <Stack.Screen name="HouseholdInfo" component={HouseholdInfoScreen} />
          <Stack.Screen name="NotificationSettings" component={NotificationSettingsScreen} />
          <Stack.Screen name="BroadcastInbox" component={BroadcastInboxScreen} />
          <Stack.Screen name="BulletinDetail" component={BulletinDetailScreen} />
          <Stack.Screen name="SecuritySettings" component={SecuritySettingsScreen} />
          <Stack.Screen name="HelpSupport" component={HelpSupportScreen} />
          <Stack.Screen name="PreDisasterToolkit" component={PreDisasterToolkitScreen} />
          <Stack.Screen name="Placeholder" component={PlaceholderScreen} />
        </>
      ) : (
        <>
          <Stack.Screen name="Welcome" component={WelcomeScreen} />
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="Register" component={RegisterScreen} />
          <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
        </>
      )}
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({ loading: { flex: 1, alignItems: "center", justifyContent: "center", gap: 22, backgroundColor: colors.white } });