import React from "react";
import { Image, type ImageStyle, type StyleProp } from "react-native";

const LIGHT_WORDMARK = require("../../assets/etanod-wordmark.png");
const DARK_WORDMARK = require("../../assets/etanod-wordmark-ink.png");
const WORDMARK_ASPECT = 630 / 184;

export function BrandLogo({
  height = 36,
  variant = "light",
  style,
}: {
  height?: number;
  variant?: "light" | "dark";
  style?: StyleProp<ImageStyle>;
}) {
  return (
    <Image
      source={variant === "light" ? LIGHT_WORDMARK : DARK_WORDMARK}
      style={[{ width: Math.round(height * WORDMARK_ASPECT), height }, style]}
      resizeMode="contain"
      accessibilityRole="image"
      accessibilityLabel="e-TANOD"
    />
  );
}
