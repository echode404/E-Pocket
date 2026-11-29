// konfirmasi keluar aplikasi!
import { useCallback } from 'react';
import { Alert, BackHandler } from 'react-native';

import { useFocusEffect, useRouter } from 'expo-router';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export default function Home() {

  const router = useRouter();

      useFocusEffect(
    useCallback(() => {
      const onBackPress = () => {
        Alert.alert(
          'Keluar Aplikasi',
          'Apakah kamu yakin ingin keluar dari E-Pocket?',
          [
            { text: 'Batal', style: 'cancel', onPress: () => {} },
            { 
              text: 'Keluar', 
              style: 'destructive', 
              onPress: () => BackHandler.exitApp() 
            },
          ]
        );
        return true; 
      };

      // PERUBAHAN DI SINI: Simpan listener ke dalam variabel
      const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);

      // PERUBAHAN DI SINI: Gunakan subscription.remove()
      return () => subscription.remove();
    }, [])
  );

  return (
    <View style={styles.container}>
      <Text style={styles.title}>E-Pocket</Text>
      <Text style={styles.subtitle}>Mau buka yang mana?</Text>

      <TouchableOpacity
        style={[styles.card, { backgroundColor: '#DBEAFE' }]}
        onPress={() => router.push('/links')}
      >
        <Text style={styles.cardTitle}>🔖 Simpan Link</Text>
        <Text style={styles.cardDesc}>Kumpulkan link penting dalam koleksi</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.card, { backgroundColor: '#DCFCE7' }]}
        onPress={() => Alert.alert('Segera hadir', 'Fitur Stok Bulanan kita buat berikutnya')}
      >
        <Text style={styles.cardTitle}>🛒 Stok Bulanan</Text>
        <Text style={styles.cardDesc}>Pengingat belanja dan riwayat harga</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF', padding: 24, justifyContent: 'center' },
  title: { fontSize: 32, fontWeight: '700', color: '#1F2937' },
  subtitle: { fontSize: 16, color: '#6B7280', marginBottom: 28, marginTop: 4 },
  card: { borderRadius: 20, padding: 24, marginBottom: 16 },
  cardTitle: { fontSize: 20, fontWeight: '700', color: '#1F2937' },
  cardDesc: { fontSize: 14, color: '#4B5563', marginTop: 6 },
});