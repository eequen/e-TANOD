import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { ArrowRight, MapPin, ShieldCheck, Siren } from "lucide-react-native";
import { Button } from "../components/Button";
import { Txt } from "../components/Txt";
import { RootStackParamList } from "../navigation/types";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "Welcome">;

export default function WelcomeScreen({ navigation }: Props) {
  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <View style={styles.terrainBack} />
          <View style={styles.signal}><Siren size={26} color={colors.gold} /><Txt size={10} weight="bold" color={colors.white}>BARANGAY RESPONSE NETWORK</Txt></View>
          <View style={styles.brand}>
            <View style={styles.brandDot}><Txt size={24} weight="bold" color={colors.maroonDark}>e</Txt></View>
            <Txt size={34} weight="bold" color={colors.white}>TANOD</Txt>
            <MapPin size={27} color={colors.gold} />
          </View>
          <Txt size={13} weight="medium" color={colors.white} style={styles.tagline}>
            Every-home Tracking and Alert Network for Disaster Casualty Reporting
          </Txt>
          <View style={styles.heroMark}><MapPin size={34} color={colors.white} /><View style={styles.ring} /></View>
        </View>
        <View style={styles.details}>
          <View style={styles.badge}><ShieldCheck size={16} color={colors.maroon} /><Txt size={11} weight="bold" color={colors.maroonDark}>TABANGAO AMBULONG</Txt></View>
          <Txt size={28} weight="bold" style={styles.heading}>Ready when your community needs you.</Txt>
          <Txt size={14} color={colors.muted} style={styles.copy}>Connect with barangay response teams, report incidents, and keep your household prepared.</Txt>
          <Button label="Get Started" onPress={() => navigation.navigate("Login")} icon={<ArrowRight size={18} color={colors.maroonDark} />} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  content: { flexGrow: 1 },
  hero: { minHeight: 410, overflow: "hidden", alignItems: "center", justifyContent: "center", padding: 28, backgroundColor: colors.maroon },
  terrainBack: { position: "absolute", width: 340, height: 240, bottom: -100, right: -110, borderRadius: 160, backgroundColor: colors.maroonDark, transform: [{ rotate: "-24deg" }] },
  signal: { flexDirection: "row", alignItems: "center", gap: 9, marginBottom: 32 },
  brand: { flexDirection: "row", alignItems: "center", gap: 7 },
  brandDot: { width: 38, height: 38, borderRadius: 20, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  tagline: { textAlign: "center", maxWidth: 290, marginTop: 13 },
  heroMark: { position: "absolute", bottom: 32, alignItems: "center", justifyContent: "center" },
  ring: { position: "absolute", width: 64, height: 64, borderRadius: 36, borderWidth: 1, borderColor: "rgba(255,255,255,0.55)" },
  details: { flex: 1, alignItems: "center", paddingHorizontal: 28, paddingTop: 30, paddingBottom: 28, gap: 15 },
  badge: { flexDirection: "row", alignItems: "center", gap: 7, paddingVertical: 7, paddingHorizontal: 11, backgroundColor: colors.blush, borderRadius: 20 },
  heading: { textAlign: "center", maxWidth: 330, lineHeight: 34 },
  copy: { textAlign: "center", maxWidth: 320, lineHeight: 21, marginBottom: 8 },
});