import React, { useRef, useState } from "react";
import {
  ImageBackground,
  ImageSourcePropType,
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
import { fonts } from "../theme";
import { Txt } from "./Txt";

/**
 * Shared scroll-linked collapsing gradient header.
 *
 * One Reanimated shared scroll position drives every header style on the UI
 * thread, so the whole animation is scroll-linked (no timers, no setState on
 * scroll) and reverses smoothly when the user scrolls back up:
 *
 * - The header stays pinned. Content remains in the scroll flow unless a
 *   screen explicitly supplies sticky content.
 * - The expanded header contains an eyebrow, a title row, and a subtitle.
 *   The labels fade and collapse while the title shrinks beside the back button.
 * - The eyebrow, title, and subtitle share one text column, keeping their left
 *   edges aligned beside the back button.
 * - The scroll distance equals the header's height change, so the first
 *   content item meets the collapsed header edge without being covered.
 *
 * Visual metrics (gradient stops, type sizes, paddings, corner radii, page
 * background) come from a `design` preset. Label rows collapse as the title
 * scales down within the same text column.
 */

/** Minimum touch target for the back button. */
const MIN_TOUCH_TARGET = 44;

export type CollapsingHeaderDesign = {
  /** Horizontal gradient stops of the header. */
  gradient: {
    colors: readonly [string, string, ...string[]];
    locations: readonly [number, number, ...number[]];
  };
  gradientStart: { x: number; y: number };
  gradientEnd: { x: number; y: number };
  pageBackground: string;
  /** Breathing room between the status bar and the header row. */
  headerPaddingTop: number;
  headerPaddingBottom: number;
  /** Extra bottom breathing room present only in the expanded state. */
  expandedHeaderPaddingBottom: number;
  headerPaddingHorizontal: number;
  /** Gap between the back button and the text block. */
  rowGap: number;
  /** Gap between eyebrow / title / subtitle rows. */
  textGap: number;
  /** Fixed title-row height; the back button and title remain aligned within it. */
  rowMinHeight: number;
  cornerRadiusExpanded: number;
  cornerRadiusCollapsed: number;
  /** Soft drop shadow that appears as soon as the header starts collapsing. */
  shadowOnCollapse: boolean;
  titleSize: number;
  titleLineHeight: number;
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
};

/** Spec look used by the settings sub-pages (default). */
export const SETTINGS_HEADER_DESIGN: CollapsingHeaderDesign = {
  gradient: {
    colors: ["#320508", "#8a260d", "#a74009", "#b54d08", "#c45b06", "#fe9000"],
    locations: [0, 0.4, 0.52, 0.57, 0.63, 0.85],
  },
  gradientStart: { x: 0, y: 1 },
  gradientEnd: { x: 1, y: 0 },
  pageBackground: "#F6F1EE",
  headerPaddingTop: 10,
  headerPaddingBottom: 12,
  expandedHeaderPaddingBottom: 12,
  headerPaddingHorizontal: 12,
  rowGap: 12,
  textGap: 6,
  rowMinHeight: 48,
  cornerRadiusExpanded: 26,
  cornerRadiusCollapsed: 26,
  shadowOnCollapse: true,
  titleSize: 32,
  titleLineHeight: 40,
  collapsedTitleScale: 22 / 32,
  eyebrowSize: 9,
  eyebrowMaxHeight: 13,
  eyebrowFadeEnd: 0.5,
  subtitleSize: 11,
  subtitleMaxHeight: 16,
  subtitleFadeEnd: 0.5,
  back: { size: 40, radius: 12, fillOpacity: 0.2, iconSize: 20 },
};

/** Original Profile Settings / SOS Phonebook gradient and typography. */
export const PROFILE_HEADER_DESIGN: CollapsingHeaderDesign = {
  gradient: {
    colors: ["#320508", "#8a260d", "#a74009", "#b54d08", "#c45b06", "#fe9000"],
    locations: [0, 0.4, 0.52, 0.57, 0.63, 0.85],
  },
  gradientStart: { x: 0, y: 1 },
  gradientEnd: { x: 1, y: 0 },
  pageBackground: "#F5F2F1",
  headerPaddingTop: 10,
  headerPaddingBottom: 16,
  expandedHeaderPaddingBottom: 12,
  headerPaddingHorizontal: 20,
  rowGap: 14,
  textGap: 7,
  rowMinHeight: 56,
  cornerRadiusExpanded: 30,
  cornerRadiusCollapsed: 16,
  shadowOnCollapse: false,
  titleSize: 34,
  titleLineHeight: 40,
  collapsedTitleScale: 22 / 34,
  eyebrowSize: 11,
  eyebrowMaxHeight: 15,
  eyebrowFadeEnd: 0.35,
  subtitleSize: 14,
  subtitleMaxHeight: 20,
  subtitleFadeEnd: 0.45,
  back: { size: 42, radius: 14, fillOpacity: 0.22, iconSize: 22 },
};

/**
 * Original service-screen header metrics (Pre-Disaster Toolkit, Report Status,
 * Report Casualty, Family Headcount): the ←/title row vertically centered in
 * an `expandedHeight`-tall gradient body below the status bar, compacting to a
 * 70px row at full collapse. `horizontalPadding` is the screen's original side
 * padding (20 or 24).
 */
export function serviceHeaderDesign(
  expandedHeight: number,
  horizontalPadding: number,
): CollapsingHeaderDesign {
  return {
    ...PROFILE_HEADER_DESIGN,
    headerPaddingTop: 13,
    headerPaddingBottom: 13,
    expandedHeaderPaddingBottom: expandedHeight - 70,
    headerPaddingHorizontal: horizontalPadding,
    rowMinHeight: 44,
    cornerRadiusExpanded: 24,
    cornerRadiusCollapsed: 24,
    shadowOnCollapse: true,
  };
}

export type CollapsingHeaderProps = {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  /** Omit on root screens that have nothing to go back to (e.g. Home). */
  onBack?: () => void;
  /** Centers the header text column in the gradient while expanded. */
  centerHeaderContent?: boolean;
  /** Visual preset; defaults to the settings sub-pages spec. */
  design?: CollapsingHeaderDesign;
  /** Photo drawn behind the header gradient (pass a translucent design gradient to reveal it). */
  backgroundImage?: ImageSourcePropType;
  contentGap?: number;
  /** Extra space between the expanded header edge and the first content item. */
  contentTopGap?: number;
  contentStyle?: StyleProp<ViewStyle>;
  keyboardShouldPersistTaps?: "always" | "never" | "handled";
  /** Optional screen-specific content that tracks scroll progress under the header. */
  renderStickyContent?: (progress: DerivedValue<number>) => React.ReactNode;
  /**
   * Full custom header content (own back button, typography, layout) rendered
   * inside the same animated-height container. The node receives the collapse
   * progress so the screen can fade/shrink its own parts; eyebrow/title/
   * subtitle are ignored in this mode — size the collapse through the design
   * metrics (rowMinHeight / expandedHeaderPaddingBottom) instead.
   */
  renderHeaderContent?: (progress: DerivedValue<number>) => React.ReactNode;
  /** Sticky content overlap at the expanded header edge. */
  stickyContentOverlap?: number;
  /** Sticky content overlap at the collapsed header edge. */
  collapsedStickyContentOverlap?: number;
  /** Initial sticky content height estimate, corrected after layout. */
  estimatedStickyContentHeight?: number;
  footer?: React.ReactNode;
  children: React.ReactNode;
};

export function CollapsingHeader({
  eyebrow,
  title,
  subtitle,
  onBack,
  centerHeaderContent = false,
  design: designProp,
  backgroundImage,
  contentGap = 16,
  contentTopGap = 0,
  contentStyle,
  keyboardShouldPersistTaps,
  renderStickyContent,
  stickyContentOverlap = 0,
  collapsedStickyContentOverlap = 0,
  estimatedStickyContentHeight = 0,
  renderHeaderContent,
  footer,
  children,
}: CollapsingHeaderProps) {
  const insets = useSafeAreaInsets();
  const design = designProp ?? SETTINGS_HEADER_DESIGN;

  const headerMinHeight =
    insets.top +
    design.headerPaddingTop +
    design.rowMinHeight +
    design.headerPaddingBottom;
  const expandedLabelsHeight = renderHeaderContent
    ? 0
    : (eyebrow ? design.eyebrowMaxHeight + design.textGap : 0) +
      (subtitle ? design.subtitleMaxHeight + design.textGap : 0);
  const headerMaxHeight =
    headerMinHeight + expandedLabelsHeight + design.expandedHeaderPaddingBottom;
  const collapseRange = Math.max(headerMaxHeight - headerMinHeight, 1);

  // One shared scroll value drives both header and content geometry.
  const scrollY = useSharedValue(0);
  const progress = useDerivedValue(() =>
    interpolate(scrollY.value, [0, collapseRange], [0, 1], Extrapolation.CLAMP)
  );
  const [stickyContentHeight, setStickyContentHeight] = useState(estimatedStickyContentHeight);
  const stickyContentMeasured = useRef(false);

  const onScroll = useAnimatedScrollHandler((event) => {
    "worklet";
    scrollY.value = event.contentOffset.y;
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
  const titleSize = design.titleSize;
  const titleLineHeight = design.titleLineHeight;

  const headerPaddingTop = design.headerPaddingTop;
  const headerPaddingBottom = design.headerPaddingBottom;
  const expandedHeaderPaddingBottom = design.expandedHeaderPaddingBottom;
  const textGap = design.textGap;
  const hasEyebrow = Boolean(eyebrow);
  const hasSubtitle = Boolean(subtitle);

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
    paddingTop: centerHeaderContent
      ? interpolate(
          progress.value,
          [0, 1],
          [insets.top, insets.top + headerPaddingTop],
          Extrapolation.CLAMP
        )
      : insets.top + headerPaddingTop,
    paddingBottom: centerHeaderContent
      ? interpolate(progress.value, [0, 1], [0, headerPaddingBottom], Extrapolation.CLAMP)
      : interpolate(
          progress.value,
          [0, 1],
          [
            headerPaddingBottom + expandedHeaderPaddingBottom,
            headerPaddingBottom,
          ],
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
    marginBottom: interpolate(
      progress.value,
      [0, 1],
      [hasEyebrow ? textGap : 0, 0],
      Extrapolation.CLAMP
    ),
  }));
  const titleStyle = useAnimatedStyle(() => ({
    fontSize: interpolate(
      progress.value,
      [0, 1],
      [titleSize, titleSize * collapsedTitleScale],
      Extrapolation.CLAMP
    ),
    lineHeight: interpolate(
      progress.value,
      [0, 1],
      [titleLineHeight, titleLineHeight * collapsedTitleScale],
      Extrapolation.CLAMP
    ),
  }));
  const subtitleStyle = useAnimatedStyle(() => ({
    height: interpolate(progress.value, [0, 1], [subtitleMaxHeight, 0]),
    opacity: interpolate(progress.value, [0, subtitleFadeEnd], [1, 0], Extrapolation.CLAMP),
    marginTop: interpolate(
      progress.value,
      [0, 1],
      [hasSubtitle ? textGap : 0, 0],
      Extrapolation.CLAMP
    ),
  }));
  const stickyContentPositionStyle = useAnimatedStyle(() => ({
    top: interpolate(
      progress.value,
      [0, 1],
      [
        headerMaxHeight - stickyContentOverlap,
        headerMinHeight - collapsedStickyContentOverlap,
      ],
      Extrapolation.CLAMP
    ),
  }));
  const handleStickyContentLayout = (event: LayoutChangeEvent) => {
    if (stickyContentMeasured.current) return;
    const height = event.nativeEvent.layout.height;
    if (height > 0) {
      stickyContentMeasured.current = true;
      setStickyContentHeight(height);
    }
  };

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
  const contentPaddingTop = renderStickyContent
    ? headerMaxHeight - stickyContentOverlap + stickyContentHeight + contentGap + contentTopGap
    : headerMaxHeight + contentTopGap;

  const backHitSlop = Math.max(0, Math.ceil((MIN_TOUCH_TARGET - design.back.size) / 2));
  const backButtonStyle = {
    width: design.back.size,
    height: design.back.size,
    borderRadius: design.back.radius,
    backgroundColor: `rgba(255,255,255,${design.back.fillOpacity})`,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  };
  return (
    <View style={[styles.screen, { backgroundColor: design.pageBackground }]}>
      <StatusBar style="light" />

      <Animated.View
        pointerEvents="box-none"
        style={[
          styles.header,
          centerHeaderContent && styles.centeredHeaderContent,
          {
            paddingTop: insets.top + design.headerPaddingTop,
            paddingBottom: design.headerPaddingBottom + design.expandedHeaderPaddingBottom,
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
        {backgroundImage ? (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <ImageBackground
              source={backgroundImage}
              resizeMode="cover"
              style={StyleSheet.absoluteFill}
            />
          </View>
        ) : null}
       <LinearGradient
  colors={[...design.gradient.colors]}
  locations={[...design.gradient.locations]}
  start={design.gradientStart}
  end={design.gradientEnd}
  style={StyleSheet.absoluteFill}
  pointerEvents="none"
/>

        {renderHeaderContent ? (
          <View style={{ minHeight: design.rowMinHeight }} pointerEvents="box-none">
            {renderHeaderContent(progress)}
          </View>
        ) : (
          <View
            style={[styles.headerRow, { minHeight: design.rowMinHeight, gap: design.rowGap }]}
            pointerEvents="box-none"
          >
            {onBack ? (
              <Pressable
                onPress={onBack}
                hitSlop={backHitSlop}
                style={({ pressed }) => [backButtonStyle, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Go back"
              >
                <ChevronLeft size={design.back.iconSize} color="#FFFFFF" />
              </Pressable>
            ) : null}

            <View style={styles.headerText}>
              {eyebrow ? (
                <Animated.View style={[eyebrowStyle, { overflow: "hidden" }]}>
                  <Txt
                    size={design.eyebrowSize}
                    weight="semibold"
                    color="rgba(255,255,255,0.76)"
                    style={styles.headerEyebrow}
                  >
                    {eyebrow}
                  </Txt>
                </Animated.View>
              ) : null}

              <Animated.Text
                style={[
                  styles.headerTitle,
                  {
                    color: "#FFFFFF",
                    fontFamily: fonts.workSansBold,
                    fontSize: design.titleSize,
                    lineHeight: design.titleLineHeight,
                  },
                  titleStyle,
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                {title}
              </Animated.Text>

              {subtitle ? (
                <Animated.View style={[subtitleStyle, { overflow: "hidden" }]}>
                  <Txt
                    size={design.subtitleSize}
                    color="rgba(255,255,255,0.9)"
                    style={styles.headerSubtitle}
                  >
                    {subtitle}
                  </Txt>
                </Animated.View>
              ) : null}
            </View>
          </View>
        )}
      </Animated.View>

      {renderStickyContent ? (
        <Animated.View
          onLayout={handleStickyContentLayout}
          style={[styles.stickyContentSlot, stickyContentPositionStyle]}
        >
          {renderStickyContent(progress)}
        </Animated.View>
      ) : null}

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
  );
}

/**
 * Original service-screen header content: the ← text back button beside a
 * 24px WorkSans title (and an optional 13px subtitle). The title scales down
 * slightly and the subtitle fades out as the header collapses; the row itself
 * keeps the original 44px back button and 14px gap.
 */
export function ServiceHeaderContent({
  progress,
  title,
  subtitle,
  onBack,
}: {
  progress: DerivedValue<number>;
  title: string;
  subtitle?: string;
  onBack: () => void;
}) {
  const titleStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: interpolate(progress.value, [0, 1], [1, 0.92], Extrapolation.CLAMP) },
    ],
  }));
  const subtitleStyle = useAnimatedStyle(() => ({
    // maxHeight (not height) so a wrapped subtitle keeps its natural height
    // while expanded and only clips away as the header collapses.
    maxHeight: interpolate(progress.value, [0, 0.45], [80, 0], Extrapolation.CLAMP),
    opacity: interpolate(progress.value, [0, 0.45], [1, 0], Extrapolation.CLAMP),
  }));

  return (
    <View style={styles.serviceRow}>
      <Pressable
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel="Go back"
        style={({ pressed }) => [styles.serviceBack, pressed && styles.pressed]}
      >
        <Txt size={28} color="#FFFFFF" style={styles.serviceBackArrow}>
          ←
        </Txt>
      </Pressable>
      <View style={styles.serviceText}>
        <Animated.View style={titleStyle}>
          <Txt
            size={24}
            weight="bold"
            color="#FFFFFF"
            accessibilityRole="header"
            numberOfLines={1}
            style={styles.serviceTitle}
          >
            {title}
          </Txt>
        </Animated.View>
        {subtitle ? (
          <Animated.View style={[subtitleStyle, { overflow: "hidden" }]}>
            <Txt size={13} color="#FFFFFF" style={styles.serviceSubtitle}>
              {subtitle}
            </Txt>
          </Animated.View>
        ) : null}
      </View>
    </View>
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
  centeredHeaderContent: {
    justifyContent: "center",
  },
  serviceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  serviceText: {
    flex: 1,
    gap: 4,
  },
  serviceBack: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.2)",
  },
  serviceBackArrow: { lineHeight: 32, marginTop: -3 },
  serviceTitle: { fontFamily: fonts.workSansBold, lineHeight: 32 },
  serviceSubtitle: { fontFamily: fonts.nunitoRegular, lineHeight: 20 },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  headerText: {
    flex: 1,
  },
  stickyContentSlot: {
    position: "absolute",
    left: 20,
    right: 20,
    zIndex: 3,
    elevation: 3,
  },
  headerEyebrow: {
    fontFamily: fonts.nunitoSemibold,
  },
  headerTitle: {
    flexShrink: 1,
    textAlignVertical: "center",
  },
  headerSubtitle: {
    fontFamily: fonts.nunitoRegular,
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
