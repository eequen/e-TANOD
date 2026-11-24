import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CollapsingHeader } from "../components/CollapsingHeader";
import { Txt } from "../components/Txt";
import { RootStackParamList } from "../navigation/types";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "BulletinDetail">;

/** Device-local reading size for bulletin messages (Notes-style reader). */
const TEXT_SIZE_KEY = "etanod.bulletinTextSize";
const DEFAULT_TEXT_SIZE = 15;
const MIN_TEXT_SIZE = 12;
const MAX_TEXT_SIZE = 30;
const TEXT_SIZE_STEP = 2;

function kindTone(kind: string): { bg: string; fg: string } {
  if (kind === "Evacuate") return { bg: colors.red, fg: colors.white };
  if (kind === "All clear") return { bg: colors.white, fg: colors.green };
  return { bg: colors.gold, fg: colors.maroonDark };
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString();
}

export default function BulletinDetailScreen({ route, navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { item } = route.params;
  const tone = kindTone(item.kind);
  const [fontSize, setFontSize] = useState(DEFAULT_TEXT_SIZE);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(TEXT_SIZE_KEY)
      .then((saved) => {
        const value = saved ? Number(saved) : NaN;
        if (active && Number.isFinite(value)) {
          setFontSize(Math.min(MAX_TEXT_SIZE, Math.max(MIN_TEXT_SIZE, value)));
        }
      })
      .catch(() => {
        /* keep default */
      });
    return () => {
      active = false;
    };
  }, []);

  const changeSize = (delta: number) => {
    setFontSize((current) => {
      const next = Math.min(MAX_TEXT_SIZE, Math.max(MIN_TEXT_SIZE, current + delta));
      AsyncStorage.setItem(TEXT_SIZE_KEY, String(next)).catch(() => {
        /* device-only preference */
      });
      return next;
    });
  };

  const atMin = fontSize <= MIN_TEXT_SIZE;
  const atMax = fontSize >= MAX_TEXT_SIZE;

  return (
    <View style={styles.screen}>
      <CollapsingHeader
        eyebrow="BARANGAY BULLETINS"
        title="Bulletin"
        subtitle={item.kind}
        onBack={() => navigation.goBack()}
        centerHeaderContent
        contentStyle={{ paddingHorizontal: 17, paddingBottom: 110 + insets.bottom }}
      >
        <View style={styles.noteCard}>
          <View style={styles.metaRow}>
            <View style={[styles.kindPill, { backgroundColor: tone.bg }]}>
              <Txt size={10} weight="bold" color={tone.fg}>
                {item.kind.toUpperCase()}
              </Txt>
            </View>
            <Txt size={11} color={colors.muted}>
              {formatDate(item.sentAt ?? item.createdAt)}
            </Txt>
          </View>

          <Txt size={24} weight="bold" color={colors.text} style={styles.title}>
            {item.title}
          </Txt>

          {item.zoneName ? (
            <Txt size={12} weight="bold" color={colors.maroon}>
              For Purok {item.zoneName} only
            </Txt>
          ) : null}

          <View style={styles.divider} />

          <Txt size={fontSize} color={colors.text} style={[styles.message, { lineHeight: Math.round(fontSize * 1.55) }]}>
            {item.message}
          </Txt>
        </View>
      </CollapsingHeader>

      {/* Text size controls */}
      <View
        pointerEvents="box-none"
        style={[styles.zoomBarWrap, { bottom: Math.max(insets.bottom, 16) + 12 }]}
      >
        <View style={styles.zoomBar}>
          <Pressable
            onPress={() => changeSize(-TEXT_SIZE_STEP)}
            disabled={atMin}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Decrease text size"
            style={({ pressed }) => [styles.zoomButton, pressed && styles.zoomPressed, atMin && styles.zoomDisabled]}
          >
            <Txt size={15} weight="bold" color={colors.text}>A−</Txt>
          </Pressable>
          <View style={styles.zoomDivider} />
          <Txt size={11} weight="semibold" color={colors.muted} style={styles.zoomValue}>
            {fontSize}
          </Txt>
          <View style={styles.zoomDivider} />
          <Pressable
            onPress={() => changeSize(TEXT_SIZE_STEP)}
            disabled={atMax}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Increase text size"
            style={({ pressed }) => [styles.zoomButton, pressed && styles.zoomPressed, atMax && styles.zoomDisabled]}
          >
            <Txt size={15} weight="bold" color={colors.text}>A+</Txt>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  noteCard: {
    gap: 12,
    padding: 18,
    borderRadius: 16,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: "#1F140F",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  kindPill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderColor: colors.border },
  title: { lineHeight: 31 },
  divider: { height: 1, backgroundColor: colors.border },
  message: { color: colors.text },

  zoomBarWrap: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  zoomBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 6,
    shadowColor: "#1F140F",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 5,
  },
  zoomButton: {
    minWidth: 52,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
  },
  zoomPressed: { backgroundColor: colors.surface },
  zoomDisabled: { opacity: 0.35 },
  zoomValue: { minWidth: 34, textAlign: "center" },
  zoomDivider: { width: 1, height: 22, backgroundColor: colors.border },
});
