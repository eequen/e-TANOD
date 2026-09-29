import React from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useAuth } from "../context/AuthContext";
import HomeScreen from "../screens/HomeScreen";
import LoginScreen from "../screens/LoginScreen";
import PlaceholderScreen from "../screens/PlaceholderScreen";
import PreDisasterToolkitScreen from "../screens/PreDisasterToolkitScreen";
import RegisterScreen from "../screens/RegisterScreen";
import ReportCasualtyScreen from "../screens/ReportCasualtyScreen";
import { colors } from "../theme";
import { RootStackParamList } from "./types";

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function RootNavigator() {
  const { session, loading } = useAuth();

  if (loading) {
    return <View style={styles.loading}><ActivityIndicator size="large" color={colors.maroon} /></View>;
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {session ? (
        <>
          <Stack.Screen name="Home" component={HomeScreen} />
          <Stack.Screen name="ReportCasualty" component={ReportCasualtyScreen} />
          <Stack.Screen name="PreDisasterToolkit" component={PreDisasterToolkitScreen} />
          <Stack.Screen name="Placeholder" component={PlaceholderScreen} />
        </>
      ) : (
        <>
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="Register" component={RegisterScreen} />
        </>
      )}
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({ loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.white } });