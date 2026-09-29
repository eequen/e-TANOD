import React from "react";
import { Pressable, StyleSheet, TextInput, TextInputProps, View } from "react-native";
import { Eye, EyeOff, LucideIcon } from "lucide-react-native";
import { colors, fonts } from "../theme";
import { Txt } from "./Txt";

interface Props extends TextInputProps {
  label: string;
  icon: LucideIcon;
  password?: boolean;
}

export function InputRow({ label, icon: Icon, password = false, style, ...inputProps }: Props) {
  const [visible, setVisible] = React.useState(false);
  return (
    <View style={styles.wrapper}>
      <Txt size={12} weight="semibold">{label}</Txt>
      <View style={styles.inputRow}>
        <Icon size={17} color={colors.maroon} />
        <TextInput
          {...inputProps}
          style={[styles.input, style]}
          placeholderTextColor={colors.muted}
          secureTextEntry={password && !visible}
        />
        {password && (
          <Pressable onPress={() => setVisible((current) => !current)} accessibilityRole="button" accessibilityLabel={visible ? "Hide password" : "Show password"}>
            {visible ? <EyeOff size={17} color={colors.maroon} /> : <Eye size={17} color={colors.maroon} />}
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 6 },
  inputRow: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderColor: colors.border, borderRadius: 9, paddingHorizontal: 12, backgroundColor: colors.white },
  input: { flex: 1, paddingVertical: 10, color: colors.text, fontFamily: fonts.regular, fontSize: 13 },
});