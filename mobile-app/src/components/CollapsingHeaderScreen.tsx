import React, { useRef, useState } from "react";
import {
  Animated,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronLeft } from "lucide-react-native";
import { Txt } from "./Txt";

/**
 * Collapsing gradient header with a pinned, shrinking overlapping card.
 *
 * Behavior is fully scroll-linked (progress = scrollY, clamped) so every
 * change reverses smoothly when the user scrolls back up:
 *
 * - The header shrinks from `headerMaxHeight` to `headerMinHeight`, then
 *   stops and stays pinned; it never scrolls off screen.
 * - The card overlaps the header's bottom edge when expanded, shrinks into
 *   a compact variant while scrolling, and stays pinned directly beneath
 *   the header once collapsed.
 * - The list scrolls underneath both (header/card sit on a higher zIndex
 *   with solid backgrounds, so content never bleeds through).
 *
 * Implementation notes (Animated only, no third-party library):
 *
 * - One scroll position feeds two identically clamped `progress` values
 *   (0 -> 1 over the collapse distance). `nativeProgress` drives
 *   transforms/opacity with `useNativeDriver: true`; `layoutProgress`
 *   drives height/top/padding, which the native driver cannot animate.
 *   Both come from the same event so they always describe the same frame.
 * - The header uses `pointerEvents="box-none"` so swipes that start on the
 *   gradient still reach the ScrollView behind it.
 */
const HEADER_GRADIENT = {
  colors: ["#171719", "#8A260D", "#FE9000", "#AD4804", "#5C0007"] as const,
  locations: [0, 0.15385, 0.70571, 0.90504, 1] as const,
  start: { x: 0, y: 0 },
  end: { x: 1, y: 0 },
};

/** Extra breathing room under the status bar (matches the profile settings design). */
const TOP_PAD = 10;
/** Natural heights of the eyebrow / subtitle rows; both collapse to 0. */
const EYEBROW_MAX_HEIGHT = 15;
const SUBTITLE_MAX_HEIGHT = 20;
/** Distance between the title block and the pinned header slot (e.g. search bar). */
const HEADER_SLOT_MARGIN = { max: 16, min: 4 };

export type CollapsingHeaderScreenProps = {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  onBack: () => void;
  /** Expanded header height (matches the screen's current design). */
  headerMaxHeight: number;
  /** Collapsed header height; the header pins here and stops. */
  headerMinHeight: number;
  /** How far the pinned card reaches up into the header when fully expanded. */
  cardOverlap: number;
  /** First-paint guess of the card height; corrected from onLayout after mount. */
  estimatedCardHeight: number;
  /**
   * The pinned overlapping card.
   * Arg 1: layout progress (heights/paddings/tops).
   * Arg 2: native progress (transforms/opacity, `useNativeDriver: true`).
   */
  renderCard: (
    progress: Animated.AnimatedInterpolation<number>,
    nativeProgress: Animated.AnimatedInterpolation<number>
  ) => React.ReactNode;
  /** Content pinned inside the header under the title (e.g. the search bar). */
  headerBelowTitle?: React.ReactNode;
  contentGap?: number;
  contentStyle?: StyleProp<ViewStyle>;
  keyboardShouldPersistTaps?: "always" | "never" | "handled";
  footer?: React.ReactNode;
  children: React.ReactNode;
};

export function CollapsingHeaderScreen({
  eyebrow,
  title,
  subtitle,
  onBack,
  headerMaxHeight,
  headerMinHeight,
  cardOverlap,
  estimatedCardHeight,
  renderCard,
  headerBelowTitle,
  contentGap = 16,
  contentStyle,
  keyboardShouldPersistTaps,
  footer,
  children,
}: CollapsingHeaderScreenProps) {
  const insets = useSafeAreaInsets();
  const collapseDistance = Math.max(headerMaxHeight - headerMinHeight, 1);

  // Native-driven copy: transforms/opacity (useNativeDriver: true).
  const scrollNative = useRef(new Animated.Value(0)).current;
  // JS-driven copy of the same scroll position: layout props (height/top/padding).
  const scrollLayout = useRef(new Animated.Value(0)).current;

  const onScroll = useRef(
    Animated.event(
      [{ nativeEvent: { contentOffset: { y: scrollNative } } }],
      {
        useNativeDriver: true,
        listener: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
          scrollLayout.setValue(event.nativeEvent.contentOffset.y);
        },
      }
    )
  ).current;

  const clamp = { inputRange: [0, collapseDistance], extrapolate: "clamp" as const };
  const progressNative = scrollNative.interpolate({ ...clamp, outputRange: [0, 1] });
  const progressLayout = scrollLayout.interpolate({ ...clamp, outputRange: [0, 1] });

  // Header: height shrinks to HEADER_MIN and stops (clamp); never scrolls away.
  const headerHeight = scrollLayout.interpolate({
    ...clamp,
    outputRange: [headerMaxHeight, headerMinHeight],
  });
  // Card: overlaps the header edge when expanded, pins beneath the header when collapsed.
  const cardTop = scrollLayout.interpolate({
    ...clamp,
    outputRange: [headerMaxHeight - cardOverlap, headerMinHeight],
  });

  // Header content — native (transforms/opacity).
  const titleTranslateY = progressNative.interpolate({ inputRange: [0, 1], outputRange: [0, -6] });
  const titleScale = progressNative.interpolate({ inputRange: [0, 1], outputRange: [1, 0.8] });
  const eyebrowOpacity = progressNative.interpolate({
    inputRange: [0, 0.35],
    outputRange: [1, 0],
    extrapolate: "clamp",
  });
  const subtitleOpacity = progressNative.interpolate({
    inputRange: [0, 0.45],
    outputRange: [1, 0],
    extrapolate: "clamp",
  });
  // Header content — layout (heights/margins).
  const eyebrowHeight = progressLayout.interpolate({
    inputRange: [0, 1],
    outputRange: [EYEBROW_MAX_HEIGHT, 0],
  });
  const subtitleHeight = progressLayout.interpolate({
    inputRange: [0, 1],
    outputRange: [SUBTITLE_MAX_HEIGHT, 0],
  });
  const headerSlotMarginTop = progressLayout.interpolate({
    inputRange: [0, 1],
    outputRange: [HEADER_SLOT_MARGIN.max, HEADER_SLOT_MARGIN.min],
  });

  // Measure the expanded card once so the list starts exactly below it.
  const [cardHeight, setCardHeight] = useState(estimatedCardHeight);
  const cardMeasured = useRef(false);
  const handleCardLayout = (event: LayoutChangeEvent) => {
    if (cardMeasured.current) return;
    const height = event.nativeEvent.layout.height;
    if (height > 0) {
      cardMeasured.current = true;
      if (Math.abs(height - cardHeight) > 1) setCardHeight(height);
    }
  };

  // Fixed first-paint offset: expanded card bottom + the usual list gap.
  const contentPaddingTop = headerMaxHeight - cardOverlap + cardHeight + contentGap;

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />

      {/* Gradient header — pinned, shrinks on scroll, clips content passing under it */}
      <Animated.View
        pointerEvents="box-none"
        style={[
          styles.header,
          { height: headerHeight, paddingTop: insets.top + TOP_PAD },
        ]}
      >
        <LinearGradient
          colors={[...HEADER_GRADIENT.colors]}
          locations={[...HEADER_GRADIENT.locations]}
          start={HEADER_GRADIENT.start}
          end={HEADER_GRADIENT.end}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />

        <View style={styles.headerRow} pointerEvents="box-none">
          <Pressable
            onPress={onBack}
            style={styles.backButton}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <ChevronLeft size={22} color="#FFFFFF" />
          </Pressable>

          <View style={styles.headerText} pointerEvents="box-none">
            {eyebrow ? (
              <Animated.View
                style={{
                  height: eyebrowHeight,
                  opacity: eyebrowOpacity,
                  overflow: "hidden",
                }}
              >
                <Txt size={11} weight="semibold" color="rgba(255,255,255,0.76)">
                  {eyebrow}
                </Txt>
              </Animated.View>
            ) : null}

            <Animated.View
              style={{
                alignSelf: "flex-start",
                transform: [{ translateY: titleTranslateY }, { scale: titleScale }],
                transformOrigin: "0% 0%",
              }}
            >
              <Txt size={28} weight="bold" color="#FFFFFF" style={styles.headerTitle}>
                {title}
              </Txt>
            </Animated.View>

            {subtitle ? (
              <Animated.View
                style={{
                  height: subtitleHeight,
                  opacity: subtitleOpacity,
                  overflow: "hidden",
                }}
              >
                <Txt size={14} color="rgba(255,255,255,0.9)">{subtitle}</Txt>
              </Animated.View>
            ) : null}
          </View>
        </View>

        {headerBelowTitle ? (
          <Animated.View style={{ marginTop: headerSlotMarginTop }}>
            {headerBelowTitle}
          </Animated.View>
        ) : null}
      </Animated.View>

      {/* Pinned overlapping card (above the header, above the list) */}
      <Animated.View
        onLayout={handleCardLayout}
        style={[styles.cardSlot, { top: cardTop }]}
      >
        {renderCard(progressLayout, progressNative)}
      </Animated.View>

      {/* Scrolling list — passes underneath the pinned header and card */}
      <Animated.ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          contentStyle,
          { paddingTop: contentPaddingTop, gap: contentGap },
        ]}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
      >
        {children}
      </Animated.ScrollView>

      {footer}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F5F2F1",
  },
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    overflow: "hidden",
    zIndex: 2,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerText: {
    flex: 1,
    gap: 5,
  },
  headerTitle: {
    lineHeight: 36,
  },
  cardSlot: {
    position: "absolute",
    left: 20,
    right: 20,
    zIndex: 3,
    elevation: 3,
  },
  scroll: {
    flex: 1,
    zIndex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
});
