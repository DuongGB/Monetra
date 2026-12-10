import { useState } from 'react';
import {
  ActionSheetIOS,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Icon, useColors } from './ui';

interface Choice {
  label: string;
  onPress: () => void;
  destructive?: boolean;
  selected?: boolean;
}

interface ChoiceSheet {
  title: string;
  message?: string;
  options: Choice[];
}

export function useChoiceSheet() {
  const colors = useColors();
  const [current, setCurrent] = useState<ChoiceSheet | null>(null);
  const close = () => setCurrent(null);

  function open(sheet: ChoiceSheet) {
    if (Platform.OS === 'ios') {
      const destructive = sheet.options.findIndex((option) => option.destructive);
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title: sheet.title,
          message: sheet.message,
          options: ['Hủy', ...sheet.options.map((option) => option.label)],
          cancelButtonIndex: 0,
          destructiveButtonIndex: destructive < 0 ? undefined : destructive + 1,
          userInterfaceStyle: colors.dark ? 'dark' : 'light',
        },
        (index) => sheet.options[index - 1]?.onPress(),
      );
      return;
    }
    setCurrent(sheet);
  }

  const dialog = current && (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <View style={styles.overlay}>
        <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={close} />
        <View accessibilityViewIsModal style={[styles.panel, { backgroundColor: colors.surface }]}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
            {current.title}
          </Text>
          {current.message && (
            <Text style={[styles.message, { color: colors.muted }]}>{current.message}</Text>
          )}
          <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
            {current.options.map((option, index) => (
              <Pressable
                key={index}
                accessibilityRole="button"
                accessibilityState={{ selected: option.selected }}
                onPress={() => {
                  close();
                  option.onPress();
                }}
                style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.subtle }]}
              >
                <Text
                  style={[
                    styles.option,
                    { color: option.destructive ? colors.error : colors.text },
                  ]}
                >
                  {option.label}
                </Text>
                {option.selected && <Icon name="checkmark" color={colors.accent} />}
              </Pressable>
            ))}
          </ScrollView>
          <Pressable accessibilityRole="button" onPress={close} style={styles.cancel}>
            <Text style={{ color: colors.accent, fontSize: 16, fontWeight: '700' }}>Hủy</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );

  return { open, dialog };
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: '#0008',
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panel: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '88%',
    borderRadius: 24,
    overflow: 'hidden',
    paddingVertical: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    paddingHorizontal: 20,
    paddingTop: 7,
    paddingBottom: 8,
  },
  message: { fontSize: 15, paddingHorizontal: 20, paddingBottom: 8 },
  list: { flexGrow: 0, flexShrink: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 9,
  },
  option: { flex: 1, fontSize: 16 },
  cancel: { alignSelf: 'flex-end', minHeight: 48, paddingHorizontal: 20, justifyContent: 'center' },
});
