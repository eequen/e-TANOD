import React from "react";
import { Text, TextProps } from "react-native";
import { colors, fonts } from "../theme";

type Weight = keyof typeof fonts;

interface Props extends TextProps {
  size?: number;
  color?: string;
  weight?: Weight;
}

export function Txt({ size = 14, color = colors.text, weight = "regular", style, ...props }: Props) {
  return <Text {...props} style={[{ color, fontFamily: fonts[weight], fontSize: size }, style]} />;
}