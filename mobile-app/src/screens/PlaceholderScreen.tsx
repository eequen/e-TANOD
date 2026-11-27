import React from "react";
import { StyleSheet, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { ScreenHeader } from "../components/ScreenHeader";
import { Txt } from "../components/Txt";
import { RootStackParamList } from "../navigation/types";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "Placeholder">;

export default function PlaceholderScreen({ navigation, route }: Props) {
  return (
    <View style={styles.screen}>
      <ScreenHeader title={route.params.title} onBack={() => navigation.goBack()} />
      <View style={styles.body}><Txt size={12} color={colors.muted}>This section is not available yet.</Txt></View>
    </View>
  );
}

const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: colors.white }, body: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 } });