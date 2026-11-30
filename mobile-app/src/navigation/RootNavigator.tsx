import React from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { BrandLogo } from "../components/BrandLogo";
import { useAuth } from "../context/AuthContext";
import MainTabs from "./MainTabs";
import FamilyHeadcountScreen from "../screens/FamilyHeadcountScreen";
import ForgotPasswordScreen from "../screens/ForgotPasswordScreen";
import BroadcastInboxScreen from "../screens/BroadcastInboxScreen";
import BulletinDetailScreen from "../screens/BulletinDetailScreen";
import LoginScreen from "../screens/LoginScreen";
import PlaceholderScreen from "../screens/PlaceholderScreen";
import PreDisasterToolkitScreen from "../screens/PreDisasterToolkitScreen";
import ResidentMapScreen from "../screens/ResidentMapScreen";
import ReportStatusScreen from "../screens/ReportStatusScreen";
import ReportSubmittedScreen from "../screens/ReportSubmittedScreen";
import PendingReportsScreen from "../screens/PendingReportsScreen";
import RegisterScreen from "../screens/RegisterScreen";
import ReportCasualtyScreen from "../screens/ReportCasualtyScreen";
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
          {/* Main floating tab experience */}
          <Stack.Screen name="MainTabs" component={MainTabs} />

          {/* Full-screen flows that should hide the bottom bar */}
          <Stack.Screen name="ReportCasualty" component={ReportCasualtyScreen} />
          <Stack.Screen name="ReportSubmitted" component={ReportSubmittedScreen} />
          <Stack.Screen name="PendingReports" component={PendingReportsScreen} />
          <Stack.Screen name="ReportStatus" component={ReportStatusScreen} />
          <Stack.Screen name="FamilyHeadcount" component={FamilyHeadcountScreen} />
          <Stack.Screen name="ResidentMap" component={ResidentMapScreen} />
          <Stack.Screen name="BroadcastInbox" component={BroadcastInboxScreen} />
          <Stack.Screen name="BulletinDetail" component={BulletinDetailScreen} />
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

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 22,
    backgroundColor: colors.white,
  },
});