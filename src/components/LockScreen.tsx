import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';

type Props = { hasPassword: boolean; onUnlock: () => void };

async function hashPassword(password: string, salt: string) {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, salt + password);
}

export default function LockScreen({ hasPassword, onUnlock }: Props) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');

  const handleCreate = async () => {
    if (password.length < 6) return setError('Password minimal 6 karakter');
    if (password !== confirm) return setError('Konfirmasi password tidak sama');
    const salt = Crypto.randomUUID();
    const hash = await hashPassword(password, salt);
    await SecureStore.setItemAsync('pw_salt', salt);
    await SecureStore.setItemAsync('pw_hash', hash);
    onUnlock();
  };

  const handleLogin = async () => {
    const salt = await SecureStore.getItemAsync('pw_salt');
    const saved = await SecureStore.getItemAsync('pw_hash');
    if (!salt || !saved) return setError('Data password tidak ditemukan');
    const hash = await hashPassword(password, salt);
    if (hash === saved) {
      onUnlock();
    } else {
      setError('Password salah');
      setPassword('');
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>E-Pocket</Text>
      <Text style={styles.subtitle}>
        {hasPassword ? 'Masukkan password' : 'Buat password pertamamu'}
      </Text>

      <TextInput
        style={styles.input}
        placeholder="Password"
        secureTextEntry
        value={password}
        onChangeText={(t) => { setPassword(t); setError(''); }}
      />
      {!hasPassword && (
        <TextInput
          style={styles.input}
          placeholder="Ulangi password"
          secureTextEntry
          value={confirm}
          onChangeText={(t) => { setConfirm(t); setError(''); }}
        />
      )}

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <TouchableOpacity style={styles.button} onPress={hasPassword ? handleLogin : handleCreate}>
        <Text style={styles.buttonText}>{hasPassword ? 'Masuk' : 'Simpan & Masuk'}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF', justifyContent: 'center', padding: 32 },
  title: { fontSize: 32, fontWeight: '700', color: '#1F2937', textAlign: 'center' },
  subtitle: { fontSize: 16, color: '#6B7280', textAlign: 'center', marginBottom: 32, marginTop: 8 },
  input: {
    borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12,
    padding: 14, fontSize: 16, marginBottom: 12, backgroundColor: '#F9FAFB',
  },
  error: { color: '#DC2626', marginBottom: 12, textAlign: 'center' },
  button: { backgroundColor: '#2563EB', borderRadius: 12, padding: 16, alignItems: 'center', marginTop: 8 },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
});