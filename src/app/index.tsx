/**
 * app/index.tsx: MENU UTAMA APLIKASI
 *
 * Halaman pertama setelah layar kunci. Mau menambah fitur baru? Tambahkan kartu baru di sini
 * dan buat file halamannya di folder src/app.
 */

import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { BackHandler, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { alertDialog, confirmDialog } from '../components/ConfirmDialog';

// Halaman menu utama (rute "/"). Menampilkan pilihan fitur; saat ini Simpan Link dan Stok Bulanan (belum dibuat).
export default function Home() {
  const router = useRouter();

  // Tombol Back di beranda meminta konfirmasi sebelum keluar aplikasi
  useFocusEffect(
    useCallback(() => {
      const onBackPress = () => {
        confirmDialog({
          title: 'Keluar Aplikasi',
          message: 'Apakah kamu yakin ingin keluar dari E-Pocket?',
          confirmLabel: 'Keluar',
          tone: 'primary',
          onConfirm: () => BackHandler.exitApp(),
        });
        return true;
      };

      const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);

      return () => subscription.remove();
    }, [])
  );

  return (
    <View style={styles.container}>
      <Text style={styles.title}>E-Pocket</Text>
      <Text style={styles.subtitle}>Mau buka yang mana?</Text>

      {/* Kartu menu 1: Simpan Link -> membuka halaman /links (beranda simpan link). backgroundColor = warna kartu. */}
      <TouchableOpacity
        style={[styles.card, { backgroundColor: '#DBEAFE' }]}
        onPress={() => router.push('/links')}
      >
        <Text style={styles.cardTitle}>🔖 Simpan Link</Text>
        <Text style={styles.cardDesc}>Kumpulkan link penting dalam koleksi</Text>
      </TouchableOpacity>

      {/* Kartu menu 2: Stok Bulanan -> belum ada, menampilkan dialog "Segera hadir".
         Saat fiturnya dibuat, ganti onPress dengan router.push('/nama-halaman'). */}
      <TouchableOpacity
        style={[styles.card, { backgroundColor: '#DCFCE7' }]}
        onPress={() => alertDialog('Segera hadir', 'Fitur Stok Bulanan kita buat berikutnya')}
      >
        <Text style={styles.cardTitle}>🛒 Stok Bulanan</Text>
        <Text style={styles.cardDesc}>Pengingat belanja dan riwayat harga</Text>
      </TouchableOpacity>
    </View>
  );
}

// GAYA menu utama (ukuran huruf, jarak, kelengkungan kartu).
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF', padding: 24, justifyContent: 'center' },
  title: { fontSize: 32, fontWeight: '700', color: '#1F2937' },
  subtitle: { fontSize: 16, color: '#6B7280', marginBottom: 28, marginTop: 4 },
  card: { borderRadius: 20, padding: 24, marginBottom: 16 },
  cardTitle: { fontSize: 20, fontWeight: '700', color: '#1F2937' },
  cardDesc: { fontSize: 14, color: '#4B5563', marginTop: 6 },
});
