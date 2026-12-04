import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { closeDialog, DialogOptions, subscribeDialog } from '../lib/dialog';
import { useLocked } from '../lib/lock';
import { Brut } from './ui';

export { alertDialog, confirmDialog } from '../lib/dialog';

// Dipasang SEKALI di _layout.tsx
export function ConfirmHost() {
  const [opts, setOpts] = useState<DialogOptions | null>(null);
  const last = useRef<DialogOptions | null>(null);

  useEffect(() => subscribeDialog(setOpts), []);

  // Dialog yang sedang terbuka ditutup saat aplikasi terkunci, supaya tidak tampil di atas layar kunci
  const locked = useLocked();
  useEffect(() => {
    if (locked) closeDialog();
  }, [locked]);

  if (opts) last.current = opts;
  const shown = last.current;

  const cancel = () => {
    const fn = opts?.onCancel;
    closeDialog();
    if (fn) setTimeout(fn, 50);
  };
  const confirm = () => {
    const fn = opts?.onConfirm;
    closeDialog();
    if (fn) setTimeout(fn, 50);
  };

  const danger = (shown?.tone ?? 'danger') === 'danger';
  const hasCancel = shown?.cancelLabel !== null;

  return (
    <Modal visible={!!opts} transparent animationType="fade" onRequestClose={cancel}>
      <View style={s.overlay}>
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

const s = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', paddingHorizontal: 32 },
  card: { padding: 24 },
  title: { fontSize: 22, fontWeight: '800', color: '#111', textAlign: 'center' },
  message: { fontSize: 16, color: '#4B5563', textAlign: 'center', marginTop: 8, lineHeight: 24 },
  buttons: { flexDirection: 'row', gap: 16, marginTop: 24 },
  btn: { paddingVertical: 16, alignItems: 'center' },
  btnText: { fontSize: 17, fontWeight: '800', color: '#111' },
});