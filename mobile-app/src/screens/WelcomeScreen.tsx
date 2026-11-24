import React, { useState } from "react";
import { Image, LayoutChangeEvent, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { ArrowRight } from "lucide-react-native";
import Svg, {
  Circle,
  Defs,
  LinearGradient as SvgLinearGradient,
  Path,
  Rect,
  SvgUri,
  Stop,
} from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BrandLogo } from "../components/BrandLogo";
import { NotchedSheet } from "../components/NotchedSheet";
import { Txt } from "../components/Txt";
import { RootStackParamList } from "../navigation/types";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "Welcome">;

const locationMarkSource = require("../assets/icons/dashicons_location.svg");
const welcomeBg = require("../assets/images/landing_tanodbg.png");

const PIN_SIZE = 88;
const PIN_TIP_OVERLAP = 32;
/** Minimum gap kept between the hero block (logo + tagline) and the pin. */
const PIN_CLEARANCE = 16;

export default function WelcomeScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const [sheetTop, setSheetTop] = useState(0);
  const [heroBlockH, setHeroBlockH] = useState(0);

  const onSheetLayout = (e: LayoutChangeEvent) => {
    setSheetTop(e.nativeEvent.layout.y);
  };

  const onHeroBlockLayout = (e: LayoutChangeEvent) => {
    setHeroBlockH(e.nativeEvent.layout.height);
  };

  // Keep the logo + tagline block clear of the location pin: the pin hangs
  // PIN_SIZE - PIN_TIP_OVERLAP px above the sheet, so the block must end
  // above that. Falls back to the classic padding before layout is measured.
  const pinTop = sheetTop - PIN_SIZE + PIN_TIP_OVERLAP;
  const heroPadTop =
    sheetTop > 0 && heroBlockH > 0
      ? Math.min(
          Math.max(insets.top + 40, pinTop - PIN_CLEARANCE - heroBlockH),
          insets.top + 160
        )
      : insets.top + 160;

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />

      <Image
        source={welcomeBg}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
      />

      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 400 850"
        preserveAspectRatio="xMidYMin slice"
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      >
        <Defs>
          <SvgLinearGradient id="welcomeGradient" x1="0%" y1="50%" x2="100%" y2="50%">
            <Stop offset="0%" stopColor="#171719" stopOpacity={0.9} />
            <Stop offset="15%" stopColor="#8A260D" stopOpacity={0.75} />
            <Stop offset="70%" stopColor="#FE9000" stopOpacity={0.7} />
            <Stop offset="90%" stopColor="#AD4804" stopOpacity={0.75} />
            <Stop offset="100%" stopColor="#5C0007" stopOpacity={0.9} />
          </SvgLinearGradient>
        </Defs>
        <Rect width="400" height="850" fill="url(#welcomeGradient)" />
        <Circle cx="330" cy="165" r="175" fill="#FE9000" opacity={0.12} />
        <Circle
          cx="330"
          cy="165"
          r="135"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity={0.12}
          strokeWidth={1}
        />
        <Path
          d="M-30 320 C80 260 155 350 255 290 S400 270 445 315"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity={0.1}
          strokeWidth={1}
        />
        <Path
          d="M-30 344 C80 284 155 374 255 314 S400 294 445 339"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity={0.08}
          strokeWidth={1}
        />
      </Svg>

      <View style={styles.content}>
        <ScrollView
          contentContainerStyle={styles.heroContent}
          style={styles.heroScroll}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <View style={[styles.hero, { paddingTop: heroPadTop }]}>
            <View style={styles.heroBlock} onLayout={onHeroBlockLayout}>
              <BrandLogo height={72} variant="light" />

              <Txt size={14} weight="semibold" color="#F5F4F2" style={styles.tagline}>
                Every-home Tracking and Alert Network for{"\n"}
                Disaster Casualty Reporting App
              </Txt>
            </View>
          </View>
        </ScrollView>

        <NotchedSheet style={styles.sheet} onLayout={onSheetLayout}>
          <View style={styles.welcomeCard}>
            <View style={styles.welcomeCopy}>
              <Txt size={28} weight="bold" color={colors.text} style={styles.heading}>
                Ready when your{"\n"}
                community needs{"\n"}
                you.
              </Txt>

              <Txt size={14} color={colors.muted} style={styles.copy}>
                Connect with barangay response teams, report incidents, and keep
                your household prepared.
              </Txt>
            </View>

            <Pressable
              onPress={() => navigation.navigate("Login")}
              style={({ pressed }) => [
                styles.getStarted,
                pressed && styles.getStartedPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Get started"
            >
              <Txt size={18} weight="bold" color={colors.white}>
                Get Started
              </Txt>
              <ArrowRight size={20} color={colors.white} />
            </Pressable>
          </View>
        </NotchedSheet>

        <View
          pointerEvents="none"
          style={[styles.locationMark, { top: pinTop }]}
        >
          <SvgUri
            uri={Image.resolveAssetSource(locationMarkSource).uri}
            width={70}
            height={70}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#171719",
  },
  content: {
    flex: 1,
  },
  heroContent: {
    flexGrow: 1,
  },
  heroScroll: {
    flexShrink: 1,
  },
  hero: {
    minHeight: 420,
    alignItems: "center",
    paddingHorizontal: 24,
    paddingBottom: 120,
  },
  heroBlock: {
    alignItems: "center",
  },
  tagline: {
    maxWidth: 340,
    marginTop: 24,
    textAlign: "center",
    lineHeight: 21,
  },
  sheet: {
    marginTop: -48,
  },
  locationMark: {
    position: "absolute",
    alignSelf: "center",
    width: PIN_SIZE,
    height: PIN_SIZE,
    borderRadius: PIN_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.35)",
  },
  welcomeCard: {
    width: "100%",
    maxWidth: 390,
    alignSelf: "center",
    padding: 24,
    gap: 22,
    backgroundColor: colors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: "#1F140F",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 4,
  },
  welcomeCopy: {
    gap: 16,
  },
  heading: {
    textAlign: "center",
    lineHeight: 36,
  },
  copy: {
    textAlign: "center",
    lineHeight: 21,
  },
  getStarted: {
    width: "100%",
    height: 52,
    flexDirection: "row",
    gap: 8,
    borderRadius: 12,
    marginTop: 22,
    backgroundColor: colors.maroonDark,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  getStartedPressed: {
    backgroundColor: colors.maroon,
    transform: [{ scale: 0.985 }],
  },
});