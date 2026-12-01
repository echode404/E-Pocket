import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Keyboard,
  Linking,
  ScrollView,
  Share,
  StyleSheet,
  Text, TextInput, TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import TagPicker from '../../components/TagPicker';
import { Brut, CollectionForm, CollectionIcon, CollectionPicker, ConfirmDialog, IconBtn, useUndo } from '../../components/ui';
import { fetchMetadata } from '../../lib/links';
import { addTagTo, Collection, host, LinkItem, listTags, removeTagEverywhere, useData } from '../../lib/store';

export default function LinkDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { data, update } = useData();
  const { run } = useUndo(update);
  const link = data.links.find((l) => l.id === id);
  const col = data.collections.find((c) => c.id === link?.collectionId);

  // --- STATE ---

  const [colFormOpen, setColFormOpen] = useState(false);

  const [editTitleMode, setEditTitleMode] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');

  const [formNote, setFormNote] = useState('');
  const [formTags, setFormTags] = useState<string[]>([]);
  
  // State untuk melacak kondisi form catatan
  const [noteFocused, setNoteFocused] = useState(false);
  const [noteChanged, setNoteChanged] = useState(false);
  
  const [tagOpen, setTagOpen] = useState(false);
  const [tagDraft, setTagDraft] = useState('');
  const [moveOpen, setMoveOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tagPickerOpen, setTagPickerOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  
  const noteInputRef = useRef<TextInput>(null);

  // --- FUNGSI ---
  const patch = (p: Partial<LinkItem>) =>
    update((d) => ({ ...d, links: d.links.map((l) => (l.id === id ? { ...l, ...p } : l)) }));

  const saveTitle = () => {
    if (!link) return;
    if (titleDraft.trim() && titleDraft !== link.title) {
      patch({ title: titleDraft.trim() });
    }
    setEditTitleMode(false);
  };

  // Fungsi Simpan Catatan & Tag
  const handleSaveAll = () => {
    if (!link) return;
    patch({ note: formNote });
    setNoteChanged(false); 
    setNoteFocused(false);
    Keyboard.dismiss();
  };

  // Fungsi Batal Edit Catatan
  const handleCancelNote = () => {
    if (!link) return;
    setFormNote(link.note || '');
    setNoteChanged(false);
    setNoteFocused(false);
    Keyboard.dismiss();
  };

  const addTagDraft = () => {
    const t = tagDraft.trim().replace(/^#/, '');
    if (t && !formTags.includes(t)) {
      setFormTags([...formTags, t]);
    }
    setTagDraft('');
    setTagOpen(false);
  };

  const removeTagDraft = (tagToRemove: string) => {
    setFormTags(formTags.filter((t) => t !== tagToRemove));
  };

  const reload = async () => {
  if (!link) return;
  setBusy(true);
  const m = await fetchMetadata(link.url);
  setBusy(false);

  if (!m.ok) {
    Alert.alert('Gagal memuat', 'Periksa koneksi internetmu, lalu coba lagi.');
    return;
  }

  const changes: Partial<LinkItem> = {};
  if (!link.image && m.image) changes.image = m.image;
  const hasChanges = Object.keys(changes).length > 0;

  if (m.title && m.title !== link.title) {
    Alert.alert('Judul di situs berbeda', `Judul baru:\n${m.title}\n\nGanti judul yang sekarang?`, [
      { text: 'Pertahankan', style: 'cancel', onPress: () => { if (hasChanges) patch(changes); } },
      { text: 'Ganti', onPress: () => patch({ ...changes, title: m.title }) },
    ]);
  } else if (hasChanges) {
    patch(changes);
  } else {
    Alert.alert('Sudah terbaru', 'Tidak ada perubahan dari situs.');
  }
};

  // KODE BARU (COPY INI)
  const remove = () => {
    setDeleteOpen(true);
  };

const addCollection = (c: Omit<Collection, 'id'>) =>
  update((d) => ({
    ...d,
    collections: [...d.collections, { ...c, id: Date.now().toString() }],
  }));

  // --- USEEFFECT ---
  useEffect(() => {
    if (link) {
      setTitleDraft(link.title);
      setFormNote(link.note || '');
      setNoteChanged(false);
      setNoteFocused(false);
      setEditTitleMode(false);
    }
  }, [link?.id]);

  useEffect(() => {
    if (link && !link.seen) patch({ seen: true });
  }, [link?.id, link?.seen]);

  // --- PENGAMAN ---
  if (!link) return <SafeAreaView style={styles.container} />;

  const isTitleChanged = titleDraft.trim() !== link.title && titleDraft.trim().length > 0;

  const hasChanges = formNote !== (link.note || '');

  const actions = [
    { icon: 'share-social-outline', label: 'Bagikan', onPress: () => Share.share({ message: `${link.title}\n${link.url}` }) },
    { icon: 'folder-outline', label: 'Pindahkan', onPress: () => setMoveOpen(true) },
    { icon: 'refresh', label: 'Muat Ulang', onPress: reload },
    { icon: 'trash-outline', label: 'Hapus', onPress: remove, danger: true },
  ] as const;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={{ paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
        <View style={styles.imageBox}>
          {link?.image ? (
            <Image source={{ uri: link.image }} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
          ) : (
            <Text style={{ fontSize: 64 }}>🔗</Text>
          )}
          <View style={styles.back}>
            <IconBtn name="arrow-back" onPress={() => router.back()} />
          </View>
        </View>

        <Brut wrap={{ marginHorizontal: 18, marginTop: -20 }} radius={24} style={{ padding: 18 }}>
          <Text style={styles.host}>{host(link.url)}</Text>

          {/* --- BAGIAN EDIT JUDUL --- */}
          <View style={{ marginTop: 8 }}>
            {editTitleMode ? (
              <View>
                <TextInput
                  style={[styles.title, { borderBottomWidth: 2, borderBottomColor: '#FFD166', paddingBottom: 4 }]}
                  value={titleDraft}
                  onChangeText={setTitleDraft}
                  autoFocus
                  multiline
                />
                <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 10 }}>
                  <Brut onPress={() => setEditTitleMode(false)} style={{ paddingHorizontal: 16, paddingVertical: 8 }}>
                    <Text style={{ fontWeight: '700', color: '#111' }}>Batal</Text>
                  </Brut>
                  <Brut 
                    onPress={saveTitle} 
                    bg={isTitleChanged ? '#FFD166' : '#E5E7EB'} 
                    style={{ paddingHorizontal: 16, paddingVertical: 8 }}
                  >
                    <Text style={{ fontWeight: '700', color: isTitleChanged ? '#111' : '#9CA3AF' }}>Simpan</Text>
                  </Brut>
                </View>
              </View>
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                <Text style={styles.title}>{link.title}</Text>
                <IconBtn 
                  name="create-outline" 
                  onPress={() => {
                    setTitleDraft(link.title);
                    setEditTitleMode(true);
                  }} 
                />
              </View>
            )}
          </View>

          <View style={styles.metaRow}>
            <View style={styles.chip}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              {col && <CollectionIcon icon={col.icon} size={18} />}
              <Text style={{ fontWeight: '700', color: '#111' }}>{col?.name}</Text>
            </View>
            </View>
            <Text style={styles.date}>
              {new Date(link.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
            </Text>
          </View>

          <Brut
            onPress={() => Linking.openURL(link.url)}
            bg="#FFD166"
            wrap={{ marginTop: 16 }}
            style={{ flexDirection: 'row', alignItems: 'center', padding: 14 }}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.openTitle}>Buka link</Text>
              <Text style={styles.openSub} numberOfLines={1}>{host(link.url)}</Text>
            </View>
            <View style={styles.openIcon}>
              <Ionicons name="arrow-up-outline" size={22} color="#fff" style={{ transform: [{ rotate: '45deg' }] }} />
            </View>
          </Brut>

          <Brut wrap={{ marginTop: 16 }} style={{ flexDirection: 'row' }}>
            {actions.map((a, i) => (
              <TouchableOpacity
                key={a.label}
                onPress={a.onPress}
                style={[styles.action, i < actions.length - 1 && styles.actionDivider]}
              >
                {a.label === 'Muat Ulang' && busy ? (
                  <ActivityIndicator color="#111" />
                ) : (
                  <Ionicons name={a.icon} size={24} color={'danger' in a && a.danger ? '#DC2626' : '#111'} />
                )}
                <Text style={[styles.actionText, 'danger' in a && a.danger && { color: '#DC2626' }]}>
                  {a.label}
                </Text>
              </TouchableOpacity>
            ))}
          </Brut>

          {/* --- BAGIAN TAG --- */}
          <Text style={styles.label}>TAG</Text>
          <View style={styles.tags}>
            {link.tags.map((t) => (
              <View key={t} style={styles.tagChip}>
                <Text style={styles.tagChipText}>#{t}</Text>
                <TouchableOpacity
                  onPress={() => patch({ tags: link.tags.filter((x) => x !== t) })}
                  hitSlop={8}
                >
                  <Ionicons name="close-circle" size={20} color="#111" />
                </TouchableOpacity>
              </View>
            ))}
            <Brut
              onPress={() => setTagPickerOpen(true)}
              radius={12}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8 }}
            >
              <Ionicons name="add" size={18} color="#111" />
              <Text style={{ fontWeight: '700', color: '#111' }}>Tambah</Text>
            </Brut>
          </View>

          {/* --- BAGIAN CATATAN DENGAN LOGIKA BARU --- */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 22, marginBottom: 10 }}>
            <Text style={[styles.label, { marginTop: 0, marginBottom: 0 }]}>CATATAN</Text>
            
            {/* TOMBOL DINAMIS: Batal (saat fokus), Perbarui (saat ada perubahan) */}
            {noteFocused && (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Brut onPress={handleCancelNote} style={{ paddingHorizontal: 14, paddingVertical: 6 }}>
                  <Text style={{ fontWeight: '800', fontSize: 13, color: '#111' }}>Batal</Text>
                </Brut>
                
                {hasChanges && (
                  <Brut onPress={handleSaveAll} bg="#FFD166" style={{ paddingHorizontal: 14, paddingVertical: 6 }}>
                    <Text style={{ fontWeight: '800', fontSize: 13, color: '#111' }}>Perbarui</Text>
                  </Brut>
                )}
              </View>
            )}
          </View>
          
          <TextInput
            ref={noteInputRef}
            style={[styles.note, noteFocused && { borderColor: '#FFD166' }]}
            placeholder="Ketuk untuk menambahkan catatan..."
            value={formNote}
            onChangeText={(text) => { 
              setFormNote(text); 
              // Cek apakah teks berbeda dengan aslinya
              setNoteChanged(text !== (link.note || '')); 
            }}
            onFocus={() => setNoteFocused(true)}
            onBlur={() => {
              // Jika user klik di luar form, kita biarkan saja tombolnya, 
              // atau kita bisa setNoteFocused(false) jika ingin tombol hilang.
              // Untuk UX yang kamu minta, kita biarkan fokus tetap di catatan sampai Batal/Perbarui diklik.
            }}
            multiline
          />

        </Brut>
      </ScrollView>

      <TagPicker
        visible={tagPickerOpen}
        onClose={() => setTagPickerOpen(false)}
        tags={listTags(data)}
        selected={link.tags}
        onToggle={(t) =>
          patch({ tags: link.tags.includes(t) ? link.tags.filter((x) => x !== t) : [...link.tags, t] })
        }
        onCreate={(name) => update((d) => addTagTo(d, link.id, name))}
        onDelete={(t) => update((d) => removeTagEverywhere(d, t))}
      />

      <CollectionPicker
        visible={moveOpen}
        title="Pindahkan ke koleksi"
        collections={data.collections} // <-- Kirim semua folder
        currentId={link.collectionId} // <-- Kirim ID folder saat ini
        onPick={(to) => {
          patch({ collectionId: to });
          setMoveOpen(false);
          Alert.alert('Berhasil dipindahkan', 'Link sudah dipindahkan ke koleksi yang dipilih.');
        }}
        onClose={() => setMoveOpen(false)}
        onAddNew={() => {setMoveOpen(false);setTimeout(() => setColFormOpen(true), 250);}}

      />

      <CollectionForm
        visible={colFormOpen}
        onClose={() => {
          setColFormOpen(false);
          setTimeout(() => setMoveOpen(true), 250);
        }}
        onSave={addCollection}
      />
      
      <ConfirmDialog
        visible={deleteOpen}
        title="Hapus link?"
        message={link.title}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => {
          run('Link dihapus', data, () =>
            update((d) => ({ ...d, links: d.links.filter((l) => l.id !== id) }))
          );
          setDeleteOpen(false);
          router.back();
        }}
      />

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAFA' },
  imageBox: { height: 300, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  back: { position: 'absolute', top: 12, left: 18 },
  host: { fontSize: 15, fontWeight: '700', color: '#111' },
  title: { flex: 1, fontSize: 22, fontWeight: '800', color: '#111' },
  input: {
    borderWidth: 2, borderColor: '#111', borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 8, fontSize: 16, backgroundColor: '#FAFAFA',
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 },
  chip: { borderWidth: 2, borderColor: '#111', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6 },
  date: { color: '#6B7280', fontSize: 14 },
  openTitle: { fontSize: 20, fontWeight: '800', color: '#111' },
  openSub: { fontSize: 14, color: '#4B3F00', marginTop: 2 },
  openIcon: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: '#111',
    alignItems: 'center', justifyContent: 'center',
  },
  action: { flex: 1, alignItems: 'center', paddingVertical: 14, gap: 6 },
  actionDivider: { borderRightWidth: 2.5, borderRightColor: '#111' },
  actionText: { fontSize: 12, fontWeight: '700', color: '#111' },
  label: { fontSize: 13, fontWeight: '800', color: '#111', marginTop: 22, marginBottom: 10 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },
  tag: { backgroundColor: '#DBEAFE', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  tagText: { fontWeight: '700', color: '#1E3A8A' },
  note: {
    borderWidth: 2.5, borderColor: '#111', borderRadius: 14, backgroundColor: '#FFF7E6',
    padding: 14, minHeight: 100, fontSize: 15, textAlignVertical: 'top',
  },
  tagChip: {
  flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FF9A9A',
  borderWidth: 2, borderColor: '#111', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6,
},
tagChipText: { fontWeight: '800', color: '#111' },
});