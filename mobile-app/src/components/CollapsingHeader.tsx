import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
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
  withTiming,
} from "react-native-reanimated";
import type { DerivedValue } from "react-native-reanimated";
import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronLeft, Settings } from "lucide-react-native";
import { Txt } from "./Txt";

/**
 * Shared scroll-linked collapsing gradient header.
 *
 * One Reanimated shared scroll position drives every header style on the UI
 * thread, so the whole animation is scroll-linked (no timers, no setState on
 * scroll) and reverses smoothly when the user scrolls back up:
 *
 * - The header shrinks from `headerMaxHeight` to the collapsed height, then
 *   stops and stays pinned; it never scrolls off screen.
 * - Card mode (`renderCard` — Profile Settings / SOS Phonebook): the pinned
 *   card overlaps the header's bottom edge when expanded, shrinks into a
 *   compact variant while scrolling, and stays pinned beneath the header once
 *   collapsed. `headerBelowTitle` pins an extra control (the phonebook search
 *   bar) between the title row and the card.
 * - Pinned-child mode (settings sub-pages): a compact `pinnedChild` row fades
 *   and slides in over the last part of the collapse (p 0.7 → 1) and sits at
 *   the collapsed header's bottom edge; the first content card tucks under
 *   the header's bottom edge by `design.contentOverlap`.
 * - The list scrolls underneath (header/card sit on a higher zIndex with
 *   solid backgrounds, so content never bleeds through).
 *
 * Visual metrics (gradient stops, type sizes, paddings, corner radii, page
 * background) come from a `design` preset so Profile Settings and the
 * Phonebook keep their original look while the settings sub-pages use the
 * newer spec. See `SETTINGS_HEADER_DESIGN` (default) and
 * `PROFILE_HEADER_DESIGN`.
 *
 * Accessibility: respects the system status-bar insets and the reduce-motion
 * setting — when reduce motion is on, the header switches between its
 * expanded/collapsed states with a 150 ms transition at the scroll midpoint
 * instead of following the finger.
 */

/** Scroll distance (dp) over which the spec pages collapse (p = scrollY / 110). */
const SPEC_COLLAPSE_RANGE = 110;
/** Expanded header height below the status bar for the spec pages. */
const SPEC_HEADER_OFFSET = 150;
/** First content card tucks this far under the expanded header (spec pages). */
const SPEC_CONTENT_OVERLAP = 38;
/** Pinned child row geometry (spec pages). */
const PINNED_SIDE_MARGIN = 14;
const PINNED_HEIGHT = 42;
/** Minimum touch target for the back / gear buttons. */
const MIN_TOUCH_TARGET = 44;

export type CollapsingHeaderDesign = {
  /** Horizontal gradient stops of the header. */
  gradient: {
    colors: readonly [string, string, ...string[]];
    locations: readonly [number, number, ...number[]];
  };
  pageBackground: string;
  /** Breathing room between the status bar and the header row. */
  headerPaddingTop: number;
  headerPaddingHorizontal: number;
  /** Gap between the back button and the text block. */
  rowGap: number;
  /** Gap between eyebrow / title / subtitle rows. */
  textGap: number;
  /** Collapsed row height floor (the back button). */
  rowMinHeight: number;
  /** Collapsed header height below the status bar. */
  collapsedHeaderHeight: number;
  /** How far the pinned card rides up into the collapsed header (card mode). */
  collapsedCardOverlap: number;
  cornerRadiusExpanded: number;
  cornerRadiusCollapsed: number;
  /** Soft drop shadow that appears as soon as the header starts collapsing. */
  shadowOnCollapse: boolean;
  titleSize: number;
  titleLineHeight: number;
  titleWeight: "bold" | "semibold";
  /** Title scale at full collapse (collapsed size / expanded size). */
  collapsedTitleScale: number;
  eyebrowSize: number;
  eyebrowMaxHeight: number;
  /** Progress at which the eyebrow has fully faded out. */
  eyebrowFadeEnd: number;
  subtitleSize: number;
  subtitleMaxHeight: number;
  /** Progress at which the subtitle has fully faded out. */
  subtitleFadeEnd: number;
  back: { size: number; radius: number; fillOpacity: number; iconSize: number };
  /** First content card overlap with the expanded header (pinned-child mode). */
  contentOverlap: number;
  /** Scroll range driving progress; null = headerMaxHeight - headerMinHeight. */
  collapseRange: number | null;
};

/** Spec look used by the settings sub-pages (default). */
export const SETTINGS_HEADER_DESIGN: CollapsingHeaderDesign = {
  gradient: {
    colors: ["#171717", "#8E260C", "#AF4807", "#F68700", "#C95F02", "#A13C04"],
    locations: [0, 0.17, 0.33, 0.67, 0.85, 1],
  },
  pageBackground: "#F6F1EE",
  headerPaddingTop: 19,
  headerPaddingHorizontal: 12,
  rowGap: 12,
  textGap: 4,
  rowMinHeight: 34,
  collapsedHeaderHeight: 76,
  collapsedCardOverlap: 0,
  cornerRadiusExpanded: 26,
  cornerRadiusCollapsed: 26,
  shadowOnCollapse: true,
  titleSize: 22,
  titleLineHeight: 30,
  titleWeight: "semibold",
  collapsedTitleScale: 16 / 22,
  eyebrowSize: 9,
  eyebrowMaxHeight: 13,
  eyebrowFadeEnd: 0.5,
  subtitleSize: 11,
  subtitleMaxHeight: 16,
  subtitleFadeEnd: 0.5,
  back: { size: 34, radius: 12, fillOpacity: 0.2, iconSize: 18 },
  contentOverlap: SPEC_CONTENT_OVERLAP,
  collapseRange: SPEC_COLLAPSE_RANGE,
};

/** Original Profile Settings / SOS Phonebook look (card mode). */
export const PROFILE_HEADER_DESIGN: CollapsingHeaderDesign = {
  gradient: {
    colors: ["#171719", "#8A260D", "#FE9000", "#AD4804", "#5C0007"],
    locations: [0, 0.15385, 0.70571, 0.90504, 1],
  },
  pageBackground: "#F5F2F1",
  headerPaddingTop: 10,
  headerPaddingHorizontal: 20,
  rowGap: 14,
  textGap: 7,
  rowMinHeight: 56,
  collapsedHeaderHeight: 82,
  collapsedCardOverlap: 16,
  cornerRadiusExpanded: 30,
  cornerRadiusCollapsed: 16,
  shadowOnCollapse: false,
  titleSize: 28,
  titleLineHeight: 36,
  titleWeight: "bold",
  collapsedTitleScale: 0.8,
  eyebrowSize: 11,
  eyebrowMaxHeight: 15,
  eyebrowFadeEnd: 0.35,
  subtitleSize: 14,
  subtitleMaxHeight: 20,
  subtitleFadeEnd: 0.45,
  back: { size: 42, radius: 14, fillOpacity: 0.22, iconSize: 22 },
  contentOverlap: SPEC_CONTENT_OVERLAP,
  collapseRange: null,
};

const ProgressContext = createContext<DerivedValue<number> | null>(null);

/**
 * Scroll progress (0 = expanded, 1 = collapsed) of the nearest
 * `<CollapsingHeader>`. Content children can use it for fade effects that
 * must stay in lockstep with the header (e.g. the identity card fading out
 * as it passes behind the header).
 */
export function useCollapsingProgress(): DerivedValue<number> {
  const progress = useContext(ProgressContext);
  if (!progress) {
    throw new Error("useCollapsingProgress must be used inside <CollapsingHeader>");
  }
  return progress;
}

export type CollapsingHeaderProps = {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  onBack: () => void;
  /** Renders the gear button at the top-right when provided. */
  onSettings?: () => void;
  /** Compact row that fades/slides in and pins to the collapsed header edge. */
  pinnedChild?: React.ReactNode;
  /** Visual preset; defaults to the settings sub-pages spec. */
  design?: CollapsingHeaderDesign;
  /** Expanded header height including the status-bar inset. */
  headerMaxHeight?: number;
  /** How far the pinned card reaches up into the header when fully expanded. */
  cardOverlap?: number;
  /** First-paint guess of the card height; corrected from onLayout after mount. */
  estimatedCardHeight?: number;
  /**
   * The pinned overlapping card (card mode).
   * Arg: normalized scroll progress from 0 (expanded) to 1 (collapsed).
   */
  renderCard?: (progress: DerivedValue<number>) => React.ReactNode;
  /** Control pinned between the title row and the overlapping card. */
  headerBelowTitle?: React.ReactNode;
  headerBelowTitleHeight?: number;
  contentGap?: number;
  contentStyle?: StyleProp<ViewStyle>;
  keyboardShouldPersistTaps?: "always" | "never" | "handled";
  footer?: React.ReactNode;
  children: React.ReactNode;
};

export function CollapsingHeader({
  eyebrow,
  title,
  subtitle,
  onBack,
  onSettings,
  pinnedChild,
  design: designProp,
  headerMaxHeight: headerMaxHeightProp,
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
}: CollapsingHeaderProps) {
  const insets = useSafeAreaInsets();
  const design = designProp ?? SETTINGS_HEADER_DESIGN;

  const headerMaxHeight = headerMaxHeightProp ?? insets.top + SPEC_HEADER_OFFSET;
  const headerMinHeight = insets.top + design.collapsedHeaderHeight;
  const collapseRange = Math.max(
    design.collapseRange ?? headerMaxHeight - headerMinHeight,
    1
  );
  const overlap = cardOverlap ?? 0;

  // Scroll-linked progress. One shared value drives every header style on
  // the UI thread; no timers and no setState on scroll.
  const scrollY = useSharedValue(0);
  // Reduce-motion: 0 = follow the scroll, 1 = switch states with 150ms timing.
  const reduceMotion = useSharedValue(0);
  const reducedProgress = useSharedValue(0);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) reduceMotion.value = enabled ? 1 : 0;
      })
      .catch(() => {
        /* treat as off */
      });
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (enabled) => {
        reduceMotion.value = enabled ? 1 : 0;
      }
    );
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  const progress = useDerivedValue(() => {
    if (reduceMotion.value === 1) return reducedProgress.value;
    return interpolate(scrollY.value, [0, collapseRange], [0, 1], Extrapolation.CLAMP);
  });

  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
    if (reduceMotion.value === 1) {
      const target = event.contentOffset.y >= collapseRange / 2 ? 1 : 0;
      if (reducedProgress.value !== target) {
        reducedProgress.value = withTiming(target, { duration: 150 });
      }
    }
  });

  // Design metrics captured as plain numbers for the worklets.
  const radiusExpanded = design.cornerRadiusExpanded;
  const radiusCollapsed = design.cornerRadiusCollapsed;
  const shadowOnCollapse = design.shadowOnCollapse;
  const eyebrowMaxHeight = design.eyebrowMaxHeight;
  const eyebrowFadeEnd = design.eyebrowFadeEnd;
  const subtitleMaxHeight = design.subtitleMaxHeight;
  const subtitleFadeEnd = design.subtitleFadeEnd;
  const collapsedTitleScale = design.collapsedTitleScale;
  const collapsedCardOverlap = design.collapsedCardOverlap;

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
      [radiusExpanded, radiusCollapsed],
      Extrapolation.CLAMP
    ),
    borderBottomRightRadius: interpolate(
      progress.value,
      [0, 1],
      [radiusExpanded, radiusCollapsed],
      Extrapolation.CLAMP
    ),
    shadowOpacity: shadowOnCollapse
      ? interpolate(progress.value, [0, 0.1], [0, 0.16], Extrapolation.CLAMP)
      : 0,
    elevation: shadowOnCollapse
      ? interpolate(progress.value, [0, 0.1], [0, 3], Extrapolation.CLAMP)
      : 0,
  }));
  const eyebrowStyle = useAnimatedStyle(() => ({
    height: interpolate(progress.value, [0, 1], [eyebrowMaxHeight, 0]),
    opacity: interpolate(progress.value, [0, eyebrowFadeEnd], [1, 0], Extrapolation.CLAMP),
  }));
  const titleStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: interpolate(progress.value, [0, 1], [1, collapsedTitleScale]) },
    ],
  }));
  const subtitleStyle = useAnimatedStyle(() => ({
    height: interpolate(progress.value, [0, 1], [subtitleMaxHeight, 0]),
    opacity: interpolate(progress.value, [0, subtitleFadeEnd], [1, 0], Extrapolation.CLAMP),
  }));
  const headerSlotStyle = useAnimatedStyle(() => ({
    top: interpolate(
      progress.value,
      [0, 1],
      [
        headerMaxHeight - overlap - headerBelowTitleHeight,
        headerMinHeight - collapsedCardOverlap,
      ],
      Extrapolation.CLAMP
    ),
  }));
  const cardSlotStyle = useAnimatedStyle(() => ({
    top: interpolate(
      progress.value,
      [0, 1],
      [
        headerMaxHeight - overlap,
        headerMinHeight - collapsedCardOverlap + headerBelowTitleHeight,
      ],
      Extrapolation.CLAMP
    ),
  }));
  // Pinned child: rides the header's bottom edge, fades and slides in over
  // the last part of the collapse.
  const pinnedSlotStyle = useAnimatedStyle(() => ({
    top: interpolate(
      progress.value,
      [0, 1],
      [headerMaxHeight, headerMinHeight],
      Extrapolation.CLAMP
    ),
    opacity: interpolate(progress.value, [0.7, 1], [0, 1], Extrapolation.CLAMP),
    transform: [
      { translateY: interpolate(progress.value, [0.7, 1], [-16, 0], Extrapolation.CLAMP) },
    ],
  }));

  // Measure the expanded card once so the list starts exactly below it.
  const [cardHeight, setCardHeight] = useState(estimatedCardHeight ?? 0);
  const cardMeasured = useRef(false);
  const handleCardLayout = (event: LayoutChangeEvent) => {
    if (cardMeasured.current) return;
    const height = event.nativeEvent.layout.height;
    if (height > 0) {
      cardMeasured.current = true;
      if (Math.abs(height - cardHeight) > 1) setCardHeight(height);
    }
  };

  // Keep the first content below the expanded pinned card and its header
  // control (card mode) or tucked under the header's bottom edge (pinned
  // child mode).
  const contentPaddingTop = renderCard
    ? headerMaxHeight - overlap + cardHeight + contentGap
    : headerMaxHeight - design.contentOverlap;

  // Short pages: guarantee enough scrollable extent (viewport + collapse
  // range) so the header can still collapse, by padding the bottom. The
  // natural content height excludes the spacer we add, so the calculation
  // is stable (no feedback loop).
  const [viewportHeight, setViewportHeight] = useState(0);
  const [naturalContentHeight, setNaturalContentHeight] = useState(0);
  const extraBottomRef = useRef(0);

  const handleScrollLayout = (event: LayoutChangeEvent) => {
    const height = event.nativeEvent.layout.height;
    if (Math.abs(height - viewportHeight) > 1) setViewportHeight(height);
  };
  const handleContentSizeChange = (_width: number, height: number) => {
    const natural = height - extraBottomRef.current;
    if (Math.abs(natural - naturalContentHeight) > 1) setNaturalContentHeight(natural);
  };
  const extraBottom =
    viewportHeight > 0 && naturalContentHeight > 0
      ? Math.max(0, viewportHeight + collapseRange - naturalContentHeight)
      : 0;
  extraBottomRef.current = extraBottom;

  const backHitSlop = Math.max(0, Math.ceil((MIN_TOUCH_TARGET - design.back.size) / 2));
  const backButtonStyle = {
    width: design.back.size,
    height: design.back.size,
    borderRadius: design.back.radius,
    backgroundColor: `rgba(255,255,255,${design.back.fillOpacity})`,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  };
  const gearButtonStyle = {
    width: design.back.size,
    height: design.back.size,
    borderRadius: design.back.size / 2,
    backgroundColor: "rgba(255,255,255,0.22)",
    alignItems: "center" as const,
    justifyContent: "center" as const,
  };

  return (
    <ProgressContext.Provider value={progress}>
      <View style={[styles.screen, { backgroundColor: design.pageBackground }]}>
        <StatusBar style="light" />

        {/* Gradient header — pinned, shrinks on scroll, clips content passing under it */}
        <Animated.View
          pointerEvents="box-none"
          style={[
            styles.header,
            {
              paddingTop: insets.top + design.headerPaddingTop,
              paddingHorizontal: design.headerPaddingHorizontal,
              borderBottomLeftRadius: radiusExpanded,
              borderBottomRightRadius: radiusExpanded,
              backgroundColor: design.gradient.colors[0],
              shadowColor: "#1F140F",
              shadowOffset: { width: 0, height: 4 },
              shadowRadius: 14,
            },
            headerStyle,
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

          <View
            style={[styles.headerRow, { minHeight: design.rowMinHeight, gap: design.rowGap }]}
            pointerEvents="box-none"
          >
            <Pressable
              onPress={onBack}
              hitSlop={backHitSlop}
              style={({ pressed }) => [backButtonStyle, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <ChevronLeft size={design.back.iconSize} color="#FFFFFF" />
            </Pressable>

            <View style={[styles.headerText, { gap: design.textGap }]} pointerEvents="box-none">
              {eyebrow ? (
                <Animated.View style={[eyebrowStyle, { overflow: "hidden" }]}>
                  <Txt size={design.eyebrowSize} weight="semibold" color="rgba(255,255,255,0.76)">
                    {eyebrow}
                  </Txt>
                </Animated.View>
              ) : null}

              <Animated.View
                style={[{ alignSelf: "flex-start", transformOrigin: "50% 50%" }, titleStyle]}
              >
                <Txt
                  size={design.titleSize}
                  weight={design.titleWeight}
                  color="#FFFFFF"
                  style={{ lineHeight: design.titleLineHeight }}
                >
                  {title}
                </Txt>
              </Animated.View>

              {subtitle ? (
                <Animated.View style={[subtitleStyle, { overflow: "hidden" }]}>
                  <Txt size={design.subtitleSize} color="rgba(255,255,255,0.9)">
                    {subtitle}
                  </Txt>
                </Animated.View>
              ) : null}
            </View>

            {onSettings ? (
              <Pressable
                onPress={onSettings}
                hitSlop={backHitSlop}
                style={({ pressed }) => [gearButtonStyle, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Settings"
              >
                <Settings size={design.back.iconSize} color="#FFFFFF" />
              </Pressable>
            ) : null}
          </View>
        </Animated.View>

        {headerBelowTitle ? (
          <Animated.View style={[styles.headerSlot, headerSlotStyle]}>
            {headerBelowTitle}
          </Animated.View>
        ) : null}

        {/* Pinned overlapping card (above the header, above the list) */}
        {renderCard ? (
          <Animated.View
            onLayout={handleCardLayout}
            style={[styles.cardSlot, cardSlotStyle]}
          >
            {renderCard(progress)}
          </Animated.View>
        ) : null}

        {/* Compact pinned child at the collapsed header's bottom edge */}
        {pinnedChild ? (
          <Animated.View
            pointerEvents="none"
            style={[styles.pinnedSlot, pinnedSlotStyle]}
          >
            {pinnedChild}
          </Animated.View>
        ) : null}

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
          onLayout={handleScrollLayout}
          onContentSizeChange={handleContentSizeChange}
          keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        >
          {children}
          {extraBottom > 0 ? <View style={{ height: extraBottom }} /> : null}
        </Animated.ScrollView>

        {footer}
      </View>
    </ProgressContext.Provider>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    overflow: "hidden",
    zIndex: 2,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  headerText: {
    flex: 1,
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
  pinnedSlot: {
    position: "absolute",
    left: PINNED_SIDE_MARGIN,
    right: PINNED_SIDE_MARGIN,
    height: PINNED_HEIGHT,
    zIndex: 3,
    elevation: 3,
  },
  pressed: {
    opacity: 0.75,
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
