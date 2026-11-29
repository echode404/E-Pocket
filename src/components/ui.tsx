import { Ionicons } from '@expo/vector-icons';
import { ReactNode, useEffect, useRef, useState } from 'react';
import {
  Modal, Pressable, ScrollView,
  StyleProp,
  StyleSheet,
  Text, TextInput, TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { Collection, Data, Updater } from '../lib/store';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

type BrutProps = {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  wrap?: StyleProp<ViewStyle>;
  onPress?: () => void;
  onLongPress?: () => void;
  bg?: string;
  radius?: number;
};

export function Brut({ children, style, wrap, onPress, onLongPress, bg = '#fff', radius = 16 }: BrutProps) {
  const Wrapper: any = onPress || onLongPress ? TouchableOpacity : View;
  return (
    <Wrapper
      onPress={onPress}
      onLongPress={onLongPress}
      activeOpacity={0.85}
      style={[{ paddingRight: 5, paddingBottom: 5 }, wrap]}
    >
      <View
        style={{
          position: 'absolute', left: 5, top: 5, right: 0, bottom: 0,
          backgroundColor: '#111', borderRadius: radius,
        }}
      />
      <View
        style={[
          { backgroundColor: bg, borderWidth: 2.5, borderColor: '#111', borderRadius: radius, overflow: 'hidden' },
          style,
        ]}
      >
        {children}
      </View>
    </Wrapper>
  );
}

export function IconBtn({ name, onPress, bg = '#fff' }: { name: IconName; onPress: () => void; bg?: string }) {
  return (
    <Brut
      onPress={onPress}
      bg={bg}
      radius={12}
      style={{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center' }}
    >
      <Ionicons name={name} size={24} color="#111" />
    </Brut>
  );
}

export function Sheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' }} onPress={onClose} />
      <View style={s.sheet}>{children}</View>
    </Modal>
  );
}

export function MenuRow({
  icon, label, right, onPress, danger, hideArrow = false, // Tambahkan hideArrow
}: { icon: IconName; label: string; right?: string; onPress: () => void; danger?: boolean; hideArrow?: boolean }) {
  return (
    <TouchableOpacity onPress={onPress} style={s.row}>
      <Ionicons name={icon} size={24} color={danger ? '#DC2626' : '#111'} />
      <Text style={[s.rowText, danger && { color: '#DC2626' }]}>{label}</Text>
      {right ? <Text style={s.rowRight}>{right}</Text> : null}
      
      {/* Hanya tampilkan panah jika hideArrow bernilai false */}
      {!hideArrow && (
        <Ionicons name="chevron-forward" size={20} color="#9CA3AF" style={{ marginLeft: 10 }} />
      )}
    </TouchableOpacity>
  );
}

export function CollectionPicker({
  visible, title, collections, currentId, onPick, onClose, onAddNew,
}: {
  visible: boolean; title: string; collections: Collection[]; currentId: string;
  onPick: (id: string) => void; onClose: () => void; onAddNew: () => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (visible) setSelectedId(null);
  }, [visible]);

  // Pisahkan folder saat ini dan folder lainnya
  const currentCol = collections.find(c => c.id === currentId);
  const otherCols = collections.filter(c => c.id !== currentId);

  return (
    <Sheet visible={visible} onClose={onClose}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <Text style={s.sheetTitle}>{title}</Text>
        <TouchableOpacity onPress={onAddNew}>
          <Ionicons name="folder-open-outline" size={28} color="#111" />
        </TouchableOpacity>
      </View>
      
      <ScrollView style={{ maxHeight: 350 }}>
        {/* 1. Tampilkan Folder Saat Ini di Paling Atas */}
        {currentCol && (
          <View style={[s.row, { opacity: 0.5, backgroundColor: '#F9FAFB' }]}>
            <Text style={{ fontSize: 22 }}>{currentCol.icon}</Text>
            <Text style={[s.rowText, { fontStyle: 'italic' }]}>
              {currentCol.name} (Saat ini)
            </Text>
          </View>
        )}

        {/* 2. Tampilkan Folder Lainnya */}
        {otherCols.map((c) => {
          const isSelected = selectedId === c.id;
          return (
            <TouchableOpacity 
              key={c.id} 
              style={[
                s.row, 
                isSelected && { backgroundColor: '#FFD166', borderRadius: 8, borderBottomWidth: 0 }
              ]} 
              onPress={() => setSelectedId(c.id)}
            >
              <Text style={{ fontSize: 22 }}>{c.icon}</Text>
              <Text style={s.rowText}>{c.name}</Text>
              {isSelected && <Ionicons name="checkmark-circle" size={24} color="#111" />}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <Brut 
        onPress={() => selectedId && onPick(selectedId)} 
        bg={selectedId ? '#FFD166' : '#E5E7EB'} 
        wrap={{ marginTop: 20 }} 
        style={{ padding: 14, alignItems: 'center' }}
      >
        <Text style={{ fontWeight: '800', fontSize: 16, color: selectedId ? '#111' : '#9CA3AF' }}>
          {selectedId ? `Pindahkan ke "${collections.find(c => c.id === selectedId)?.name}"` : 'Pilih koleksi'}
        </Text>
      </Brut>
    </Sheet>
  );
}

export function useUndo(update: Updater) {
  const [undo, setUndo] = useState<{ message: string; snapshot: Data } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  // action = penghapusan; snapshot = data sebelum dihapus
  const run = (message: string, snapshot: Data, action: () => void) => {
    action();
    setUndo({ message, snapshot });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setUndo(null), 6000);
  };

  const doUndo = () => {
    if (!undo) return;
    update(() => undo.snapshot);
    setUndo(null);
  };

  const bar = undo ? (
    <View style={s.undoBar}>
      <Text style={s.undoText} numberOfLines={1}>{undo.message}</Text>
      <TouchableOpacity onPress={doUndo} style={s.undoBtn}>
        <Text style={s.undoBtnText}>URUNGKAN</Text>
      </TouchableOpacity>
    </View>
  ) : null;

  return { run, bar };
}

const COLORS = ['#F97316', '#EF4444', '#EAB308', '#22C55E', '#06B6D4', '#3B82F6', '#8B5CF6', '#EC4899', '#9CA3AF'];
const ICONS = ['📁', '🛒', '⭐', '💼', '🎮', '🍜', '✈️', '📚', '🎵', '💡', '🏠', '💻'];

export function CollectionForm({
  visible, onClose, onSave,
}: { visible: boolean; onClose: () => void; onSave: (c: Omit<Collection, 'id'>) => void }) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(COLORS[0]);
  const [icon, setIcon] = useState(ICONS[0]);

  const save = () => {
    if (!name.trim()) return;
    onSave({ name: name.trim(), color, icon });
    setName('');
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose}>
      <Text style={s.sheetTitle}>Koleksi baru</Text>
      <TextInput style={s.input} placeholder="Nama koleksi" value={name} onChangeText={setName} />

      <Text style={s.label}>WARNA</Text>
      <View style={s.wrapRow}>
        {COLORS.map((c) => (
          <TouchableOpacity
            key={c}
            onPress={() => setColor(c)}
            style={[s.swatch, { backgroundColor: c }, color === c && s.selected]}
          />
        ))}
      </View>

      <Text style={s.label}>LOGO</Text>
      <View style={s.wrapRow}>
        {ICONS.map((i) => (
          <TouchableOpacity
            key={i}
            onPress={() => setIcon(i)}
            style={[s.iconCell, icon === i && s.selected]}
          >
            <Text style={{ fontSize: 22 }}>{i}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Brut onPress={save} bg="#FFD166" wrap={{ marginTop: 20 }} style={{ padding: 14, alignItems: 'center' }}>
        <Text style={{ fontWeight: '700', fontSize: 16, color: '#111' }}>Buat Koleksi</Text>
      </Brut>
    </Sheet>
  );
}

export function EditCollectionForm({
  visible, onClose, onSave, initialData,
}: { 
  visible: boolean; 
  onClose: () => void; 
  onSave: (c: Omit<Collection, 'id'>) => void;
  initialData: Collection | null;
}) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(COLORS[0]);
  const [icon, setIcon] = useState(ICONS[0]);

  // Isi data awal saat form dibuka
  useEffect(() => {
    if (initialData) {
      setName(initialData.name);
      setColor(initialData.color);
      setIcon(initialData.icon);
    }
  }, [initialData]);

  const save = () => {
    if (!name.trim()) return;
    onSave({ name: name.trim(), color, icon });
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <Text style={s.sheetTitle}>Edit Koleksi</Text>
        <TouchableOpacity onPress={onClose}>
          <Ionicons name="close" size={28} color="#111" />
        </TouchableOpacity>
      </View>
      
      <Text style={s.label}>NAMA</Text>
      <TextInput style={s.input} placeholder="Nama koleksi" value={name} onChangeText={setName} />

      <Text style={s.label}>WARNA</Text>
      <View style={s.wrapRow}>
        {COLORS.map((c) => (
          <TouchableOpacity
            key={c}
            onPress={() => setColor(c)}
            style={[s.swatch, { backgroundColor: c }, color === c && s.selected]}
          />
        ))}
      </View>

      <Text style={s.label}>IKON</Text>
      <View style={s.wrapRow}>
        {ICONS.map((i) => (
          <TouchableOpacity
            key={i}
            onPress={() => setIcon(i)}
            style={[s.iconCell, icon === i && s.selected]}
          >
            <Text style={{ fontSize: 22 }}>{i}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Brut onPress={save} bg="#FFD166" wrap={{ marginTop: 20 }} style={{ padding: 14, alignItems: 'center' }}>
        <Text style={{ fontWeight: '700', fontSize: 16, color: '#111' }}>Perbarui Koleksi</Text>
      </Brut>
    </Sheet>
  );
}

const s = StyleSheet.create({
  sheet: {
    backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28,
    borderWidth: 2.5, borderColor: '#111', padding: 20, paddingBottom: 36,
  },
  sheetTitle: { fontSize: 20, fontWeight: '800', color: '#111', marginBottom: 12 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    paddingVertical: 16, borderBottomWidth: 2, borderBottomColor: '#111',
  },
  rowText: { flex: 1, fontSize: 17, fontWeight: '600', color: '#111' },
  rowRight: { color: '#6B7280', fontSize: 14 },
  input: {
    borderWidth: 2, borderColor: '#111', borderRadius: 12,
    padding: 12, fontSize: 16, backgroundColor: '#FAFAFA',
  },
  label: { fontSize: 12, fontWeight: '800', color: '#111', marginTop: 18, marginBottom: 8 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  swatch: { width: 38, height: 38, borderRadius: 19, borderWidth: 2, borderColor: '#D1D5DB' },
  iconCell: {
    width: 46, height: 46, borderRadius: 12, borderWidth: 2, borderColor: '#D1D5DB',
    alignItems: 'center', justifyContent: 'center',
  },
  selected: { borderColor: '#111', borderWidth: 3 },
    undoBar: {
    position: 'absolute', left: 16, right: 16, bottom: 24, flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#111', borderRadius: 14, paddingVertical: 12, paddingLeft: 16, paddingRight: 8,
  },
  undoText: { flex: 1, color: '#fff', fontWeight: '600', fontSize: 14 },
  undoBtn: { backgroundColor: '#FFD166', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 },
  undoBtnText: { fontWeight: '800', color: '#111', fontSize: 13 },
});