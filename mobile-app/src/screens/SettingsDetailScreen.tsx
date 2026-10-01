import React from "react";
import { StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { ScreenHeader } from "../components/ScreenHeader";
import { Txt } from "../components/Txt";
import { RootStackParamList } from "../navigation/types";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "SettingsDetail">;

export default function SettingsDetailScreen({ navigation, route }: Props) {
  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScreenHeader title={route.params.title} onBack={() => navigation.goBack()} />
      <View style={styles.body}>
        <Txt size={18} weight="bold">{route.params.title}</Txt>
        <Txt size={13} color={colors.muted} style={styles.copy}>This section is not connected yet. Contact the barangay office for verified account or household changes.</Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  body: { flex: 1, alignItems: "center", justifyContent: "center", padding: 28, gap: 12 },
  copy: { textAlign: "center", lineHeight: 20 },
});