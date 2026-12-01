import { Ionicons } from '@expo/vector-icons';
import { ReactNode, useEffect, useRef, useState } from 'react';
import {
  Animated, Dimensions, Modal, Pressable, ScrollView, StyleProp, StyleSheet, Text, TextInput,
  TouchableOpacity, useWindowDimensions, View, ViewStyle,
} from 'react-native';
import { clearUndo, Collection, Data, restoreData, showUndo, subscribeUndo, UndoItem, Updater } from '../lib/store';
import { COLLECTION_COLORS, COLLECTION_ICONS, DEFAULT_ICON, IconName, normalizeIcon } from '../lib/theme';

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

// Ikon koleksi: ikon garis hitam (emoji lama otomatis diubah)
export function CollectionIcon({ icon, size = 24 }: { icon: string; size?: number }) {
  return <Ionicons name={normalizeIcon(icon)} size={size} color="#111" />;
}

/* ---------- Menu dari bawah ---------- */
// Lapisan gelap menutupi SELURUH layar di belakang menu, jadi tidak ada putih yang bocor di sudut melengkung.
export function Sheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  const [mounted, setMounted] = useState(visible);
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setMounted(true);
      Animated.timing(anim, { toValue: 1, duration: 240, useNativeDriver: true }).start();
    } else {
      Animated.timing(anim, { toValue: 0, duration: 180, useNativeDriver: true }).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
  }, [visible]);

  if (!mounted) return null;

  const H = Dimensions.get('window').height;
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [H, 0] });

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.4)', opacity: anim }]}>
          <Pressable style={{ flex: 1 }} onPress={onClose} />
        </Animated.View>
        <Animated.View style={[s.sheet, { transform: [{ translateY }] }]}>{children}</Animated.View>
      </View>
    </Modal>
  );
}

export function MenuRow({
  icon, label, right, onPress, danger, hideArrow = false,
}: { icon: IconName; label: string; right?: string; onPress: () => void; danger?: boolean; hideArrow?: boolean }) {
  return (
    <TouchableOpacity onPress={onPress} style={s.row}>
      <Ionicons name={icon} size={24} color={danger ? '#DC2626' : '#111'} />
      <Text style={[s.rowText, danger && { color: '#DC2626' }]}>{label}</Text>
      {right ? <Text style={s.rowRight}>{right}</Text> : null}
      {!hideArrow && <Ionicons name="chevron-forward" size={20} color="#9CA3AF" style={{ marginLeft: 10 }} />}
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

  const currentCol = collections.find((c) => c.id === currentId);
  const otherCols = collections.filter((c) => c.id !== currentId);

  return (
    <Sheet visible={visible} onClose={onClose}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <Text style={s.sheetTitle}>{title}</Text>
        <TouchableOpacity onPress={onAddNew}>
          <Ionicons name="folder-open-outline" size={28} color="#111" />
        </TouchableOpacity>
      </View>

      <ScrollView style={{ maxHeight: 350 }}>
        {currentCol && (
          <View style={[s.row, { opacity: 0.5, backgroundColor: '#F9FAFB' }]}>
            <CollectionIcon icon={currentCol.icon} size={24} />
            <Text style={[s.rowText, { fontStyle: 'italic' }]}>{currentCol.name} (Saat ini)</Text>
          </View>
        )}

        {otherCols.map((c) => {
          const isSelected = selectedId === c.id;
          return (
            <TouchableOpacity
              key={c.id}
              style={[s.row, isSelected && { backgroundColor: '#FFD166', borderRadius: 8, borderBottomWidth: 0 }]}
              onPress={() => setSelectedId(c.id)}
            >
              <CollectionIcon icon={c.icon} size={24} />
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
          {selectedId ? `Pindahkan ke "${collections.find((c) => c.id === selectedId)?.name}"` : 'Pilih koleksi'}
        </Text>
      </Brut>
    </Sheet>
  );
}

/* ---------- Form koleksi (kotak warna + grid ikon) ---------- */

const COLS = 8;
const GAP = 8;

function CollectionEditor({
  visible, onClose, onSave, initial, title, submitLabel,
}: {
  visible: boolean;
  onClose: () => void;
  onSave: (c: Omit<Collection, 'id'>) => void;
  initial: Collection | null;
  title: string;
  submitLabel: string;
}) {
  const { width, height } = useWindowDimensions();
  const size = Math.floor((width - 45 - GAP * (COLS - 1)) / COLS);

  const [name, setName] = useState('');
  const [color, setColor] = useState(COLLECTION_COLORS[0]);
  const [icon, setIcon] = useState<string>(DEFAULT_ICON);

  useEffect(() => {
    if (!visible) return;
    setName(initial?.name ?? '');
    setColor(initial?.color ?? COLLECTION_COLORS[0]);
    setIcon(initial ? normalizeIcon(initial.icon) : DEFAULT_ICON);
  }, [visible, initial?.id]);

  const canSave = name.trim().length > 0;
  const save = () => {
    if (!canSave) return;
    onSave({ name: name.trim(), color, icon });
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose}>
      <View style={s.editorHead}>
        <Text style={s.sheetTitle}>{title}</Text>
        <Brut onPress={onClose} radius={10} style={s.closeBtn}>
          <Ionicons name="close" size={24} color="#111" />
        </Brut>
      </View>

      <ScrollView
        style={{ maxHeight: height * 0.62 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={s.lblRow}>
          <Text style={s.lbl}>NAMA</Text>
          <Text style={s.counter}>{name.length}/40</Text>
        </View>
        <TextInput
          style={s.input}
          placeholder="mis. Liburan, Inspirasi Desain..."
          placeholderTextColor="#9CA3AF"
          value={name}
          onChangeText={setName}
          maxLength={40}
        />

        <Text style={[s.lbl, { marginTop: 22, marginBottom: 10 }]}>WARNA</Text>
        <View style={s.grid}>
          {COLLECTION_COLORS.map((c) => {
            const on = color.toLowerCase() === c.toLowerCase();
            return (
              <TouchableOpacity
                key={c}
                activeOpacity={0.8}
                onPress={() => setColor(c)}
                style={{
                  width: size, height: size, backgroundColor: c, borderRadius: 8,
                  borderWidth: on ? 3 : 1.5, borderColor: '#111', alignItems: 'center', justifyContent: 'center',
                }}
              >
                {on && <Ionicons name="checkmark" size={22} color="#111" />}
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={[s.lbl, { marginTop: 22, marginBottom: 10 }]}>IKON</Text>
        <View style={s.grid}>
          {COLLECTION_ICONS.map((i) => {
            const on = icon === i;
            return (
              <TouchableOpacity
                key={i}
                activeOpacity={0.8}
                onPress={() => setIcon(i)}
                style={{
                  width: size, height: size, borderRadius: 8, backgroundColor: on ? color : '#FAFAFA',
                  borderWidth: on ? 3 : 1.5, borderColor: '#111', alignItems: 'center', justifyContent: 'center',
                }}
              >
                <Ionicons name={i} size={Math.round(size * 0.55)} color="#111" />
              </TouchableOpacity>
            );
          })}
        </View>
        <View style={{ height: 8 }} />
      </ScrollView>

      <Brut
        onPress={save}
        bg={canSave ? '#FFD166' : '#EFEFEF'}
        wrap={{ marginTop: 16 }}
        style={{ padding: 15, alignItems: 'center' }}
      >
        <Text style={{ fontWeight: '800', fontSize: 16, color: canSave ? '#111' : '#9CA3AF' }}>{submitLabel}</Text>
      </Brut>
    </Sheet>
  );
}

export function CollectionForm({
  visible, onClose, onSave,
}: { visible: boolean; onClose: () => void; onSave: (c: Omit<Collection, 'id'>) => void }) {
  return (
    <CollectionEditor
      visible={visible}
      onClose={onClose}
      onSave={onSave}
      initial={null}
      title="Tambah koleksi baru"
      submitLabel="Buat koleksi"
    />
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
  return (
    <CollectionEditor
      visible={visible}
      onClose={onClose}
      onSave={onSave}
      initial={initialData}
      title="Edit koleksi"
      submitLabel="Perbarui koleksi"
    />
  );
}

/* ---------- Urungkan (undo) ---------- */

// Dipanggil seperti biasa: const { run } = useUndo(update);
export function useUndo(_update?: Updater) {
  const run = (message: string, snapshot: Data, action: () => void) => {
    action();
    showUndo(message, snapshot);
  };
  return { run, bar: null };
}

// Bar "URUNGKAN": dipasang sekali di _layout.tsx
export function UndoHost() {
  const [item, setItem] = useState<UndoItem | null>(null);

  useEffect(() => subscribeUndo(setItem), []);

  if (!item) return null;

  const doUndo = async () => {
    await restoreData(item.snapshot);
    clearUndo();
  };

  return (
    <View style={s.undoBar}>
      <Text style={s.undoText} numberOfLines={1}>{item.message}</Text>
      <TouchableOpacity onPress={doUndo} style={s.undoBtn}>
        <Text style={s.undoBtnText}>URUNGKAN</Text>
      </TouchableOpacity>
    </View>
  );
}

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmText = 'Hapus',
  cancelText = 'Batal',
  onConfirm,
  onCancel,
  isDanger = true,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm: () => void;
  onCancel: () => void;
  isDanger?: boolean;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' }} onPress={onCancel}>
        
        <Pressable style={{ width: '85%', maxWidth: 400 }} onPress={(e) => e.stopPropagation()}>
          <Brut style={{ padding: 24 }}>
            {/* Title di tengah */}
            <Text style={{ fontSize: 20, fontWeight: '800', color: '#111', marginBottom: 12, textAlign: 'center' }}>{title}</Text>
            
            {/* Message di tengah */}
            <Text style={{ fontSize: 15, color: '#4B5563', lineHeight: 22, marginBottom: 24, textAlign: 'center' }}>{message}</Text>
            
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Brut onPress={onCancel} style={{ flex: 1, padding: 14, alignItems: 'center' }}>
                <Text style={{ fontWeight: '800', fontSize: 15, color: '#111' }}>{cancelText}</Text>
              </Brut>
              <Brut 
                onPress={onConfirm} 
                bg={isDanger ? '#FF9A9A' : '#FFD166'} 
                style={{ flex: 1, padding: 14, alignItems: 'center' }}
              >
                <Text style={{ fontWeight: '800', fontSize: 15, color: '#111' }}>{confirmText}</Text>
              </Brut>
            </View>
          </Brut>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const s = StyleSheet.create({
  // Garis hitam hanya di atas dan kedua sisi; bagian bawah rata dengan tepi layar
  sheet: {
    backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28,
    borderTopWidth: 2.5, borderLeftWidth: 2.5, borderRightWidth: 2.5, borderColor: '#111',
    paddingHorizontal: 20, paddingTop: 20, paddingBottom: 32,
  },
  sheetTitle: { fontSize: 20, fontWeight: '800', color: '#111', marginBottom: 12 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    paddingVertical: 16, borderBottomWidth: 2, borderBottomColor: '#111',
  },
  rowText: { flex: 1, fontSize: 17, fontWeight: '600', color: '#111' },
  rowRight: { color: '#6B7280', fontSize: 14 },

  editorHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  closeBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  lblRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  lbl: { fontSize: 13, fontWeight: '800', color: '#111' },
  counter: { fontSize: 13, color: '#9CA3AF' },
  input: {
    borderWidth: 2, borderColor: '#111', borderRadius: 12,
    padding: 14, fontSize: 16, backgroundColor: '#FAFAFA', color: '#111',
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },

  undoBar: {
    position: 'absolute', left: 16, right: 16, bottom: 24, flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#111', borderRadius: 14, paddingVertical: 12, paddingLeft: 16, paddingRight: 8,
  },
  undoText: { flex: 1, color: '#fff', fontWeight: '600', fontSize: 14 },
  undoBtn: { backgroundColor: '#FFD166', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 },
  undoBtnText: { fontWeight: '800', color: '#111', fontSize: 13 },
});