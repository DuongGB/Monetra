import { useRef, useState, type ComponentRef } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSession } from '../src/session';
import { Button, Message, useColors } from '../src/ui';

export default function SignInScreen() {
  const { signIn } = useSession();
  const colors = useColors();
  const passwordField = useRef<ComponentRef<typeof TextInput>>(null);
  const submitting = useRef(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const ready = Boolean(email.trim() && password);

  async function submit() {
    if (!ready || submitting.current) return;
    submitting.current = true;
    setPending(true);
    setError(null);
    try {
      await signIn(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể đăng nhập.');
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  const input = [
    local.input,
    { backgroundColor: colors.surface, borderColor: colors.line, color: colors.text },
  ];
  return (
    <SafeAreaView style={[local.fill, { backgroundColor: colors.bg }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={local.fill}
      >
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={local.content}>
          <View style={local.brand}>
            <Image
              source={require('../../../src/app/icon.png')}
              style={local.logo}
              accessible={false}
            />
            <Text style={[local.wordmark, { color: colors.accent }]}>Monetra</Text>
          </View>
          <Text accessibilityRole="header" style={[local.title, { color: colors.text }]}>
            Đăng nhập
          </Text>
          <View style={local.form}>
            <Text style={[local.label, { color: colors.text }]}>Email</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="username"
              returnKeyType="next"
              onSubmitEditing={() => passwordField.current?.focus()}
              accessibilityLabel="Email"
              style={input}
            />
            <Text style={[local.label, { color: colors.text }]}>Mật khẩu</Text>
            <TextInput
              ref={passwordField}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={() => void submit()}
              accessibilityLabel="Mật khẩu"
              style={input}
            />
            {error && <Message text={error} />}
            <Button
              label="Đăng nhập"
              disabled={!ready}
              busy={pending}
              onPress={() => void submit()}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const local = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 36 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 18 },
  logo: { width: 32, height: 32, borderRadius: 8 },
  wordmark: { fontSize: 23, fontWeight: '700' },
  title: { fontSize: 35, fontWeight: '700', letterSpacing: -0.7, marginBottom: 24 },
  form: { gap: 11 },
  label: { fontSize: 15, fontWeight: '600' },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 9,
    fontSize: 17,
  },
});
