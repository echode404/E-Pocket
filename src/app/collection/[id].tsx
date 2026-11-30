import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  ScrollView,
  Share,
  StyleSheet,
  Text, TextInput, TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Brut, CollectionPicker, IconBtn, MenuRow, Sheet, useUndo } from '../../components/ui';
import { addLinkTo, host, LinkItem, SORT_LABELS, sortLinks, SortMode, UNSORTED, useData, usePersistedState } from '../../lib/store';

export default function CollectionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { data, update } = useData();
  const { run, bar } = useUndo(update);
  const col = data.collections.find((c) => c.id === id);

  const [sort, setSort] = usePersistedState<SortMode>('col_sort_' + id, 'newest');
  const [menu, setMenu] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  
  // State untuk Mode Pilih (Gambar 5)
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [moveOpen, setMoveOpen] = useState(false);
  
  // State untuk Long Press Link (Gambar 2)
  const [longPressLink, setLongPressLink] = useState<LinkItem | null>(null);

  const items = sortLinks(data.links.filter((l) => l.collectionId === id), sort);
  
  // --- TAMBAHKAN INI UNTUK MEMISAHKAN PIN & SIMPANAN ---
  const pinnedItems = items.filter(l => l.isPinned);
  const normalItems = items.filter(l => !l.isPinned);
  
  const later = (fn: () => void) => {
    setMenu(false);
    setTimeout(fn, 250);
  };
  
  const endSelect = () => {
    setSelecting(false);
    setSelected([]);
  };
  
  const toggle = (lid: string) =>
    setSelected((s) => (s.includes(lid) ? s.filter((x) => x !== lid) : [...s, lid]));

  const selectAll = () => {
    if (selected.length === items.length) setSelected([]);
    else setSelected(items.map(l => l.id));
  };

  const saveUrl = async () => {
    setBusy(true);
    const ok = await addLinkTo(data, update, url, id);
    setBusy(false);
    if (ok) {
      setUrl('');
      setAddOpen(false);
    }
  };

  const pasteFromClipboard = async () => {
  const text = await Clipboard.getStringAsync();
    if (text) setUrl(text);
  };

  const shareAll = () =>
    Share.share({
      message: `${col?.name}\n\n` + items.map((l) => `${l.title}\n${l.url}`).join('\n\n'),
    });

  const handleBulkShare = () => {
    if (selected.length === 0) return;
    const linksToShare = items.filter(l => selected.includes(l.id)).map(l => l.url).join('\n');
    Share.share({ message: linksToShare });
  };

  const handleBulkDelete = () => {
  if (selected.length === 0) return;
  Alert.alert(`Hapus ${selected.length} link?`, 'Kamu bisa membatalkannya sesaat setelah dihapus.', [
    { text: 'Batal', style: 'cancel' },
    {
      text: 'Hapus',
      style: 'destructive',
      onPress: () => {
        const ids = selected;
        run(`${ids.length} link dihapus`, data, () =>
          update((d) => ({ ...d, links: d.links.filter((l) => !ids.includes(l.id)) }))
        );
        endSelect();
      },
    },
  ]);
};

  const handleDeleteSingleLink = () => {
    if (!longPressLink) return;
    const target = longPressLink;
    Alert.alert('Hapus Link?', target.title, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: () => {
          run('Link dihapus', data, () =>
            update((d) => ({ ...d, links: d.links.filter((l) => l.id !== target.id) }))
          );
          setLongPressLink(null);
        },
      },
    ]);
  };

  if (!col) return <SafeAreaView style={styles.container} />;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        {!selecting && (
          <IconBtn name="arrow-back" onPress={() => router.back()} />
        )}
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text style={styles.title} numberOfLines={1}>{col.name}</Text>
          <Text style={styles.sub}>{selecting ? `${selected.length} dipilih` : `${items.length} simpanan`}</Text>
        </View>
        {!selecting ? (
          <IconBtn name="ellipsis-vertical" onPress={() => setMenu(true)} />
        ) : (
          <View style={{ width: 46 }} />
        )}
      </View>

      {/* Barisan Tombol Mode Pilih (Gambar 5) */}
      {/* Barisan Tombol Mode Pilih */}
      {selecting && (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 10, paddingVertical: 12, gap: 6 }}>
          
          <TouchableOpacity 
            onPress={selectAll} 
            style={styles.pillBtn}
          >
            <Text style={styles.pillText}>{selected.length === items.length ? 'Batal' : 'Semua'}</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            onPress={handleBulkShare} 
            disabled={selected.length === 0}
            style={[styles.pillBtn, selected.length > 0 ? { backgroundColor: '#FFD166' } : { backgroundColor: '#F3F4F6', borderColor: '#E5E7EB' }]}
          >
            <Text style={[styles.pillText, selected.length === 0 && { color: '#9CA3AF' }]}>Bagikan</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            onPress={() => setMoveOpen(true)} 
            disabled={selected.length === 0}
            style={[styles.pillBtn, selected.length > 0 ? { backgroundColor: '#FFD166' } : { backgroundColor: '#F3F4F6', borderColor: '#E5E7EB' }]}
          >
            <Text style={[styles.pillText, selected.length === 0 && { color: '#9CA3AF' }]}>Pindah</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            onPress={handleBulkDelete} 
            disabled={selected.length === 0}
            style={[styles.pillBtn, selected.length > 0 ? { backgroundColor: '#FEE2E2' } : { backgroundColor: '#F3F4F6', borderColor: '#E5E7EB' }]}
          >
            <Text style={[styles.pillText, selected.length === 0 ? { color: '#9CA3AF' } : { color: '#DC2626' }]}>Hapus</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            onPress={endSelect} 
            style={styles.pillBtn}
          >
            <Text style={styles.pillText}>Batal</Text>
          </TouchableOpacity>
          
        </View>
      )}

      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 140 }}>
                {/* --- BAGIAN DISEMATKAN (PINNED) --- */}
        {pinnedItems.length > 0 && (
          <>
            <Text style={styles.section}>DISEMATKAN ({pinnedItems.length})</Text>
            <View style={styles.grid}>
              {pinnedItems.map((l) => {
                const picked = selected.includes(l.id);
                return (
                  <View key={l.id} style={styles.cell}>
                    <Brut
                      bg={picked ? '#FFD166' : '#fff'}
                      onPress={() => selecting ? toggle(l.id) : router.push({ pathname: '/link/[id]', params: { id: l.id } })}
                      onLongPress={() => { if (!selecting) setLongPressLink(l); }}
                    >
                      <View style={styles.thumbBox}>
                        {l.image ? (
                          <Image source={{ uri: l.image }} style={styles.thumb} resizeMode="contain" />
                        ) : (
                          <Text style={{ fontSize: 36 }}>🔗</Text>
                        )}
                        {!l.seen && <Text style={styles.badge}>BARU</Text>}
                        <View style={styles.pinBadge}>
                          <Ionicons name="pin" size={14} color="#111" />
                        </View>
                        {selecting && (
                          <Ionicons name={picked ? 'checkmark-circle' : 'ellipse-outline'} size={26} color="#111" style={styles.check} />
                        )}
                      </View>
                      <View style={{ padding: 10 }}>
                        <Text style={styles.cardTitle} numberOfLines={2}>{l.title}</Text>
                        <Text style={styles.cardHost} numberOfLines={1}>{host(l.url)}</Text>
                      </View>
                    </Brut>
                  </View>
                );
              })}
            </View>
          </>
        )}

        {/* --- BAGIAN SIMPANAN BIASA --- */}
        <Text style={styles.section}>SIMPANAN ({normalItems.length})</Text>
        {normalItems.length === 0 && <Text style={styles.empty}>Belum ada link di sini.</Text>}
        <View style={styles.grid}>
          {normalItems.map((l) => {
            const picked = selected.includes(l.id);
            return (
              <View key={l.id} style={styles.cell}>
                <Brut
                  bg={picked ? '#FFD166' : '#fff'}
                  onPress={() => selecting ? toggle(l.id) : router.push({ pathname: '/link/[id]', params: { id: l.id } })}
                  onLongPress={() => { if (!selecting) setLongPressLink(l); }}
                >
                  <View style={styles.thumbBox}>
                    {l.image ? (
                      <Image source={{ uri: l.image }} style={styles.thumb} resizeMode="contain" />
                    ) : (
                      <Text style={{ fontSize: 36 }}>🔗</Text>
                    )}
                    {!l.seen && <Text style={styles.badge}>BARU</Text>}
                    {selecting && (
                      <Ionicons name={picked ? 'checkmark-circle' : 'ellipse-outline'} size={26} color="#111" style={styles.check} />
                    )}
                  </View>
                  <View style={{ padding: 10 }}>
                    <Text style={styles.cardTitle} numberOfLines={2}>{l.title}</Text>
                    <Text style={styles.cardHost} numberOfLines={1}>{host(l.url)}</Text>
                  </View>
                </Brut>
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* Modal Menu Titik Tiga */}
      <Sheet visible={menu} onClose={() => setMenu(false)}>
        
        {id !== UNSORTED && (
        <MenuRow icon="add" label="Tambah link" onPress={() => later(() => setAddOpen(true))} />
        )}
        <MenuRow icon="checkbox-outline" label="Pilih link" onPress={() => later(() => setSelecting(true))} />
        <MenuRow icon="share-social-outline" label="Bagikan koleksi" onPress={() => later(shareAll)} />
          <MenuRow
          icon="swap-vertical"
          label="Urutkan simpanan"
          right={SORT_LABELS[sort]}
          onPress={() => later(() => setSortOpen(true))}
        />
        {/* Menu Hapus Koleksi sudah dihilangkan sesuai revisi */}
      </Sheet>

      {/* Modal Sortir */}
      <Sheet visible={sortOpen} onClose={() => setSortOpen(false)}>
        <Text style={styles.sheetTitle}>Urutkan simpanan</Text>
        {(Object.keys(SORT_LABELS) as SortMode[]).map((m) => (
          <MenuRow
            key={m}
            icon={sort === m ? 'checkmark-circle' : 'ellipse-outline'}
            label={SORT_LABELS[m]}
            onPress={() => {
              setSort(m);
              setSortOpen(false);
            }}
            hideArrow={true} // <--- TAMBAHKAN INI
          />
        ))}
      </Sheet>

      {/* Modal Tambah Link */}
      <Sheet visible={addOpen} onClose={() => setAddOpen(false)}>
        <Text style={styles.sheetTitle}>Tambah link ke {col.name}</Text>
        {/* KODE BARU: Kotak Input dengan Tombol Paste */}
        <View style={{ 
          flexDirection: 'row', 
          alignItems: 'center', 
          borderWidth: 2, 
          borderColor: '#111', 
          borderRadius: 12, 
          backgroundColor: '#FAFAFA', 
          paddingHorizontal: 12 
        }}>
          <TextInput
            style={{ flex: 1, paddingVertical: 12, fontSize: 16 }}
            placeholder="Tempel link di sini"
            value={url}
            onChangeText={setUrl}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
          <TouchableOpacity onPress={pasteFromClipboard} hitSlop={10}>
            <Ionicons name="clipboard-outline" size={24} color="#111" />
          </TouchableOpacity>
        </View>
        <Brut onPress={saveUrl} bg="#FFD166" wrap={{ marginTop: 16 }} style={{ padding: 14, alignItems: 'center' }}>
          {busy ? <ActivityIndicator color="#111" /> : <Text style={styles.barText}>Simpan</Text>}
        </Brut>
      </Sheet>

      {/* Modal Long Press Link (Gambar 2) */}
      {longPressLink && (
        <Sheet visible={!!longPressLink} onClose={() => setLongPressLink(null)}>
          <Text style={{ fontSize: 18, fontWeight: '800', color: '#111', marginBottom: 16, textAlign: 'center' }}>
            {longPressLink.title}
          </Text>
          <View style={{ flexDirection: 'row', justifyContent: 'space-around', paddingBottom: 20 }}>
            
            <TouchableOpacity 
              onPress={() => { 
                if (longPressLink.url) Linking.openURL(longPressLink.url); 
                setLongPressLink(null); 
              }} 
              style={{ alignItems: 'center' }}
            >
              <View style={styles.iconCircle}><Ionicons name="open-outline" size={24} color="#111" /></View>
              <Text style={styles.actionText}>Buka</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              onPress={() => { 
                if (longPressLink) {
                  update((d) => ({
                    ...d, 
                    links: d.links.map(l => l.id === longPressLink.id ? { ...l, isPinned: !l.isPinned } : l)
                  }));
                }
                setLongPressLink(null); 
              }} 
              style={{ alignItems: 'center' }}
            >
              <View style={styles.iconCircle}>
                <Ionicons name={longPressLink?.isPinned ? "pin" : "pin-outline"} size={24} color="#111" />
              </View>
              <Text style={styles.actionText}>{longPressLink?.isPinned ? 'Lepas Pin' : 'Sematkan'}</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              onPress={() => { 
                if (longPressLink.url) Share.share({ message: longPressLink.url }); 
                setLongPressLink(null); 
              }} 
              style={{ alignItems: 'center' }}
            >
              <View style={styles.iconCircle}><Ionicons name="share-social" size={24} color="#111" /></View>
              <Text style={styles.actionText}>Bagikan</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={handleDeleteSingleLink} style={{ alignItems: 'center' }}>
              <View style={[styles.iconCircle, { backgroundColor: '#FEE2E2' }]}><Ionicons name="trash" size={24} color="#DC2626" /></View>
              <Text style={[styles.actionText, { color: '#DC2626' }]}>Hapus</Text>
            </TouchableOpacity>
            
          </View>
        </Sheet>
      )}

      {/* Modal Pindahkan (Untuk Bulk Move) */}
      <CollectionPicker
        visible={moveOpen}
        title="Pindahkan link ke"
        collections={data.collections} // <-- Kirim semua folder
        currentId={id} // <-- Kirim ID folder saat ini
        onPick={(to) => {
          update((d) => ({
            ...d,
            links: d.links.map((l) => (selected.includes(l.id) ? { ...l, collectionId: to } : l)),
          }));
          setMoveOpen(false);
          endSelect();
        }}
        onClose={() => setMoveOpen(false)}
        onAddNew={() => Alert.alert('Info', 'Fitur tambah koleksi dari sini segera hadir.')}
      />
      {bar}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAFA' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 10 },
  title: { fontSize: 20, fontWeight: '800', color: '#111' },
  sub: { fontSize: 13, color: '#4B5563', marginTop: 2 },
  section: { fontSize: 15, fontWeight: '800', color: '#111', marginBottom: 10, marginLeft: 6 },
  empty: { textAlign: 'center', color: '#9CA3AF', marginTop: 40 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '50%', padding: 6 },
  thumbBox: {
    height: 110, backgroundColor: '#E5E7EB', alignItems: 'center',
    justifyContent: 'center', borderBottomWidth: 2.5, borderBottomColor: '#111',
  },
  thumb: { width: '100%', height: '100%' },
  badge: {
    position: 'absolute', top: 8, left: 8, fontSize: 11, fontWeight: '800', color: '#111',
    backgroundColor: '#FFD166', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, overflow: 'hidden',
  },
  check: { position: 'absolute', top: 8, right: 8, backgroundColor: '#fff', borderRadius: 13 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: '#111' },
  cardHost: { fontSize: 12, color: '#6B7280', marginTop: 4 },
  sheetTitle: { fontSize: 20, fontWeight: '800', color: '#111', marginBottom: 12 },
  input: {
    borderWidth: 2, borderColor: '#111', borderRadius: 12,
    padding: 12, fontSize: 16, backgroundColor: '#FAFAFA',
  },
  barText: { fontWeight: '800', fontSize: 16, color: '#111' },
  iconCircle: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#FFD166', borderWidth: 2.5, borderColor: '#111', alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  actionText: { fontSize: 14, fontWeight: '700', color: '#111' },
    pinBadge: {
    position: 'absolute', top: 0, right: 0, backgroundColor: '#FFD166',
    padding: 6, borderBottomLeftRadius: 12, borderLeftWidth: 2, borderBottomWidth: 2, borderColor: '#111'
  },
    pillBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 2.5,
    borderColor: '#111',
  },
  pillText: {
    fontWeight: '800',
    fontSize: 13,
    color: '#111',
  },
});