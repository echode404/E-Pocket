import { Image, Keyboard, useWindowDimensions, ActivityIndicator, ScrollView, Share, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Brut, CollectionForm, CollectionIcon, EditCollectionForm, IconBtn, Sheet, useUndo } from '../components/ui';
import { host, LinkItem, openLinkTracked, addLinkTo, Collection, UNSORTED, useData, usePersistedState } from '../lib/store';
import { alertDialog, confirmDialog } from '../components/ConfirmDialog';

type SortMode = 'newest' | 'oldest' | 'az' | 'lastSaved';

const MAX_FREQUENT = 10; // maksimal link yang ditampilkan
const MIN_OPENS = 1;     // minimal berapa kali dibuka agar masuk daftar
const FREQ_GAP = 10;

// Kartu kecil: hanya bisa diketuk (langsung buka link), tanpa tekan lama
function MiniLinkCard({ link, width, onPress }: { link: LinkItem; width: number; onPress: () => void }) {
  const letter = (link.title || host(link.url)).trim().charAt(0).toUpperCase();
  return (
    <TouchableOpacity activeOpacity={0.85} onPress={onPress} style={{ width }}>
      <Brut radius={12}>
        <View style={[styles.miniThumb, { backgroundColor: link.image ? '#fff' : '#FFD166' }]}>
          {link.image ? (
            <Image source={{ uri: link.image }} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
          ) : (
            <Text style={styles.miniLetter}>{letter}</Text>
          )}
        </View>
        <View style={{ padding: 8 }}>
          <Text style={styles.miniTitle} numberOfLines={2}>{link.title}</Text>
          <Text style={styles.miniHost} numberOfLines={1}>{host(link.url)}</Text>
        </View>
      </Brut>
    </TouchableOpacity>
  );
}

export default function LinksHome() {
  const router = useRouter();
  const { data, update } = useData();
  const { run, bar } = useUndo(update);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<TextInput>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [actionCol, setActionCol] = useState<Collection | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  
  // State untuk Sortir
  const [sortMode, setSortMode] = usePersistedState<SortMode>('home_sort', 'newest');
  const [sortOpen, setSortOpen] = useState(false);

  const waiting = data.links.filter((l) => l.collectionId === UNSORTED).length;
  const open = (id: string) => router.push({ pathname: '/collection/[id]', params: { id } });

  const { width } = useWindowDimensions();
  // 3,5 kartu muat di layar: 3 penuh + setengah kartu keempat sebagai petunjuk bisa digeser
  const cardW = Math.floor((width - 40 - FREQ_GAP * 3) / 3.5);

  // Paling baru dibuka ada di depan
  const frequent = data.links
    .filter((l) => (l.openCount ?? 0) >= MIN_OPENS && !!l.lastOpenedAt)
    .sort((a, b) => (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0))
    .slice(0, MAX_FREQUENT);

  const paste = async () => {
  const text = await Clipboard.getStringAsync();
  if (text) {
    setUrl(text.trim());
    inputRef.current?.focus();
  }
  };

  const quickSave = async () => {
  setBusy(true);
  const ok = await addLinkTo(data, update, url, UNSORTED);
  setBusy(false);
  if (ok) {
    setUrl('');
    Keyboard.dismiss();
    open(UNSORTED);
  }
};

  const addCollection = (c: Omit<Collection, 'id'>) =>
    update((d) => ({ ...d, collections: [...d.collections, { ...c, id: Date.now().toString() }] }));

  const updateCollection = (c: Omit<Collection, 'id'>) => {
    if (!actionCol) return;
    update((d) => ({
      ...d,
      collections: d.collections.map((col) => 
        col.id === actionCol.id ? { ...col, ...c } : col
      ),
    }));
  };

  // Logika Sortir
    // Pisahkan folder "Belum Diurutkan" agar tidak ikut disortir
  const unsortedCollection = data.collections.find(c => c.id === UNSORTED);
  const otherCollections = data.collections.filter(c => c.id !== UNSORTED);

  // Sortir hanya folder lainnya
  const sortedOthers = [...otherCollections].sort((a, b) => {
    if (sortMode === 'az') return a.name.localeCompare(b.name);
    
    const getLatestLinkTime = (colId: string) => {
      const links = data.links.filter(l => l.collectionId === colId);
      return links.length > 0 ? Math.max(...links.map(l => l.createdAt)) : 0;
    };

    if (sortMode === 'lastSaved') return getLatestLinkTime(b.id) - getLatestLinkTime(a.id);
    
    const timeA = parseInt(a.id) || 0;
    const timeB = parseInt(b.id) || 0;
    return sortMode === 'newest' ? timeB - timeA : timeA - timeB;
  });

  // Gabungkan kembali: "Belum Diurutkan" (jika ada) di urutan pertama, lalu folder yang sudah disortir
  const sortedCollections = unsortedCollection 
    ? [unsortedCollection, ...sortedOthers] 
    : sortedOthers;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }} 
      keyboardShouldPersistTaps="handled"
      >
        <View style={styles.topRow}>
          <IconBtn
            name="home-outline" // <-- Logo Home Baru
            onPress={() => router.dismissAll()}
          />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <IconBtn name="folder-open-outline" onPress={() => setFormOpen(true)} />
            <IconBtn name="search" onPress={() => router.push('/search')} />
          </View>
        </View>

        <Text style={styles.headline}>Simpan sekarang.{'\n'}Temukan kapan saja.</Text>

        <View style={styles.pasteRow}>
          {/* Kotak Input Manual (Tanpa TouchableOpacity dari Brut) */}
          <View style={{ 
            flex: 1, 
            flexDirection: 'row', 
            alignItems: 'center', 
            paddingHorizontal: 12, 
            height: 58,
            backgroundColor: '#fff',
            borderWidth: 2.5,
            borderColor: '#111',
            borderRadius: 16,
            // Efek shadow ala Brut
            shadowColor: '#111',
            shadowOffset: { width: 4, height: 4 },
            shadowOpacity: 1,
            shadowRadius: 0,
            elevation: 4,
            marginBottom: 4,
            marginRight: 4,
          }}>
            <Text style={{ fontSize: 20, fontWeight: '800', color: '#111', marginRight: 8 }}>#</Text>
              <TextInput
              ref={inputRef} // <-- TAMBAHKAN BARIS INI
              style={{ flex: 1, fontSize: 15 }}
              placeholder="Tempel link untuk simpan cepat"
              value={url}
              onChangeText={setUrl}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              blurOnSubmit={false} 
            />
            {/* KODE BARU: Tombol Paste Kuning Anti-Hilang Fokus */}
            <TouchableOpacity
              onPress={paste}
              activeOpacity={0.7}
              style={{
                padding: 6,
                backgroundColor: '#FFD166',
                borderRadius: 8,
                borderWidth: 1.5,
                borderColor: '#111',
              }}
            >
            <Ionicons name="clipboard-outline" size={20} color="#111" />
            </TouchableOpacity>
          </View>
          
          {/* Tombol Plus Tetap Sama */}
          <Brut onPress={quickSave} bg="#FFD166" style={styles.plus}>
            {busy ? <ActivityIndicator color="#111" /> : <Ionicons name="add" size={34} color="#111" />}
          </Brut>
        </View>
        
        {frequent.length > 0 && (
          <View style={{ marginTop: 22 }}>
            <Text style={styles.freqTitle}>Link yang sering dibuka</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: FREQ_GAP, paddingRight: 20 }}
            >
              {frequent.map((l) => (
                <MiniLinkCard key={l.id} link={l} width={cardW} onPress={() => openLinkTracked(update, l)} />
              ))}
            </ScrollView>
          </View>
        )}
        
        {waiting > 0 && (
          <Brut onPress={() => open(UNSORTED)} bg="#E8F8F2" wrap={{ marginTop: 10 }} style={styles.banner}>
            <View style={styles.bell}>
              <Ionicons name="notifications-outline" size={26} color="#111" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.bannerTitle}>{waiting} simpanan menunggu diurutkan</Text>
              <Text style={styles.bannerSub}>Tinjau sekarang</Text>
            </View>
            <Ionicons name="chevron-forward" size={22} color="#111" />
          </Brut>
        )}

        {/* HEADER KOLEKSI & TOMBOL SORTIR */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 28, marginBottom: 12 }}>
          <Text style={[styles.section, { marginTop: 0, marginBottom: 0 }]}>Koleksiku</Text>
          <TouchableOpacity onPress={() => setSortOpen(true)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text style={{ fontWeight: '700', color: '#111' }}>
              {sortMode === 'newest' ? 'Terbaru' : sortMode === 'oldest' ? 'Terlama' : sortMode === 'az' ? 'A-Z' : 'Terakhir disimpan'}
            </Text>
            <Ionicons name="chevron-down" size={16} color="#111" />
          </TouchableOpacity>
        </View>

        {/* GRID KOLEKSI */}
        <View style={styles.grid}>
          {sortedCollections
            .filter(c => c.id !== UNSORTED || data.links.some(l => l.collectionId === UNSORTED))
            .map((c) => {
            const items = data.links.filter((l) => l.collectionId === c.id);
            const hasNew = items.some((l) => !l.seen);
            return (
              <View key={c.id} style={styles.cell}>
                <Brut onPress={() => open(c.id)} onLongPress={c.id === UNSORTED ? undefined : () => setActionCol(c)} style={styles.card}>
                  <View style={styles.cardTop}>
                    <View style={[styles.iconBox, { backgroundColor: c.color }]}>
                      <CollectionIcon icon={c.icon} size={26} />
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                      <Text style={styles.count}>{items.length} simpanan</Text>
                      {hasNew && <Text style={styles.badge}>BARU</Text>}
                    </View>
                  </View>
                  <Text style={styles.cardName} numberOfLines={2}>{c.name}</Text>
                </Brut>
              </View>
            );
          })}
        </View>
      </ScrollView>

      <CollectionForm visible={formOpen} onClose={() => setFormOpen(false)} onSave={addCollection} />
      
      {/* Modal Aksi Long Press */}
      <Sheet visible={!!actionCol} onClose={() => setActionCol(null)}>
        <Text style={styles.sheetTitle}>{actionCol?.name}</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 20 }}>
          
          {/* Tombol Edit */}
          <TouchableOpacity 
            onPress={() => { setEditOpen(true); }} 
            style={{ alignItems: 'center' }}
          >
            <View style={[styles.iconCircle, { backgroundColor: '#FFD166' }]}>
              <Ionicons name="pencil" size={24} color="#111" />
            </View>
            <Text style={styles.actionText}>Edit</Text>
          </TouchableOpacity>

          {/* Tombol Bagikan */}
          <TouchableOpacity 
            onPress={() => {
              if (!actionCol) return;
              const linksInCol = data.links.filter(l => l.collectionId === actionCol.id);
              if (linksInCol.length === 0) {
                alertDialog('Kosong', 'Folder ini belum ada link untuk dibagikan.');
                setActionCol(null);
                return;
              }
              const textToShare = `Koleksi: ${actionCol.name}\n\n` + 
                linksInCol.map((l, i) => `${i + 1}. ${l.title}\n${l.url}`).join('\n\n');
              Share.share({ message: textToShare });
              setActionCol(null);
            }} 
            style={{ alignItems: 'center' }}
          >
            <View style={[styles.iconCircle, { backgroundColor: '#9EC5FF' }]}>
              <Ionicons name="share-social" size={24} color="#111" />
            </View>
            <Text style={styles.actionText}>Bagikan</Text>
          </TouchableOpacity>

          {/* Tombol Hapus Permanen */}
          <TouchableOpacity 
            onPress={() => {
              if (!actionCol) return;
              const target = actionCol;
              const n = data.links.filter((l) => l.collectionId === target.id).length;
              setActionCol(null);
              setTimeout(() => {
                confirmDialog({
                  title: 'Hapus koleksi',
                  message: `Koleksi ini beserta semua isinya (${n} simpanan) akan dihapus permanen. Lanjutkan?`,
                  onConfirm: () =>
                    run(`Koleksi "${target.name}" dihapus`, data, () =>
                      update((d) => ({
                        ...d,
                        collections: d.collections.filter((col) => col.id !== target.id),
                        links: d.links.filter((l) => l.collectionId !== target.id),
                      }))
                    ),
                });
              }, 250);
            }}
            style={{ alignItems: 'center' }}
          >
            <View style={[styles.iconCircle, { backgroundColor: '#FF9A9A' }]}>
              <Ionicons name="trash" size={24} color="#111" />
            </View>
            <Text style={styles.actionText}>Hapus</Text>
          </TouchableOpacity>

        </View>
      </Sheet>

      {/* Form Edit Koleksi */}
      <EditCollectionForm
        visible={editOpen}
        onClose={() => { setEditOpen(false); setActionCol(null); }}
        onSave={updateCollection}
        initialData={actionCol}
      />

      {/* Modal Sortir */}
      <Sheet visible={sortOpen} onClose={() => setSortOpen(false)}>
        <Text style={styles.sheetTitle}>Urutkan koleksi</Text>
        {[
          { id: 'oldest', label: 'Terlama dulu' },
          { id: 'newest', label: 'Terbaru dulu' },
          { id: 'az', label: 'Nama A-Z' },
          { id: 'lastSaved', label: 'Terakhir disimpan' }
        ].map((opt) => (
          <TouchableOpacity 
            key={opt.id} 
            onPress={() => { setSortMode(opt.id as SortMode); setSortOpen(false); }}
            style={{ paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#E5E7EB', flexDirection: 'row', justifyContent: 'space-between' }}
          >
            <Text style={{ fontSize: 16, fontWeight: '600', color: '#111' }}>{opt.label}</Text>
            {sortMode === opt.id && <Ionicons name="checkmark" size={20} color="#111" />}
          </TouchableOpacity>
        ))}
      </Sheet>
      {bar}

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAFA' },
  topRow: { flexDirection: 'row', justifyContent: 'space-between' },
  headline: { fontSize: 36, fontWeight: '800', color: '#111', marginTop: 28, lineHeight: 44 },
  pasteRow: { flexDirection: 'row', gap: 10, marginTop: 24, alignItems: 'flex-start' },
  pasteBox: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, height: 58 },
  hash: { fontSize: 22, fontWeight: '800', color: '#111' },
  plus: { width: 58, height: 58, alignItems: 'center', justifyContent: 'center' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 },
  bell: {
    width: 48, height: 48, borderRadius: 12, backgroundColor: '#8FE3CF',
    borderWidth: 2.5, borderColor: '#111', alignItems: 'center', justifyContent: 'center',
  },
  bannerTitle: { fontSize: 16, fontWeight: '800', color: '#111' },
  bannerSub: { fontSize: 14, color: '#4B5563', marginTop: 2 },
  section: { fontSize: 22, fontWeight: '800', color: '#111', marginTop: 28, marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 },
  cell: { width: '50%', padding: 6 },
  card: { padding: 12, height: 150, justifyContent: 'space-between' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between' },
  iconBox: {
    width: 48, height: 48, borderRadius: 10, borderWidth: 2.5, borderColor: '#111',
    alignItems: 'center', justifyContent: 'center',
  },
  count: { fontSize: 12, color: '#4B5563' },
  badge: {
    fontSize: 11, fontWeight: '800', color: '#111', backgroundColor: '#FFD166',
    paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, overflow: 'hidden',
  },
  cardName: { fontSize: 17, fontWeight: '800', color: '#111' },
  sheetTitle: { fontSize: 20, fontWeight: '800', color: '#111', marginBottom: 12, textAlign: 'center' },
  iconCircle: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#FFD166', borderWidth: 2.5, borderColor: '#111', alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  actionText: { fontSize: 14, fontWeight: '700', color: '#111' },

  freqTitle: { fontSize: 17, fontWeight: '800', color: '#111', marginBottom: 12 },
miniThumb: {
  height: 60, alignItems: 'center', justifyContent: 'center',
  borderBottomWidth: 2, borderBottomColor: '#111',
},
miniLetter: { fontSize: 26, fontWeight: '800', color: '#111' },
miniTitle: { fontSize: 12, fontWeight: '700', color: '#111', lineHeight: 16, minHeight: 32 },
miniHost: { fontSize: 10, color: '#6B7280', marginTop: 4 },
});