import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Keyboard, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { alertDialog, confirmDialog } from '../../components/ConfirmDialog';
import TagPicker from '../../components/TagPicker';
import { Brut, CollectionForm, CollectionIcon, CollectionPicker, IconBtn, useUndo } from '../../components/ui';
import { fetchMetadata } from '../../lib/links';
import { shareLink } from '../../lib/share';
import { addCollectionTo, addTagTo, Collection, host, LinkItem, listTags, openLinkTracked, removeTagEverywhere, useData } from '../../lib/store';

// DETAIL LINK (rute /link/<id>): gambar besar, judul (bisa diedit), folder, tanggal, tombol Buka link,
// empat aksi (Bagikan, Pindahkan, Muat Ulang, Hapus), tag, dan catatan pribadi.
export default function LinkDetail() {
  // id = id link dari alamat halaman. link = datanya. col = koleksi tempat link berada.
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { data, update } = useData();
  const { run } = useUndo();
  const link = data.links.find((l) => l.id === id);
  const col = data.collections.find((c) => c.id === link?.collectionId);

  // --- STATE ---
  const [colFormOpen, setColFormOpen] = useState(false);
  const [editTitleMode, setEditTitleMode] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [formNote, setFormNote] = useState('');

  // State untuk melacak kondisi form catatan
  const [noteFocused, setNoteFocused] = useState(false);

  const [moveOpen, setMoveOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tagPickerOpen, setTagPickerOpen] = useState(false);

  const noteInputRef = useRef<TextInput>(null);

  // --- FUNGSI ---
  // Mengubah sebagian isi link ini dan menyimpannya. Contoh: patch({ note: 'halo' })
  const patch = (p: Partial<LinkItem>) =>
    update((d) => ({ ...d, links: d.links.map((l) => (l.id === id ? { ...l, ...p } : l)) }));

  // Menyimpan judul yang diedit (diabaikan kalau kosong atau tidak berubah).
  const saveTitle = () => {
    if (!link) return;
    if (titleDraft.trim() && titleDraft !== link.title) {
      patch({ title: titleDraft.trim() });
    }
    setEditTitleMode(false);
  };

  // Simpan catatan
  const handleSaveAll = () => {
    if (!link) return;
    patch({ note: formNote });
    setNoteFocused(false);
    Keyboard.dismiss();
  };

  // Fungsi Batal Edit Catatan
  const handleCancelNote = () => {
    if (!link) return;
    setFormNote(link.note || '');
    setNoteFocused(false);
    Keyboard.dismiss();
  };

  // Tombol Muat Ulang: mengambil ulang judul dan gambar dari situs.
  //   Gagal (offline / halaman error) -> dialog "Gagal memuat".
  //   Judul di situs berbeda          -> tanya mau diganti atau dipertahankan.
  //   Hanya ada gambar baru           -> gambar langsung ditambahkan.
  //   Tidak ada yang beda             -> "Sudah terbaru".
  const reload = async () => {
    if (!link) return;
    setBusy(true);
    const m = await fetchMetadata(link.url);
    setBusy(false);

    if (!m.ok) {
      alertDialog('Gagal memuat', 'Periksa koneksi internetmu, lalu coba lagi.');
      return;
    }

    const changes: Partial<LinkItem> = {};
    if (!link.image && m.image) changes.image = m.image;
    const hasImage = Object.keys(changes).length > 0;

    if (m.title && m.title !== link.title) {
      confirmDialog({
        title: 'Judul di situs berbeda',
        message: `Judul baru:\n${m.title}\n\nGanti judul yang sekarang?`,
        confirmLabel: 'Ganti',
        cancelLabel: 'Pertahankan',
        tone: 'primary',
        onConfirm: () => patch({ ...changes, title: m.title }),
        onCancel: () => {
          if (hasImage) patch(changes);
        },
      });
    } else if (hasImage) {
      patch(changes);
    } else {
      alertDialog('Sudah terbaru', 'Tidak ada perubahan dari situs.');
    }
  };

  // Hapus link: ada konfirmasi dan bisa di-urungkan, lalu kembali ke halaman sebelumnya.
  const remove = () => {
    if (!link) return;
    confirmDialog({
      title: 'Hapus link',
      message: 'Hapus link ini secara permanen?',
      onConfirm: () => {
        run('Link dihapus', data, () =>
          update((d) => ({ ...d, links: d.links.filter((l) => l.id !== id) }))
        );
        router.back();
      },
    });
  };

  const addCollection = (c: Omit<Collection, 'id'>) => update((d) => addCollectionTo(d, c));

  // --- USEEFFECT ---
  useEffect(() => {
    if (link) {
      setTitleDraft(link.title);
      setFormNote(link.note || '');
      setNoteFocused(false);
      setEditTitleMode(false);
    }
  }, [link?.id]);

  // Membuka detail link otomatis menandainya sudah dilihat (label BARU hilang).
  useEffect(() => {
    if (link && !link.seen) patch({ seen: true });
  }, [link?.id, link?.seen]);

  // --- PENGAMAN ---
  if (!link) return <SafeAreaView style={styles.container} />;

  // isTitleChanged = judul diubah dan tidak kosong (mengaktifkan tombol Simpan).
  // hasChanges = catatan berbeda dari yang tersimpan (memunculkan tombol Perbarui).
  const isTitleChanged = titleDraft.trim() !== link.title && titleDraft.trim().length > 0;
  const hasChanges = formNote !== (link.note || '');

  // Empat tombol aksi di bawah tombol Buka link.
  const actions = [
    { icon: 'share-social-outline', label: 'Bagikan', onPress: () => shareLink(link) },
    { icon: 'folder-outline', label: 'Pindahkan', onPress: () => setMoveOpen(true) },
    { icon: 'refresh', label: 'Muat Ulang', onPress: reload },
    { icon: 'trash-outline', label: 'Hapus', onPress: remove, danger: true },
  ] as const;

  return (
    <SafeAreaView style={styles.container}>
      {/* Seluruh layar bisa digeser: gambar besar di atas, kartu informasi putih menumpuk di bawahnya. */}
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        {/* GAMBAR BESAR di atas. Kalau link tidak punya gambar: huruf pertama judul di latar kuning. Tombol kembali di kiri-atas. */}
        <View style={[styles.imageBox, !link.image && { backgroundColor: '#FFD166' }]}>
          {link.image ? (
            <Image
              source={{ uri: link.image }}
              style={{ position: 'absolute', width: '100%', height: '100%' }}
              resizeMode="contain"
            />
          ) : (
            <Text style={styles.letter}>{(link.title || host(link.url)).trim().charAt(0).toUpperCase()}</Text>
          )}
          <View style={styles.back}>
            <IconBtn name="arrow-back" onPress={() => router.back()} />
          </View>
        </View>

        {/* KARTU INFORMASI putih. marginTop -20 membuatnya naik menutupi sedikit bagian bawah gambar. */}
        <Brut wrap={{ marginHorizontal: 18, marginTop: -20, marginBottom: 16 }} radius={24} style={{ padding: 18 }}>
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

          {/* BARIS INFO: chip nama folder (kotak warna + ikon) dan tanggal disimpan. */}
          <View style={styles.metaRow}>
            <View style={styles.chip}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {col && (
                  <View style={[styles.chipDot, { backgroundColor: col.color }]}>
                    <CollectionIcon icon={col.icon} size={11} />
                  </View>
                )}
                <Text style={styles.chipText}>{col?.name}</Text>
              </View>
            </View>
            <Text style={styles.date}>
              {new Date(link.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
            </Text>
          </View>

          {/* TOMBOL BUKA LINK (kuning besar). Membuka di browser dan mencatat riwayat dibuka. */}
          <Brut
            onPress={() => openLinkTracked(update, link)}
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

          {/* BARISAN EMPAT TOMBOL AKSI (isinya dari daftar `actions` di atas). */}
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
            onChangeText={setFormNote}
            onFocus={() => setNoteFocused(true)}
            multiline
          />
        </Brut>
      </ScrollView>

      {/* Menu pilih/buat/hapus tag. */}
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

      {/* Menu "Pindahkan ke koleksi". */}
      <CollectionPicker
        visible={moveOpen}
        title="Pindahkan ke koleksi"
        collections={data.collections}
        currentId={link.collectionId}
        onPick={(to) => {
          patch({ collectionId: to });
          setMoveOpen(false);
          alertDialog('Berhasil dipindahkan', 'Link sudah dipindahkan ke koleksi yang dipilih.');
        }}
        onClose={() => setMoveOpen(false)}
        onAddNew={() => {
          setMoveOpen(false);
          setTimeout(() => setColFormOpen(true), 250);
        }}
      />

      {/* Form buat koleksi baru dari menu Pindahkan. Setelah ditutup, menu Pindahkan dibuka lagi. */}
      <CollectionForm
        visible={colFormOpen}
        onClose={() => {
          setColFormOpen(false);
          setTimeout(() => setMoveOpen(true), 250);
        }}
        onSave={addCollection}
      />
    </SafeAreaView>
  );
}

// GAYA detail link. Ubah angkanya untuk mengatur ukuran, jarak, dan warna.
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAFA' },
  // Gambar besar: minHeight 170 = tinggi minimal. letter = huruf pengganti kalau tidak ada gambar.
  imageBox: { flex: 1, minHeight: 170, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  letter: { fontSize: 72, fontWeight: '800', color: '#111' },
  back: { position: 'absolute', top: 12, left: 18 },
  host: { fontSize: 15, fontWeight: '700', color: '#111' },
  title: { flex: 1, fontSize: 22, fontWeight: '800', color: '#111' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 },
  // Chip nama folder: borderRadius = kelengkungan sudut (makin kecil makin kotak); chipDot = kotak warna kecil di dalamnya.
  chip: { borderWidth: 2, borderColor: '#111', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  chipDot: {
    width: 18, height: 18, borderRadius: 5, borderWidth: 1.5, borderColor: '#111',
    alignItems: 'center', justifyContent: 'center',
  },
  chipText: { fontSize: 14, fontWeight: '700', color: '#111' },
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
  // Kotak catatan: minHeight 100 = tinggi minimal.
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
