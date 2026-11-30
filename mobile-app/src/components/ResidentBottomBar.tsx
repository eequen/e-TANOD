import React, { useEffect, useRef } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  Animated,
  LayoutChangeEvent,
} from "react-native";
import { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { House, ShieldAlert, UserRound } from "lucide-react-native";

const ACTIVE_COLOR = "#E8890C";
const INACTIVE_COLOR = "#FFFFFF";
const BAR_BG = "#18181A";
const BAR_BORDER = "#C4C4C8";

const TABS = [
  { key: "Home", label: "Home", Icon: House },
  { key: "Emergency", label: "Emergency", Icon: ShieldAlert },
  { key: "Profile", label: "Profile", Icon: UserRound },
] as const;

export function ResidentBottomBar({ state, navigation }: BottomTabBarProps) {
  const activeIndex = state.index;

  const pillAnim = useRef(new Animated.Value(activeIndex)).current;
  const containerWidth = useRef(0);

  useEffect(() => {
    Animated.spring(pillAnim, {
      toValue: activeIndex,
      useNativeDriver: false,
      tension: 68,
      friction: 11,
    }).start();
  }, [activeIndex]);

  const onContainerLayout = (e: LayoutChangeEvent) => {
    containerWidth.current = e.nativeEvent.layout.width;
  };

  const tabWidth = containerWidth.current / 3 || 120;

  const pillTranslateX = pillAnim.interpolate({
    inputRange: [0, 1, 2],
    outputRange: [6, tabWidth + 6, tabWidth * 2 + 6],
  });

  const pillWidth = tabWidth - 12;

  return (
    <View style={styles.wrapper} pointerEvents="box-none">
      <View style={styles.container} onLayout={onContainerLayout}>
        {/* Sliding orange pill */}
        <Animated.View
          style={[
            styles.pill,
            {
              width: pillWidth,
              transform: [{ translateX: pillTranslateX }],
            },
          ]}
        />

        {TABS.map((tab, index) => {
          const isActive = activeIndex === index;
          const { Icon, label, key } = tab;

          return (
            <Pressable
              key={key}
              style={styles.tab}
              onPress={() => {
                if (!isActive) {
                  navigation.navigate(key);
                }
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={label}
            >
              <Icon
                size={22}
                color={isActive ? "#FFFFFF" : INACTIVE_COLOR}
                fill={isActive ? "#FFFFFF" : "transparent"}
              />
              {isActive && (
                <Text style={styles.label} numberOfLines={1}>
                  {label}
                </Text>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingBottom: 24, // adjust for home indicator
    paddingHorizontal: 16,
    zIndex: 100,
  },
  container: {
    flexDirection: "row",
    height: 62,
    borderRadius: 100,
    borderWidth: 1,
    borderColor: BAR_BORDER,
    backgroundColor: BAR_BG,
    overflow: "hidden",
  },
  pill: {
    position: "absolute",
    top: 6,
    bottom: 6,
    borderRadius: 100,
    backgroundColor: ACTIVE_COLOR,
  },
  tab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    zIndex: 2,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#FFFFFF",
  },
});