import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import type { MobileColors } from './theme';

export function Feedback({
  text,
  colors,
  loading = false,
  onRetry,
}: {
  text: string;
  colors: MobileColors;
  loading?: boolean;
  onRetry?: () => void;
}) {
  return (
    <View style={[styles.feedback, { backgroundColor: colors.background }]}>
      {loading && <ActivityIndicator color={colors.primary} />}
      <Text
        accessibilityRole={loading ? undefined : 'alert'}
        accessibilityLiveRegion="polite"
        style={[styles.message, { color: colors.text }]}
      >
        {text}
      </Text>
      {onRetry && (
        <Pressable
          accessibilityRole="button"
          onPress={onRetry}
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 },
          ]}
        >
          <Text style={[styles.buttonLabel, { color: colors.onPrimary }]}>Thử lại</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  feedback: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  message: { fontSize: 16, lineHeight: 24, textAlign: 'center' },
  button: { minHeight: 48, justifyContent: 'center', borderRadius: 12, paddingHorizontal: 20 },
  buttonLabel: { fontSize: 16, fontWeight: '600' },
});
