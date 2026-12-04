/**
 * app/_layout.tsx: PEMBUNGKUS SELURUH APLIKASI (Expo Router)
 *
 * Dibuka paling awal. Di sini diatur:
 *   - kunci password (layar kunci muncul saat dibuka dan setelah 1 menit di background)
 *   - bar URUNGKAN dan dialog yang berlaku untuk semua halaman
 *   - tombol Back HP saat terkunci (langsung keluar aplikasi)
 */

import { Stack } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, StyleSheet, View } from 'react-native';
import LockScreen from '../components/LockScreen';
import { UndoHost } from '../components/ui';
import { ConfirmHost } from '../components/ConfirmDialog';
import { setLockedState } from '../lib/lock';

// Lama aplikasi boleh ditinggal (di background) sebelum terkunci lagi. 60 * 1000 = 1 menit; ubah untuk batas lain.
const LOCK_AFTER_MS = 60 * 1000; // 1 menit

// RootLayout membungkus SEMUA halaman. Tugasnya: mengurus kunci password, memasang bar URUNGKAN dan dialog,
// lalu menampilkan halaman-halaman aplikasi.
export default function RootLayout() {
  // ready       : sudah selesai mengecek apakah password pernah dibuat
  // hasPassword : password sudah pernah dibuat (menentukan layar kunci: masukkan atau buat password)
  // unlocked    : aplikasi sedang terbuka (kuncinya sudah dimasukkan)
  // leftAt      : jam saat aplikasi ditinggalkan ke background (null = sedang aktif)
  const [ready, setReady] = useState(false);
  const [hasPassword, setHasPassword] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const leftAt = useRef<number | null>(null);

  // Saat aplikasi dibuka: cek apakah sudah ada password tersimpan.
  useEffect(() => {
    SecureStore.getItemAsync('pw_hash').then((v) => {
      setHasPassword(!!v);
      setReady(true);
    });
  }, []);

  // Memantau aplikasi masuk/keluar background.
  // Kembali aktif setelah >= LOCK_AFTER_MS di background -> terkunci lagi (unlocked = false).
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

  // Selama belum siap, tampilkan putaran loading.
  if (!ready) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: '#FFFFFF' }}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    // Susunan dari bawah ke atas: halaman-halaman (Stack), bar URUNGKAN, dialog, dan layar kunci paling atas.
    <View style={{ flex: 1 }}>
      <StatusBar style="dark" />
      {/* Halaman-halaman aplikasi (index, links, search, collection/[id], link/[id]) otomatis dibaca dari folder src/app. */}
      <Stack screenOptions={{ headerShown: false }} />
      {/* Bar URUNGKAN (dipasang sekali di sini, dipakai semua layar). */}
      <UndoHost />
      {/* Dialog konfirmasi/pesan (dipasang sekali di sini, dipakai semua layar). */}
      <ConfirmHost />
      {/* Layar kunci: menutupi seluruh aplikasi selama belum dibuka. */}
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
