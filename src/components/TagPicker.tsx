import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Brut, Sheet } from './ui';

type Props = {
  visible: boolean;
  onClose: () => void;
  tags: string[];
  selected: string[];
  onToggle: (tag: string) => void;
  onCreate: (name: string) => void;
  onDelete: (tag: string) => void;
};

export default function TagPicker({ visible, onClose, tags, selected, onToggle, onCreate, onDelete }: Props) {
  const [mode, setMode] = useState<'list' | 'create'>('list');
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');

  useEffect(() => {
    if (visible) {
      setMode('list');
      setEditing(false);
      setName('');
    }
  }, [visible]);

  const clean = name.trim().replace(/^#/, '');
  const canCreate = clean.length > 0;

  const submit = () => {
    if (!canCreate) return;
    onCreate(clean);
    onClose();
  };

  const confirmDelete = (t: string) =>
    Alert.alert(`Hapus tag "${t}"?`, 'Tag ini juga akan dilepas dari semua link yang memakainya.', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => onDelete(t) },
    ]);

  return (
    <Sheet visible={visible} onClose={onClose}>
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

          {!editing && (
            <TouchableOpacity style={st.row} onPress={() => setMode('create')}>
              <Ionicons name="add" size={26} color="#111" />
              <Text style={st.rowText}>Buat tag baru</Text>
            </TouchableOpacity>
          )}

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