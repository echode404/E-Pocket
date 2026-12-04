/**
 * app/links.tsx: BERANDA SIMPAN LINK
 *
 * Halaman utama fitur Simpan Link: simpan cepat, daftar link yang sering/baru dibuka,
 * banner "menunggu diurutkan", dan grid Koleksiku.
 *
 * Mau ubah apa?
 *   - Ukuran kartu folder         -> ui.tsx (FolderCard / folderBody.height)
 *   - Ukuran banner notifikasi    -> `banner` dan `bell` di GAYA (bawah file)
 *   - Jumlah link Sering Dibuka   -> MAX_FREQUENT (atas file)
 */

import { Image, Keyboard, useWindowDimensions, ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Brut, CollectionForm, EditCollectionForm, FolderCard, IconBtn, PasteButton, Sheet, useUndo } from '../components/ui';
import { addCollectionTo, addLinkTo, Collection, collectionCreatedAt, host, LinkItem, openLinkTracked, UNSORTED, useData, usePersistedState } from '../lib/store';
import { confirmDialog } from '../components/ConfirmDialog';
import { shareCollection } from '../lib/share';

// Pilihan urutan koleksi di beranda (menu "Koleksiku" di kanan). Pilihannya diingat.
type CollectionSort = 'newest' | 'oldest' | 'az' | 'lastSaved';
// Dua cara mengurutkan daftar link yang pernah dibuka: frequent = paling sering dibuka, recent = paling baru dibuka.
type LinkSort = 'frequent' | 'recent';

// Tulisan judul daftar sesuai urutannya (ketuk judul untuk berganti).
const LINK_SORT_LABEL: Record<LinkSort, string> = {
  frequent: 'Sering Dibuka',
  recent: 'Baru Dibuka',
};

// Pengaturan daftar link yang pernah dibuka:
//   MAX_FREQUENT = maksimal berapa link ditampilkan
//   MIN_OPENS    = minimal berapa kali dibuka agar masuk daftar
//   FREQ_GAP     = jarak antar kartu
const MAX_FREQUENT = 10; // maksimal link yang ditampilkan
const MIN_OPENS = 1;     // minimal berapa kali dibuka agar masuk daftar
const FREQ_GAP = 10;

// Dipakai di daftar Sering Dibuka / Baru Dibuka. Gaya: miniThumb (gambar), miniTitle, miniHost di bagian GAYA.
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

// BERANDA SIMPAN LINK (rute /links). Dari atas ke bawah:
//   1. tombol atas  2. judul besar  3. kolom simpan cepat  4. daftar Sering/Baru Dibuka
//   5. banner "menunggu diurutkan"  6. grid Koleksiku
export default function LinksHome() {
  const router = useRouter();
  const { data, update } = useData();
  const { run } = useUndo();
  // State:
  //   url       = isi kolom simpan cepat
  //   busy      = sedang menyimpan (tombol + menampilkan putaran)
  //   inputRef  = untuk memfokuskan kolom setelah tombol paste
  //   formOpen  = form buat koleksi baru tampil
  //   actionCol = koleksi yang ditekan lama (menu Edit/Bagikan/Hapus)
  //   editOpen  = form edit koleksi tampil
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<TextInput>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [actionCol, setActionCol] = useState<Collection | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  // Sortir koleksi dan sortir daftar link yang pernah dibuka (keduanya diingat)
  const [sortMode, setSortMode] = usePersistedState<CollectionSort>('home_sort', 'newest');
  const [sortOpen, setSortOpen] = useState(false);
  const [linkSort, setLinkSort] = usePersistedState<LinkSort>('home_link_sort', 'frequent');

  // waiting = jumlah link di "Belum Diurutkan" (untuk banner). open(id) = buka halaman sebuah koleksi.
  const waiting = data.links.filter((l) => l.collectionId === UNSORTED).length;
  const open = (id: string) => router.push({ pathname: '/collection/[id]', params: { id } });

  const { width } = useWindowDimensions();
  // 3,5 kartu muat di layar: 3 penuh + setengah kartu keempat sebagai petunjuk bisa digeser
  const cardW = Math.floor((width - 40 - FREQ_GAP * 3) / 3.5);

  // "Sering Dibuka": paling banyak dibuka dulu. "Baru Dibuka": paling baru dibuka dulu.
  const byOpenCount = (a: LinkItem, b: LinkItem) =>
    (b.openCount ?? 0) - (a.openCount ?? 0) || (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0);
  const byLastOpened = (a: LinkItem, b: LinkItem) => (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0);
  const frequent = data.links
    .filter((l) => (l.openCount ?? 0) >= MIN_OPENS && !!l.lastOpenedAt)
    .sort(linkSort === 'frequent' ? byOpenCount : byLastOpened)
    .slice(0, MAX_FREQUENT);

  // Tombol tempel: isi kolom dengan teks dari clipboard
  const paste = async () => {
    const text = await Clipboard.getStringAsync();
    if (text) {
      setUrl(text.trim());
      inputRef.current?.focus();
    }
  };

  // Tombol +: simpan link ke "Belum Diurutkan", lalu buka folder itu
  const quickSave = async () => {
    if (busy) return; // abaikan ketukan kedua saat link masih diproses
    setBusy(true);
    const ok = await addLinkTo(data, update, url, UNSORTED);
    setBusy(false);
    if (ok) {
      setUrl('');
      Keyboard.dismiss();
      open(UNSORTED);
    }
  };

  // Membuat koleksi baru dari form (ikon folder di kanan-atas).
  const addCollection = (c: Omit<Collection, 'id'>) => update((d) => addCollectionTo(d, c));

  // Simpan hasil edit koleksi yang sedang dipilih (nama, warna, ikon)
  const updateCollection = (c: Omit<Collection, 'id'>) => {
    if (!actionCol) return;
    update((d) => ({
      ...d,
      collections: d.collections.map((col) => (col.id === actionCol.id ? { ...col, ...c } : col)),
    }));
  };

  // Waktu link terbaru yang disimpan di sebuah koleksi (0 kalau kosong)
  const latestLinkTime = (colId: string) => {
    const times = data.links.filter((l) => l.collectionId === colId).map((l) => l.createdAt);
    return times.length > 0 ? Math.max(...times) : 0;
  };

  // "Belum Diurutkan" selalu paling depan dan tidak ikut disortir; koleksi lain disortir sesuai pilihan
  const unsortedCollection = data.collections.find((c) => c.id === UNSORTED);
  const sortedOthers = data.collections
    .filter((c) => c.id !== UNSORTED)
    .sort((a, b) => {
      if (sortMode === 'az') return a.name.localeCompare(b.name);
      if (sortMode === 'lastSaved') return latestLinkTime(b.id) - latestLinkTime(a.id);
      const timeA = collectionCreatedAt(a);
      const timeB = collectionCreatedAt(b);
      return sortMode === 'newest' ? timeB - timeA : timeA - timeB;
    });
  const sortedCollections = unsortedCollection ? [unsortedCollection, ...sortedOthers] : sortedOthers;

  return (
    // Seluruh beranda ada dalam satu ScrollView (bisa digeser).
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
        {/* BARIS ATAS: tombol home (kembali ke menu utama) di kiri; tombol folder-baru dan cari di kanan. */}
        <View style={styles.topRow}>
          <IconBtn
            name="home-outline"
            onPress={() => router.dismissAll()}
          />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <IconBtn name="folder-open-outline" onPress={() => setFormOpen(true)} />
            <IconBtn name="search" onPress={() => router.push('/search')} />
          </View>
        </View>

        {/* JUDUL BESAR. Ukuran huruf: `headline` di bagian GAYA. */}
        <Text style={styles.headline}>Simpan sekarang.{'\n'}Temukan kapan saja.</Text>

        {/* KOLOM SIMPAN CEPAT: kotak ketik (kiri) + tombol + kuning (kanan). Tinggi keduanya 58 dan harus sama (pasteBox & plus). */}
        <View style={styles.pasteRow}>
          {/* Kotak input. Brut tanpa onPress hanya View biasa, jadi fokus keyboard tidak hilang */}
          <Brut wrap={{ flex: 1 }} style={styles.pasteBox}>
            <Text style={styles.hash}>#</Text>
            <TextInput
              ref={inputRef}
              style={{ flex: 1, fontSize: 15 }}
              placeholder="Tempel link untuk simpan cepat"
              value={url}
              onChangeText={setUrl}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              blurOnSubmit={false}
            />
            <PasteButton onPress={paste} />
          </Brut>

          {/* Tombol tambah */}
          <Brut onPress={quickSave} bg="#FFD166" style={styles.plus}>
            {busy ? <ActivityIndicator color="#111" /> : <Ionicons name="add" size={34} color="#111" />}
          </Brut>
        </View>

        {/* DAFTAR SERING DIBUKA / BARU DIBUKA. Ketuk judulnya untuk berganti urutan. Hanya tampil kalau sudah ada link yang pernah dibuka. */}
        {frequent.length > 0 && (
          <View style={{ marginTop: 22 }}>
            <TouchableOpacity
              onPress={() => setLinkSort(linkSort === 'frequent' ? 'recent' : 'frequent')}
              activeOpacity={0.7}
              hitSlop={8}
              style={styles.freqHeader}
            >
              <Text style={styles.freqTitle}>{LINK_SORT_LABEL[linkSort]}</Text>
              <Ionicons name="swap-vertical" size={18} color="#111" />
            </TouchableOpacity>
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

        {/* BANNER "N simpanan menunggu diurutkan" -> membuka folder Belum Diurutkan. Ukuran: `banner` dan `bell` di bagian GAYA. */}
        {waiting > 0 && (
          <Brut onPress={() => open(UNSORTED)} bg="#E8F8F2" wrap={{ marginTop: 10 }} style={styles.banner}>
            <View style={styles.bell}>
              <Ionicons name="notifications-outline" size={20} color="#111" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.bannerTitle}>{waiting} simpanan menunggu diurutkan</Text>
              <Text style={styles.bannerSub}>Tinjau sekarang</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#111" />
          </Brut>
        )}

        {/* HEADER KOLEKSI & TOMBOL SORTIR */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 20, marginBottom: 12 }}>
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
            .filter((c) => c.id !== UNSORTED || data.links.some((l) => l.collectionId === UNSORTED))
            .map((c) => {
              const items = data.links.filter((l) => l.collectionId === c.id);
              const hasNew = items.some((l) => !l.seen);
              return (
                <View key={c.id} style={styles.cell}>
                  <FolderCard
                    col={c}
                    count={items.length}
                    hasNew={hasNew}
                    onPress={() => open(c.id)}
                    onLongPress={c.id === UNSORTED ? undefined : () => setActionCol(c)}
                  />
                </View>
              );
            })}
        </View>
      </ScrollView>

      {/* Form buat koleksi baru. */}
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
              shareCollection(actionCol, data.links.filter((l) => l.collectionId === actionCol.id));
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
            onPress={() => { setSortMode(opt.id as CollectionSort); setSortOpen(false); }}
            style={{ paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#E5E7EB', flexDirection: 'row', justifyContent: 'space-between' }}
          >
            <Text style={{ fontSize: 16, fontWeight: '600', color: '#111' }}>{opt.label}</Text>
            {sortMode === opt.id && <Ionicons name="checkmark" size={20} color="#111" />}
          </TouchableOpacity>
        ))}
      </Sheet>
    </SafeAreaView>
  );
}

// GAYA beranda. Ubah angkanya untuk mengatur ukuran, jarak, dan warna.
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAFA' },
  topRow: { flexDirection: 'row', justifyContent: 'space-between' },
  // Judul besar "Simpan sekarang." (fontSize = ukuran huruf).
  headline: { fontSize: 36, fontWeight: '800', color: '#111', marginTop: 28, lineHeight: 44 },
  // Baris kolom simpan cepat + tombol +. gap = jarak keduanya.
  pasteRow: { flexDirection: 'row', gap: 10, marginTop: 24, alignItems: 'flex-start' },
  // Tombol +. width/height 58 harus sama dengan pasteBox.height supaya sejajar.
  plus: { width: 58, height: 58, alignItems: 'center', justifyContent: 'center' },
  // Kotak ketik simpan cepat. height: 58 (samakan dengan plus).
  pasteBox: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, height: 58 },
  hash: { fontSize: 20, fontWeight: '800', color: '#111', marginRight: 2 },
  // Banner menunggu diurutkan: padding = tinggi/rapatnya; bell = kotak ikon lonceng; bannerTitle/bannerSub = ukuran tulisan.
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 10 },
  bell: {
    width: 36, height: 36, borderRadius: 10, backgroundColor: '#8FE3CF',
    borderWidth: 2.5, borderColor: '#111', alignItems: 'center', justifyContent: 'center',
  },
  bannerTitle: { fontSize: 14, fontWeight: '800', color: '#111' },
  bannerSub: { fontSize: 12, color: '#4B5563', marginTop: 1 },
  section: { fontSize: 22, fontWeight: '800', color: '#111', marginTop: 28, marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 },
  // Satu sel grid koleksi. width '50%' = 2 kolom. Mau 3 kolom? ganti '33.33%' (kartu jadi lebih kecil).
  cell: { width: '50%', padding: 6 },
  sheetTitle: { fontSize: 20, fontWeight: '800', color: '#111', marginBottom: 12, textAlign: 'center' },
  iconCircle: {
    width: 56, height: 56, borderRadius: 28, backgroundColor: '#FFD166', borderWidth: 2.5, borderColor: '#111',
    alignItems: 'center', justifyContent: 'center', marginBottom: 8,
  },
  actionText: { fontSize: 14, fontWeight: '700', color: '#111' },

  // Judul daftar Sering/Baru Dibuka. miniThumb dan seterusnya = kartu kecil di dalamnya.
  freqHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginBottom: 12 },
  freqTitle: { fontSize: 17, fontWeight: '800', color: '#111' },
  miniThumb: {
    height: 60, alignItems: 'center', justifyContent: 'center',
    borderBottomWidth: 2, borderBottomColor: '#111',
  },
  miniLetter: { fontSize: 26, fontWeight: '800', color: '#111' },
  miniTitle: { fontSize: 12, fontWeight: '700', color: '#111', lineHeight: 16, minHeight: 32 },
  miniHost: { fontSize: 10, color: '#6B7280', marginTop: 4 },
});
