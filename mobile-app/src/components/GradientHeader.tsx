import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronLeft } from "lucide-react-native";
import { fonts } from "../theme";
import { Txt } from "./Txt";
import { SETTINGS_HEADER_DESIGN } from "./CollapsingHeader";

/** Minimum touch target for the back button (mirrors CollapsingHeader). */
const MIN_TOUCH_TARGET = 44;

type Props = {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  onBack: () => void;
};

/**
 * Static version of the CollapsingHeader's expanded look: same orange
 * gradient, rounded bottom corners, and typography, but with no scroll
 * animation. Used on screens whose content is not scrollable (e.g. the
 * resident map), where the gradient header must stay visible at all times.
 */
export function GradientHeader({ eyebrow, title, subtitle, onBack }: Props) {
  const insets = useSafeAreaInsets();
  const design = SETTINGS_HEADER_DESIGN;
  const backHitSlop = Math.max(0, Math.ceil((MIN_TOUCH_TARGET - design.back.size) / 2));

  return (
    <>
      <StatusBar style="light" />
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + design.headerPaddingTop,
            paddingBottom: design.headerPaddingBottom + design.expandedHeaderPaddingBottom,
            paddingHorizontal: design.headerPaddingHorizontal,
            borderBottomLeftRadius: design.cornerRadiusExpanded,
            borderBottomRightRadius: design.cornerRadiusExpanded,
            backgroundColor: design.gradient.colors[0],
            shadowColor: "#1F140F",
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.16,
            shadowRadius: 14,
            elevation: 3,
          },
        ]}
      >
        <LinearGradient
          colors={[...design.gradient.colors]}
          locations={[...design.gradient.locations]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />

        <View style={[styles.headerRow, { minHeight: design.rowMinHeight, gap: design.rowGap }]}>
          <Pressable
            onPress={onBack}
            hitSlop={backHitSlop}
            style={({ pressed }) => [styles.back, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <ChevronLeft size={design.back.iconSize} color="#FFFFFF" />
          </Pressable>

          <View style={styles.headerText}>
            {eyebrow ? (
              <Txt
                size={design.eyebrowSize}
                weight="semibold"
                color="rgba(255,255,255,0.76)"
                style={{ marginBottom: design.textGap }}
              >
                {eyebrow}
              </Txt>
            ) : null}

            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              style={{
                color: "#FFFFFF",
                fontFamily: fonts.workSansBold,
                fontSize: design.titleSize,
                lineHeight: design.titleLineHeight,
              }}
            >
              {title}
            </Text>

            {subtitle ? (
              <Txt
                size={design.subtitleSize}
                color="rgba(255,255,255,0.9)"
                style={{ marginTop: design.textGap }}
              >
                {subtitle}
              </Txt>
            ) : null}
          </View>
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    overflow: "hidden",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  headerText: {
    flex: 1,
  },
  back: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: `rgba(255,255,255,${SETTINGS_HEADER_DESIGN.back.fillOpacity})`,
    borderRadius: SETTINGS_HEADER_DESIGN.back.radius,
    width: SETTINGS_HEADER_DESIGN.back.size,
    height: SETTINGS_HEADER_DESIGN.back.size,
  },
  pressed: {
    opacity: 0.75,
  },
});
