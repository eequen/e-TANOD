import React, { useRef, useState } from "react";
import {
  LayoutChangeEvent,
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
} from "react-native-reanimated";
import type { DerivedValue } from "react-native-reanimated";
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
 * Implementation notes:
 *
 * - One Reanimated shared scroll position drives all header and card styles
 *   on the UI thread, including layout properties.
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
const HEADER_ROW_GAP = 7;
const EXPANDED_HEADER_ROW_HEIGHT =
  EYEBROW_MAX_HEIGHT + HEADER_ROW_GAP + 36 + HEADER_ROW_GAP + SUBTITLE_MAX_HEIGHT;
const COLLAPSED_TITLE_ROW_HEIGHT = 56;
const COLLAPSED_CARD_OVERLAP = 16;

export type CollapsingHeaderScreenProps = {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  onBack: () => void;
  /** Expanded header height (matches the screen's current design). */
  headerMaxHeight: number;
  /** How far the pinned card reaches up into the header when fully expanded. */
  cardOverlap: number;
  /** First-paint guess of the card height; corrected from onLayout after mount. */
  estimatedCardHeight: number;
  /**
   * The pinned overlapping card.
   * Arg: normalized scroll progress from 0 (expanded) to 1 (collapsed).
   */
  renderCard: (progress: DerivedValue<number>) => React.ReactNode;
  /** Control pinned between the title row and the overlapping card. */
  headerBelowTitle?: React.ReactNode;
  headerBelowTitleHeight?: number;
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
  cardOverlap,
  estimatedCardHeight,
  renderCard,
  headerBelowTitle,
  headerBelowTitleHeight = 0,
  contentGap = 16,
  contentStyle,
  keyboardShouldPersistTaps,
  footer,
  children,
}: CollapsingHeaderScreenProps) {
  const insets = useSafeAreaInsets();
  const headerMinHeight =
    insets.top + TOP_PAD + COLLAPSED_TITLE_ROW_HEIGHT + COLLAPSED_CARD_OVERLAP;
  const collapseDistance = Math.max(headerMaxHeight - headerMinHeight, 1);

  const scrollY = useSharedValue(0);
  const progress = useDerivedValue(() =>
    interpolate(scrollY.value, [0, collapseDistance], [0, 1], Extrapolation.CLAMP)
  );
  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });

  const headerStyle = useAnimatedStyle(() => ({
    height: interpolate(
      progress.value,
      [0, 1],
      [headerMaxHeight, headerMinHeight],
      Extrapolation.CLAMP
    ),
    borderBottomLeftRadius: interpolate(
      progress.value,
      [0, 1],
      [30, 16],
      Extrapolation.CLAMP
    ),
    borderBottomRightRadius: interpolate(
      progress.value,
      [0, 1],
      [30, 16],
      Extrapolation.CLAMP
    ),
  }));
  const eyebrowStyle = useAnimatedStyle(() => ({
    height: interpolate(progress.value, [0, 1], [EYEBROW_MAX_HEIGHT, 0]),
    opacity: interpolate(progress.value, [0, 0.35], [1, 0], Extrapolation.CLAMP),
  }));
  const titleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(progress.value, [0, 1], [1, 0.8]) }],
  }));
  const subtitleStyle = useAnimatedStyle(() => ({
    height: interpolate(progress.value, [0, 1], [SUBTITLE_MAX_HEIGHT, 0]),
    opacity: interpolate(progress.value, [0, 0.45], [1, 0], Extrapolation.CLAMP),
  }));
  const headerSlotStyle = useAnimatedStyle(() => ({
    top: interpolate(
      progress.value,
      [0, 1],
      [
        headerMaxHeight - cardOverlap - headerBelowTitleHeight,
        headerMinHeight - COLLAPSED_CARD_OVERLAP,
      ],
      Extrapolation.CLAMP
    ),
  }));
  const cardSlotStyle = useAnimatedStyle(() => ({
    top: interpolate(
      progress.value,
      [0, 1],
      [
        headerMaxHeight - cardOverlap,
        headerMinHeight - COLLAPSED_CARD_OVERLAP + headerBelowTitleHeight,
      ],
      Extrapolation.CLAMP
    ),
  }));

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

  // Keep the first content below the expanded pinned card and its header control.
  const contentPaddingTop = headerMaxHeight - cardOverlap + cardHeight + contentGap;

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />

      {/* Gradient header — pinned, shrinks on scroll, clips content passing under it */}
      <Animated.View
        pointerEvents="box-none"
        style={[
          styles.header,
          { paddingTop: insets.top + TOP_PAD },
          headerStyle,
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
                style={[eyebrowStyle, { overflow: "hidden" }]}
              >
                <Txt size={11} weight="semibold" color="rgba(255,255,255,0.76)">
                  {eyebrow}
                </Txt>
              </Animated.View>
            ) : null}

            <Animated.View
              style={[
                { alignSelf: "flex-start", transformOrigin: "50% 50%" },
                titleStyle,
              ]}
            >
              <Txt size={28} weight="bold" color="#FFFFFF" style={styles.headerTitle}>
                {title}
              </Txt>
            </Animated.View>

            {subtitle ? (
              <Animated.View
                style={[subtitleStyle, { overflow: "hidden" }]}
              >
                <Txt size={14} color="rgba(255,255,255,0.9)">{subtitle}</Txt>
              </Animated.View>
            ) : null}
          </View>
        </View>

      </Animated.View>

      {headerBelowTitle ? (
        <Animated.View style={[styles.headerSlot, headerSlotStyle]}>
          {headerBelowTitle}
        </Animated.View>
      ) : null}

      {/* Pinned overlapping card (above the header, above the list) */}
      <Animated.View
        onLayout={handleCardLayout}
        style={[styles.cardSlot, cardSlotStyle]}
      >
        {renderCard(progress)}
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
    alignItems: "center",
    gap: 14,
    minHeight: COLLAPSED_TITLE_ROW_HEIGHT,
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
    gap: HEADER_ROW_GAP,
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
  headerSlot: {
    position: "absolute",
    left: 20,
    right: 20,
    zIndex: 4,
    elevation: 4,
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
