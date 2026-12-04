import { Stack } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, StyleSheet, View } from 'react-native';
import LockScreen from '../components/LockScreen';
import { UndoHost } from '../components/ui';
import { ConfirmHost } from '../components/ConfirmDialog';
import { setLockedState } from '../lib/lock';

const LOCK_AFTER_MS = 60 * 1000; // 1 menit

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const [hasPassword, setHasPassword] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const leftAt = useRef<number | null>(null);

  useEffect(() => {
    SecureStore.getItemAsync('pw_hash').then((v) => {
      setHasPassword(!!v);
      setReady(true);
    });
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        if (leftAt.current !== null && Date.now() - leftAt.current >= LOCK_AFTER_MS) {
          setUnlocked(false);
        }
        leftAt.current = null;
      } else if (leftAt.current === null) {
        leftAt.current = Date.now();
      }
    });
    return () => sub.remove();
  }, []);

  // Beri tahu seluruh aplikasi (menu dan dialog) kalau sedang terkunci
  useEffect(() => {
    setLockedState(!unlocked);
  }, [unlocked]);

  // Saat terkunci, tombol Back keluar dari aplikasi (tidak membuka halaman di baliknya)
  useEffect(() => {
    if (unlocked) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      BackHandler.exitApp();
      return true;
    });
    return () => sub.remove();
  }, [unlocked]);

  if (!ready) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: '#FFFFFF' }}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }} />
      <UndoHost />
      <ConfirmHost />
      {!unlocked && (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: '#FFFFFF' }]}>
          <LockScreen
            hasPassword={hasPassword}
            onUnlock={() => {
              setHasPassword(true);
              setUnlocked(true);
            }}
          />
        </View>
      )}
    </View>
  );
}