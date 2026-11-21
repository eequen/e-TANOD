import React, { useState } from "react";
import { LayoutChangeEvent, StyleSheet, View, ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";

const CORNER_RADIUS = 32;
const NOTCH_RADIUS = 62;

function buildSheetPath(w: number, h: number) {
  const c = CORNER_RADIUS;
  const r = NOTCH_RADIUS;
  const cx = w / 2;

  return [
    `M 0 ${c}`,
    `A ${c} ${c} 0 0 1 ${c} 0`,
    `L ${cx - r} 0`,
    `A ${r} ${r} 0 0 0 ${cx + r} 0`,
    `L ${w - c} 0`,
    `A ${c} ${c} 0 0 1 ${w} ${c}`,
    `L ${w} ${h}`,
    `L 0 ${h}`,
    "Z",
  ].join(" ");
}

type Props = {
  children: React.ReactNode;
  style?: ViewStyle;
  onLayout?: (e: LayoutChangeEvent) => void;
};

export function NotchedSheet({ children, style, onLayout }: Props) {
  const [size, setSize] = useState({ w: 0, h: 0 });

  const handleLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== size.w || height !== size.h) setSize({ w: width, h: height });
    onLayout?.(e);
  };

  return (
    <View style={[styles.container, style]} onLayout={handleLayout}>
      {size.w > 0 && size.h > 0 && (
        <Svg width={size.w} height={size.h} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Path d={buildSheetPath(size.w, size.h)} fill="#FFFFFF" />
        </Svg>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: 100,
    paddingHorizontal: 24,
    paddingBottom: 28,
  },
});