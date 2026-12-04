/**
 * TagPicker.tsx: MENU PILIH / BUAT / HAPUS TAG
 *
 * Dipakai di layar detail link (tombol "+ Tambah" di bagian TAG).
 */

import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Brut, Sheet } from './ui';
import { confirmDialog } from './ConfirmDialog';

// Props:
//   visible   : menu tampil atau tidak
//   tags      : semua tag yang ada
//   selected  : tag yang sudah terpasang di link ini
//   onToggle  : pasang/lepas sebuah tag dari link
//   onCreate  : buat tag baru (sekaligus dipasang ke link)
//   onDelete  : hapus tag dari semua link
type Props = {
  visible: boolean;
  onClose: () => void;
  tags: string[];
  selected: string[];
  onToggle: (tag: string) => void;
  onCreate: (name: string) => void;
  onDelete: (tag: string) => void;
};

// Menu "Tambah tag" di detail link. Punya dua tampilan: daftar tag, dan form buat tag baru.
export default function TagPicker({ visible, onClose, tags, selected, onToggle, onCreate, onDelete }: Props) {
  // mode: 'list' = daftar tag, 'create' = form buat tag baru.
  // editing: true = mode Edit (tiap tag menampilkan ikon tong sampah).
  // name: isi kolom nama tag.
  const [mode, setMode] = useState<'list' | 'create'>('list');
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');

  // Setiap menu dibuka, tampilannya dikembalikan ke keadaan awal (daftar, bukan mode Edit, kolom kosong).
  useEffect(() => {
    if (visible) {
      setMode('list');
      setEditing(false);
      setName('');
    }
  }, [visible]);

  // Nama tag dirapikan: spasi di ujung dibuang dan tanda # di depan dihapus. Kosong = tidak bisa dibuat.
  const clean = name.trim().replace(/^#/, '');
  const canCreate = clean.length > 0;

  // Membuat tag (tombol "Buat tag" atau tombol Enter di keyboard), lalu menutup menu.
  const submit = () => {
    if (!canCreate) return;
    onCreate(clean);
    onClose();
  };

  // Minta konfirmasi sebelum menghapus tag, karena tag ikut dilepas dari SEMUA link yang memakainya.
  const confirmDelete = (t: string) =>
    confirmDialog({
      title: 'Hapus tag',
      message: `Tag "${t}" juga akan dilepas dari semua link yang memakainya. Lanjutkan?`,
      onConfirm: () => onDelete(t),
    });

  return (
    <Sheet visible={visible} onClose={onClose}>
      {/* TAMPILAN 1: daftar tag. */}
      {mode === 'list' ? (
        <>
          <View style={st.head}>
            <Text style={st.title}>Tambah tag</Text>
            <View style={st.headRight}>
              <TouchableOpacity onPress={() => setEditing((e) => !e)}>
                <Text style={st.link}>{editing ? 'Selesai' : 'Edit'}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={onClose} hitSlop={10}>
                <Ionicons name="close" size={28} color="#111" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Baris "Buat tag baru" (disembunyikan saat mode Edit). */}
          {!editing && (
            <TouchableOpacity style={st.row} onPress={() => setMode('create')}>
              <Ionicons name="add" size={26} color="#111" />
              <Text style={st.rowText}>Buat tag baru</Text>
            </TouchableOpacity>
          )}

          {/* Daftar tag. Tinggi maksimal 320; kalau lebih banyak, bisa digeser.
             Mode biasa: ketuk = pasang/lepas (tanda centang). Mode Edit: tampil tong sampah. */}
          <ScrollView style={{ maxHeight: 320 }} keyboardShouldPersistTaps="handled">
            {tags.length === 0 && <Text style={st.empty}>Belum ada tag.</Text>}
            {tags.map((t) => (
              <TouchableOpacity key={t} style={st.row} disabled={editing} onPress={() => onToggle(t)}>
                <Ionicons name="pricetag-outline" size={24} color="#111" />
                <Text style={st.rowText}>{t}</Text>
                {editing ? (
                  <TouchableOpacity onPress={() => confirmDelete(t)} hitSlop={10}>
                    <Ionicons name="trash-outline" size={24} color="#E11D48" />
                  </TouchableOpacity>
                ) : selected.includes(t) ? (
                  <Ionicons name="checkmark-circle" size={24} color="#111" />
                ) : null}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </>
      ) : (
        <>
          <View style={st.head}>
            <Text style={st.title}>Buat tag baru</Text>
            <TouchableOpacity onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={28} color="#111" />
            </TouchableOpacity>
          </View>

          {/* TAMPILAN 2: form buat tag baru. */}
          <Text style={st.label}>NAMA TAG</Text>
          <TextInput
            style={st.input}
            placeholder="mis. inspirasi desain"
            value={name}
            onChangeText={setName}
            onSubmitEditing={submit}
            autoFocus
            autoCapitalize="none"
          />

          <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
            <Brut wrap={{ flex: 1 }} style={st.btn} onPress={() => { setMode('list'); setName(''); }}>
              <Text style={st.btnText}>Batal</Text>
            </Brut>
            <Brut wrap={{ flex: 1 }} style={st.btn} bg={canCreate ? '#FFD166' : '#F3F4F6'} onPress={submit}>
              <Text style={[st.btnText, !canCreate && { color: '#9CA3AF' }]}>Buat tag</Text>
            </Brut>
          </View>
        </>
      )}
    </Sheet>
  );
}

// GAYA menu tag.
const st = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  headRight: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  title: { fontSize: 22, fontWeight: '800', color: '#111' },
  link: { fontSize: 17, fontWeight: '700', color: '#0E7490' },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    paddingVertical: 16, borderBottomWidth: 2, borderBottomColor: '#E5E7EB',
  },
  rowText: { flex: 1, fontSize: 17, fontWeight: '600', color: '#111' },
  empty: { textAlign: 'center', color: '#9CA3AF', paddingVertical: 24 },
  label: { fontSize: 12, fontWeight: '800', color: '#111', marginTop: 12, marginBottom: 8 },
  input: {
    borderWidth: 2, borderColor: '#111', borderRadius: 12,
    padding: 14, fontSize: 16, backgroundColor: '#FAFAFA',
  },
  btn: { padding: 14, alignItems: 'center' },
  btnText: { fontWeight: '800', fontSize: 16, color: '#111' },
});
