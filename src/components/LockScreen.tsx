import { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';

type Props = { hasPassword: boolean; onUnlock: () => void };

// Setelah 5 kali salah, login dikunci sementara: 30 dtk, lalu berlipat ganda setiap salah lagi (maks. 15 menit).
// Hitungan disimpan di SecureStore, jadi menutup dan membuka aplikasi tidak mengulang dari nol.
const FREE_TRIES = 5;
const BASE_LOCK_MS = 30 * 1000;
const MAX_LOCK_MS = 15 * 60 * 1000;

async function readNumber(key: string) {
  const n = Number(await SecureStore.getItemAsync(key));
  return Number.isFinite(n) ? n : 0;
}

async function hashPassword(password: string, salt: string) {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, salt + password);
}

export default function LockScreen({ hasPassword, onUnlock }: Props) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [lockedUntil, setLockedUntil] = useState(0);
  const [now, setNow] = useState(Date.now());

  const remaining = Math.max(0, Math.ceil((lockedUntil - now) / 1000));
  const locked = remaining > 0;

  useEffect(() => {
    readNumber('pw_lock_until').then((t) => {
      setLockedUntil(t);
      setNow(Date.now());
    });
  }, []);

  // Hitung mundur setiap detik selama terkunci
  useEffect(() => {
    if (!locked) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [locked]);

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
    if (locked) return;
    const salt = await SecureStore.getItemAsync('pw_salt');
    const saved = await SecureStore.getItemAsync('pw_hash');
    if (!salt || !saved) return setError('Data password tidak ditemukan');
    const hash = await hashPassword(password, salt);
    if (hash === saved) {
      await SecureStore.deleteItemAsync('pw_fails');
      await SecureStore.deleteItemAsync('pw_lock_until');
      onUnlock();
      return;
    }

    const fails = (await readNumber('pw_fails')) + 1;
    await SecureStore.setItemAsync('pw_fails', String(fails));
    setPassword('');
    if (fails >= FREE_TRIES) {
      const wait = Math.min(BASE_LOCK_MS * 2 ** (fails - FREE_TRIES), MAX_LOCK_MS);
      const until = Date.now() + wait;
      await SecureStore.setItemAsync('pw_lock_until', String(until));
      setLockedUntil(until);
      setNow(Date.now());
      setError('Terlalu banyak percobaan salah');
    } else {
      setError(`Password salah (sisa ${FREE_TRIES - fails} percobaan)`);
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
        autoCapitalize="none"
        autoCorrect={false}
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

      {locked ? (
        <Text style={styles.error}>{`Terlalu banyak percobaan. Coba lagi dalam ${remaining} detik.`}</Text>
      ) : error ? (
        <Text style={styles.error}>{error}</Text>
      ) : null}

      <TouchableOpacity
        style={[styles.button, hasPassword && locked && styles.buttonDisabled]}
        disabled={hasPassword && locked}
        onPress={hasPassword ? handleLogin : handleCreate}
      >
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
  buttonDisabled: { backgroundColor: '#9CA3AF' },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
});