/**
 * ConfirmDialog.tsx: TAMPILAN DIALOG KONFIRMASI DAN PESAN
 *
 * ConfirmHost dipasang SEKALI di app/_layout.tsx. Dialog dipanggil dari mana saja dengan:
 *   confirmDialog({ title, message, onConfirm })   -> dua tombol (Batal / Hapus)
 *   alertDialog(title, message)                    -> satu tombol (OK)
 */

import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { closeDialog, DialogOptions, subscribeDialog } from '../lib/dialog';
import { useLocked } from '../lib/lock';
import { Brut } from './ui';

// Diteruskan dari lib/dialog.ts supaya layar cukup mengimpor dari satu tempat:
//   import { confirmDialog, alertDialog } from '../components/ConfirmDialog';
export { alertDialog, confirmDialog } from '../lib/dialog';

// Menggambar dialog yang dipanggil lewat confirmDialog() / alertDialog() dari mana saja.
// Dipasang SEKALI di _layout.tsx
export function ConfirmHost() {
  const [opts, setOpts] = useState<DialogOptions | null>(null);
  // Isi dialog terakhir disimpan supaya kotak tidak tiba-tiba kosong saat animasi menghilang (fade).
  const last = useRef<DialogOptions | null>(null);

  useEffect(() => subscribeDialog(setOpts), []);

  // Dialog yang terbuka atau dipicu saat aplikasi terkunci langsung ditutup, supaya tidak tampil di atas layar kunci
  const locked = useLocked();
  useEffect(() => {
    if (locked && opts) closeDialog();
  }, [locked, opts]);

  if (opts) last.current = opts;
  const shown = last.current;

  // Batal: dipicu tombol Batal, ketukan di area gelap, atau tombol Back HP.
  // Dialog ditutup dulu, onCancel dijalankan 50 ms kemudian.
  const cancel = () => {
    const fn = opts?.onCancel;
    closeDialog();
    if (fn) setTimeout(fn, 50);
  };
  // Konfirmasi: dialog ditutup, lalu onConfirm dijalankan 50 ms kemudian.
  const confirm = () => {
    const fn = opts?.onConfirm;
    closeDialog();
    if (fn) setTimeout(fn, 50);
  };

  // danger = tombol konfirmasi merah muda dengan tulisan putih; selain itu kuning.
  // hasCancel = false untuk pesan satu tombol (alertDialog).
  const danger = (shown?.tone ?? 'danger') === 'danger';
  const hasCancel = shown?.cancelLabel !== null;

  return (
    // Modal = jendela di atas segalanya. Tidak ditampilkan saat aplikasi terkunci.
    <Modal visible={!!opts && !locked} transparent animationType="fade" onRequestClose={cancel}>
      <View style={s.overlay}>
        {/* Area gelap seluruh layar: mengetuk di luar kotak = Batal. */}
        <Pressable style={StyleSheet.absoluteFill} onPress={cancel} />
        {shown && (
          <Brut wrap={{ width: '100%' }} radius={10} style={s.card}>
            <Text style={s.title}>{shown.title}</Text>
            {shown.message ? <Text style={s.message}>{shown.message}</Text> : null}
            <View style={s.buttons}>
              {hasCancel && (
                <Brut wrap={{ flex: 1 }} bg="#FAFAFA" radius={6} style={s.btn} onPress={cancel}>
                  <Text style={s.btnText}>{shown.cancelLabel ?? 'Batal'}</Text>
                </Brut>
              )}
              <Brut wrap={{ flex: 1 }} bg={danger ? '#F0457A' : '#FFD166'} radius={6} style={s.btn} onPress={confirm}>
                <Text style={[s.btnText, danger && { color: '#fff' }]}>{shown.confirmLabel ?? 'Hapus'}</Text>
              </Brut>
            </View>
          </Brut>
        )}
      </View>
    </Modal>
  );
}

// GAYA dialog.
const s = StyleSheet.create({
  // overlay = latar gelap (angka terakhir 0.55 = tingkat gelapnya, 0 sampai 1).
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', paddingHorizontal: 32 },
  // card = isi kotak dialog (padding = ruang dalam).
  card: { padding: 24 },
  title: { fontSize: 22, fontWeight: '800', color: '#111', textAlign: 'center' },
  message: { fontSize: 16, color: '#4B5563', textAlign: 'center', marginTop: 8, lineHeight: 24 },
  buttons: { flexDirection: 'row', gap: 16, marginTop: 24 },
  btn: { paddingVertical: 16, alignItems: 'center' },
  btnText: { fontSize: 17, fontWeight: '800', color: '#111' },
});
