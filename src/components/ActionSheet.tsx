import { Ionicons } from '@expo/vector-icons';
import { useRef } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ACTION_COLORS, IconName } from '../lib/theme';
import { Sheet } from './ui';

export type SheetAction = {
  icon: IconName;
  label: string;
  onPress: () => void;
  tone?: keyof typeof ACTION_COLORS; // open | edit | share | pin | danger
};

export default function ActionSheet({
  visible, title, actions, onClose,
}: { visible: boolean; title: string; actions: SheetAction[]; onClose: () => void }) {
  // Simpan isi terakhir supaya tidak kosong saat menu sedang menutup
  const last = useRef({ title, actions });
  if (visible) last.current = { title, actions };
  const shown = last.current;

  return (
    <Sheet visible={visible} onClose={onClose}>
      <Text style={s.title} numberOfLines={1}>{shown.title}</Text>
      <View style={s.row}>
        {shown.actions.map((a) => (
          <TouchableOpacity
            key={a.label}
            style={s.item}
            activeOpacity={0.8}
            onPress={() => {
              onClose();
              setTimeout(a.onPress, 250);
            }}
          >
            <View style={[s.circle, { backgroundColor: ACTION_COLORS[a.tone ?? 'edit'] }]}>
              <Ionicons name={a.icon} size={28} color="#111" />
            </View>
            <Text style={s.label}>{a.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </Sheet>
  );
}

const s = StyleSheet.create({
  title: { fontSize: 20, fontWeight: '800', color: '#111', textAlign: 'center', marginBottom: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 20 },
  item: { alignItems: 'center', flex: 1 },
  circle: {
    width: 72, height: 72, borderRadius: 36, borderWidth: 2.5, borderColor: '#111',
    alignItems: 'center', justifyContent: 'center', marginBottom: 10,
  },
  label: { fontSize: 15, fontWeight: '700', color: '#111' },
});