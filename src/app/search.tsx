import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { ReactNode, useMemo, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ActionSheet, { SheetAction } from '../components/ActionSheet';
import { Brut, CollectionIcon, EditCollectionForm, FolderCard, useUndo } from '../components/ui';
import { TAG_COLORS } from '../lib/theme';
import { Collection, host, LinkItem, openLinkTracked, UNSORTED, useData } from '../lib/store';
import { confirmDialog } from '../components/ConfirmDialog';
import { shareCollection, shareLink } from '../lib/share';

// Tipe nama ikon Ionicons (sama seperti di lib/theme.ts).
type IconName = React.ComponentProps<typeof Ionicons>['name'];
// Isi halaman Cari saat kolom kosong: home = ringkasan, lalu salah satu tab dari kotak PUSTAKAMU
// (collections = Koleksi, links = Simpanan, pinned = Disematkan, tags = Tag).
type Mode = 'home' | 'collections' | 'links' | 'pinned' | 'tags';

// Kemiringan chip tag (derajat), dipakai bergantian supaya terlihat seperti ditempel acak.
const TILTS = [-3, 2, -1.5, 3];

/* ---------- Komponen kecil ---------- */

// Kartu: ketuk = buka, tekan lama = menu dari bawah
function Card({
  children, onPress, onLongPress, style,
}: { children: ReactNode; onPress: () => void; onLongPress?: () => void; style?: object }) {
  return (
    <TouchableOpacity
      style={style}
      activeOpacity={0.85}
      delayLongPress={350}
      onPress={onPress}
      onLongPress={onLongPress}
    >
      {children}
    </TouchableOpacity>
  );
}

// Judul bagian: ikon + tulisan huruf besar (mis. SIMPANAN).
function Section({ icon, title }: { icon: IconName; title: string }) {
  return (
    <View style={st.sectionRow}>
      <Ionicons name={icon} size={24} color="#111" />
      <Text style={st.sectionText}>{title}</Text>
    </View>
  );
}

// Tampilan kosong: ikon besar + pesan (mis. "Belum ada simpanan.").
function Empty({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={st.empty}>
      <Ionicons name={icon} size={64} color="#111" />
      <Text style={st.emptyText}>{text}</Text>
    </View>
  );
}

// KARTU LINK di halaman Cari. Dipakai di hasil pencarian, tab Simpanan/Disematkan/Tag, dan daftar BARU DISIMPAN.
// Ukuran: imageH = tinggi gambar (90). Tinggi judul dikunci 2 baris di gaya `cardTitle`.
// Label BARU (miring) muncul kalau link belum pernah dilihat; lencana pin muncul kalau disematkan.
// Kartu link ringkas (tinggi gambar dan judul dikunci, jadi semua kartu sama besar)
function LinkCardView({ link, col, imageH = 90 }: { link: LinkItem; col?: Collection; imageH?: number }) {
  const letter = (link.title || host(link.url)).trim().charAt(0).toUpperCase();
  return (
    <View style={{ paddingTop: 12 }}>
      <Brut>
        <View style={[st.thumbBox, { height: imageH, backgroundColor: link.image ? '#fff' : '#FFD166' }]}>
          {link.image ? (
            <Image source={{ uri: link.image }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
          ) : (
            <Text style={st.letter}>{letter}</Text>
          )}
          {col && (
            <View style={[st.pill, { backgroundColor: col.color }]}>
              <Text style={st.pillText} numberOfLines={1}>{col.name}</Text>
            </View>
          )}
        </View>
        <View style={st.info}>
          <Text style={st.cardTitle} numberOfLines={2}>{link.title}</Text>
          <View style={st.siteRow}>
            <View style={st.dot} />
            <Text style={st.site} numberOfLines={1}>{host(link.url)}</Text>
          </View>
        </View>
      </Brut>
      {!link.seen && <Text style={st.newTag}>BARU</Text>}
      {link.isPinned && (
        <View style={st.pinBadge}>
          <Ionicons name="pin" size={14} color="#111" />
        </View>
      )}
    </View>
  );
}

// Kartu folder di Cari: memakai FolderCard (ui.tsx) yang sama dengan beranda.
function CollectionCardView({ col, count, hasNew }: { col: Collection; count: number; hasNew: boolean }) {
  return <FolderCard col={col} count={count} hasNew={hasNew} />;
}

// Baris koleksi (dipakai di tab Koleksi pada kotak PUSTAKAMU): kotak ikon, nama, dan jumlah simpanan.
function CollectionRow({ col, count }: { col: Collection; count: number }) {
  return (
    <Brut style={st.rowCard}>
      <View style={[st.iconBox, { backgroundColor: col.color }]}>
        <CollectionIcon icon={col.icon} size={26} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={st.rowName} numberOfLines={1}>{col.name}</Text>
        <Text style={st.rowCount}>{count} simpanan</Text>
      </View>
    </Brut>
  );
}

// Chip tag berbentuk label bertali: tilt = kemiringan, color = warna, count = jumlah link yang memakai tag ini.
function TagChip({
  name, count, color, tilt, onPress,
}: { name: string; count: number; color: string; tilt: number; onPress?: () => void }) {
  return (
    <TouchableOpacity
      disabled={!onPress}
      activeOpacity={0.8}
      onPress={onPress}
      style={{ margin: 10, transform: [{ rotate: `${tilt}deg` }] }}
    >
      <View style={{ paddingRight: 5, paddingBottom: 5 }}>
        <View style={{ position: 'absolute', left: 5, top: 5, right: 0, bottom: 0, backgroundColor: '#111', borderRadius: 12 }} />
        <View style={[st.tagBody, { backgroundColor: color }]}>
          <View style={st.hole} />
          <Text style={st.tagName}>#{name}</Text>
          <View style={st.tagCount}>
            <Text style={st.tagCountText}>{count}</Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}

// Satu angka di kotak PUSTAKAMU (ikon + angka + nama). active = sedang dipilih (latar disorot). Diketuk = pindah tab.
function Stat({
  icon, value, label, active, onPress,
}: { icon: IconName; value: number; label: string; active: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7} style={[st.stat, active && st.statActive]}>
      <Ionicons name={icon} size={30} color="#111" />
      <Text style={st.statValue}>{value}</Text>
      <Text style={st.statLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

/* ---------- Layar utama ---------- */

// HALAMAN CARI (rute /search).
// Bagian atas: kotak pencarian. Di bawahnya: kotak PUSTAKAMU (empat angka yang bisa diketuk) dan isi halaman.
// Isi halaman berganti sesuai kondisi, lihat `let body` di bawah.
export default function SearchScreen() {
  const router = useRouter();
  const { data, update } = useData();
  const { run } = useUndo();

  // State:
  //   query   = kata kunci pencarian
  //   mode    = tab aktif (lihat type Mode)
  //   tag     = tag yang sedang dibuka di tab Tag (null = daftar semua tag)
  //   editCol = koleksi yang sedang diedit
  //   sheet   = isi menu tekan-lama yang sedang tampil (null = tertutup)
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<Mode>('home');
  const [tag, setTag] = useState<string | null>(null);
  const [editCol, setEditCol] = useState<Collection | null>(null);
  const [sheet, setSheet] = useState<{ title: string; actions: SheetAction[] } | null>(null);

  // q = kata kunci huruf kecil. colOf = cari koleksi dari id. countIn = jumlah link di koleksi.
  // hasNewIn = ada link belum dilihat. newest = semua link terbaru dulu. pinned = link yang disematkan.
  const q = query.trim().toLowerCase();
  const colOf = (id: string) => data.collections.find((c) => c.id === id);
  const countIn = (id: string) => data.links.filter((l) => l.collectionId === id).length;
  const hasNewIn = (id: string) => data.links.some((l) => l.collectionId === id && !l.seen);
  const newest = useMemo(() => [...data.links].sort((a, b) => b.createdAt - a.createdAt), [data.links]);
  const pinned = newest.filter((l) => l.isPinned);
  // Sama seperti beranda: "Belum Diurutkan" hanya tampil kalau ada isinya
  const visibleCols = data.collections.filter(
    (c) => c.id !== UNSORTED || data.links.some((l) => l.collectionId === UNSORTED)
  );

  // Hanya tag yang benar-benar terpasang di link
  const tagCounts = useMemo(() => {
    const m = new Map<string, number>();
    data.links.forEach((l) => l.tags.forEach((t) => m.set(t, (m.get(t) ?? 0) + 1)));
    return Array.from(m.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [data.links]);

  // Pindah halaman: openLink = detail link, openCol = detail koleksi, pick = ganti tab (sekaligus mengosongkan pencarian).
  const openLink = (id: string) => router.push({ pathname: '/link/[id]', params: { id } });
  const openCol = (id: string) => router.push({ pathname: '/collection/[id]', params: { id } });
  const pick = (m: Mode) => {
    setQuery('');
    setTag(null);
    setMode(m);
  };

  /* --- aksi --- */
  // Sematkan / lepas sematan sebuah link.
  const togglePin = (l: LinkItem) =>
    update((d) => ({ ...d, links: d.links.map((x) => (x.id === l.id ? { ...x, isPinned: !x.isPinned } : x)) }));

  // Hapus link: ada konfirmasi dan bisa di-urungkan.
  const deleteLink = (l: LinkItem) =>
    confirmDialog({
      title: 'Hapus link',
      message: 'Hapus link ini secara permanen?',
      onConfirm: () =>
        run('Link dihapus', data, () =>
          update((d) => ({ ...d, links: d.links.filter((x) => x.id !== l.id) }))
        ),
    });

  // Bagikan isi sebuah koleksi (format ada di lib/share.ts).
  const shareCol = (c: Collection) =>
    shareCollection(c, data.links.filter((l) => l.collectionId === c.id));

  // Hapus koleksi beserta semua link di dalamnya (konfirmasi + bisa di-urungkan).
  const deleteCol = (c: Collection) =>
    confirmDialog({
      title: 'Hapus koleksi',
      message: `Koleksi ini beserta semua isinya (${countIn(c.id)} simpanan) akan dihapus permanen. Lanjutkan?`,
      onConfirm: () =>
        run(`Koleksi "${c.name}" dihapus`, data, () =>
          update((d) => ({
            ...d,
            collections: d.collections.filter((x) => x.id !== c.id),
            links: d.links.filter((x) => x.collectionId !== c.id),
          }))
        ),
    });

  // Simpan hasil edit koleksi (nama, warna, ikon).
  const saveEdit = (c: Omit<Collection, 'id'>) => {
    if (!editCol) return;
    const id = editCol.id;
    update((d) => ({ ...d, collections: d.collections.map((x) => (x.id === id ? { ...x, ...c } : x)) }));
  };

  /* --- isi menu tekan lama (menu dari bawah) --- */
  const linkActions = (l: LinkItem): SheetAction[] => [
    { icon: 'open-outline', label: 'Buka', tone: 'open', onPress: () => openLinkTracked(update, l) },
    { icon: l.isPinned ? 'pin' : 'pin-outline', label: l.isPinned ? 'Lepas Pin' : 'Sematkan', tone: 'pin', onPress: () => togglePin(l) },
    { icon: 'share-social-outline', label: 'Bagikan', tone: 'share', onPress: () => shareLink(l) },
    { icon: 'trash-outline', label: 'Hapus', tone: 'danger', onPress: () => deleteLink(l) },
  ];

  const colActions = (c: Collection): SheetAction[] => {
    const share: SheetAction = { icon: 'share-social-outline', label: 'Bagikan', tone: 'share', onPress: () => shareCol(c) };
    return c.id === UNSORTED
      ? [share]
      : [
          { icon: 'pencil', label: 'Edit', tone: 'edit', onPress: () => setEditCol(c) },
          share,
          { icon: 'trash-outline', label: 'Hapus', tone: 'danger', onPress: () => deleteCol(c) },
        ];
  };

  /* --- daftar kartu --- */
  // Grid dua kolom berisi kartu link. Ketuk = buka detail, tekan lama = menu aksi.
  const linkGrid = (items: LinkItem[]) => (
    <View style={st.grid}>
      {items.map((l) => (
        <View key={l.id} style={st.cell}>
          <Card
            onPress={() => openLink(l.id)}
            onLongPress={() => setSheet({ title: l.title, actions: linkActions(l) })}
          >
            <LinkCardView link={l} col={colOf(l.collectionId)} />
          </Card>
        </View>
      ))}
    </View>
  );

  // Grid dua kolom berisi kartu folder. Ketuk = buka koleksi, tekan lama = menu aksi.
  const colGrid = (items: Collection[]) => (
    <View style={st.grid}>
      {items.map((c) => (
        <View key={c.id} style={st.cell}>
          <Card
            onPress={() => openCol(c.id)}
            onLongPress={() => setSheet({ title: c.name, actions: colActions(c) })}
          >
            <CollectionCardView col={c} count={countIn(c.id)} hasNew={hasNewIn(c.id)} />
          </Card>
        </View>
      ))}
    </View>
  );

  /* --- isi halaman sesuai kondisi --- */
  // `body` = isi halaman, dipilih berdasarkan kondisi (urutan prioritas):
  //   1. ada kata kunci   -> hasil pencarian (koleksi + simpanan yang cocok)
  //   2. tab Koleksi      -> daftar semua koleksi
  //   3. tab Simpanan     -> semua link
  //   4. tab Disematkan   -> link yang disematkan
  //   5. tab Tag          -> daftar tag, atau isi satu tag kalau sudah dipilih
  //   6. selain itu       -> ringkasan: daftar BARU DISIMPAN
  let body: ReactNode;

  if (q) {
    // Hasil pencarian: judul link dan nama folder saja
    const cols = visibleCols.filter((c) => c.name.toLowerCase().includes(q));
    const links = newest.filter((l) => l.title.toLowerCase().includes(q));
    body =
      cols.length + links.length === 0 ? (
        <Empty icon="search" text={`Tidak ada hasil untuk "${query.trim()}"`} />
      ) : (
        <>
          {cols.length > 0 && (
            <>
              <Section icon="folder-outline" title="KOLEKSI" />
              {colGrid(cols)}
            </>
          )}
          {links.length > 0 && (
            <>
              <Section icon="bookmark-outline" title="SIMPANAN" />
              {linkGrid(links)}
            </>
          )}
        </>
      );
  } else if (mode === 'collections') {
    // Daftar folder: cukup diketuk, tanpa menu tekan lama
    body = (
      <View>
        {visibleCols.map((c) => (
          <Card key={c.id} style={{ marginBottom: 6 }} onPress={() => openCol(c.id)}>
            <CollectionRow col={c} count={countIn(c.id)} />
          </Card>
        ))}
      </View>
    );
  } else if (mode === 'links') {
    body = (
      <>
        <Section icon="bookmark-outline" title="SIMPANAN" />
        {newest.length ? linkGrid(newest) : <Empty icon="bookmark-outline" text="Belum ada simpanan." />}
      </>
    );
  } else if (mode === 'pinned') {
    body = (
      <>
        <Section icon="bookmark-outline" title="SIMPANAN" />
        {pinned.length ? linkGrid(pinned) : <Empty icon="pin-outline" text="Belum ada link yang disematkan." />}
      </>
    );
  } else if (mode === 'tags') {
    if (tag) {
      const idx = tagCounts.findIndex(([t]) => t === tag);
      body = (
        <>
          <View style={st.tagHeader}>
            <Brut onPress={() => setTag(null)} radius={12} style={st.backSq}>
              <Ionicons name="chevron-back" size={22} color="#111" />
            </Brut>
            <TagChip name={tag} count={tagCounts[idx]?.[1] ?? 0} color={TAG_COLORS[Math.max(idx, 0) % TAG_COLORS.length]} tilt={0} />
          </View>
          <Section icon="bookmark-outline" title="SIMPANAN" />
          {linkGrid(newest.filter((l) => l.tags.includes(tag)))}
        </>
      );
    } else {
      body = (
        <>
          <Section icon="pricetag-outline" title="TAG" />
          {tagCounts.length ? (
            <View style={st.tagWrap}>
              {tagCounts.map(([t, n], i) => (
                <TagChip
                  key={t}
                  name={t}
                  count={n}
                  color={TAG_COLORS[i % TAG_COLORS.length]}
                  tilt={TILTS[i % TILTS.length]}
                  onPress={() => setTag(t)}
                />
              ))}
            </View>
          ) : (
            <Empty icon="pricetag-outline" text="Belum ada tag yang dipasang di link." />
          )}
        </>
      );
    }
  } else {
    body = (
      <>
        {newest.length > 0 && (
          <>
            <Section icon="time-outline" title="BARU DISIMPAN" />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingRight: 20, gap: 12 }}
            >
              {newest.slice(0, 10).map((l) => (
                <Card
                  key={l.id}
                  style={{ width: 165 }}
                  onPress={() => openLink(l.id)}
                  onLongPress={() => setSheet({ title: l.title, actions: linkActions(l) })}
                >
                  <LinkCardView link={l} col={colOf(l.collectionId)} />
                </Card>
              ))}
            </ScrollView>
          </>
        )}
        <Empty icon="search" text="Ketik sesuatu untuk mencari..." />
      </>
    );
  }

  return (
    // Susunan layar: header pencarian di atas, ScrollView berisi PUSTAKAMU + isi halaman, lalu menu tekan-lama dan form edit.
    <SafeAreaView style={st.container}>
      {/* HEADER: kotak pencarian (kiri, ada tombol Bersihkan) dan tombol Batal (kanan). */}
      <View style={st.headerWrap}>
        <Brut wrap={{ flex: 1 }} style={st.searchBox}>
          <Ionicons name="search" size={26} color="#111" />
          <TextInput
            style={st.searchInput}
            placeholder="Cari koleksi atau simpanan..."
            placeholderTextColor="#9CA3AF"
            value={query}
            onChangeText={setQuery}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => setQuery('')} style={st.clearBtn}>
              <Text style={st.clearText}>Bersihkan</Text>
            </TouchableOpacity>
          )}
        </Brut>
        <Brut onPress={() => router.back()} style={st.cancel}>
          <Text style={st.cancelText}>Batal</Text>
        </Brut>
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 80 }} keyboardShouldPersistTaps="handled">
        {/* PUSTAKAMU */}
        <Brut bg="#FFD166" wrap={{ marginBottom: 24 }} style={{ padding: 18 }}>
          <View style={st.statsHead}>
            <Text style={st.statsTitle}>PUSTAKAMU</Text>
            {!q && mode !== 'home' && (
              <TouchableOpacity onPress={() => pick('home')} style={st.summaryBtn}>
                <Text style={st.summaryText}>Ringkasan</Text>
              </TouchableOpacity>
            )}
          </View>
          <View style={st.statsRow}>
            <Stat icon="folder-outline" value={visibleCols.length} label="Koleksi" active={!q && mode === 'collections'} onPress={() => pick('collections')} />
            <View style={st.sep} />
            <Stat icon="book-outline" value={data.links.length} label="Simpanan" active={!q && mode === 'links'} onPress={() => pick('links')} />
            <View style={st.sep} />
            <Stat icon="pin-outline" value={pinned.length} label="Disematkan" active={!q && mode === 'pinned'} onPress={() => pick('pinned')} />
            <View style={st.sep} />
            <Stat icon="pricetag-outline" value={tagCounts.length} label="Tag" active={!q && mode === 'tags'} onPress={() => pick('tags')} />
          </View>
        </Brut>

        {/* Isi halaman (dipilih oleh `let body` di atas). */}
        {body}
      </ScrollView>

      {/* Menu tekan-lama untuk link/folder yang ditekan lama. */}
      <ActionSheet
        visible={!!sheet}
        title={sheet?.title ?? ''}
        actions={sheet?.actions ?? []}
        onClose={() => setSheet(null)}
      />

      {/* Form edit koleksi (dibuka dari menu tekan-lama folder). */}
      <EditCollectionForm
        visible={!!editCol}
        onClose={() => setEditCol(null)}
        onSave={saveEdit}
        initialData={editCol}
      />
    </SafeAreaView>
  );
}

// GAYA halaman Cari. Ubah angkanya untuk mengatur ukuran, jarak, dan warna.
const st = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAFA' },

  // Header pencarian: searchBox (tinggi 52), cancel = tombol Batal.
  headerWrap: {
    backgroundColor: '#fff', flexDirection: 'row', alignItems: 'flex-start', gap: 10,
    paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 2.5, borderBottomColor: '#111',
  },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, height: 52 },
  searchInput: { flex: 1, fontSize: 16, color: '#111' },
  clearBtn: { borderWidth: 1.5, borderColor: '#111', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5, backgroundColor: '#fff' },
  clearText: { fontSize: 13, fontWeight: '700', color: '#111' },
  cancel: { height: 52, paddingHorizontal: 16, justifyContent: 'center' },
  cancelText: { fontSize: 16, fontWeight: '800', color: '#111' },

  // Kotak PUSTAKAMU: stat = satu angka, statActive = sorotan saat dipilih, sep = garis pemisah antar angka.
  statsHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 36 },
  statsTitle: { fontSize: 16, fontWeight: '800', color: '#111' },
  summaryBtn: { backgroundColor: '#fff', borderWidth: 2, borderColor: '#111', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  summaryText: { fontSize: 14, fontWeight: '700', color: '#111' },
  statsRow: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
  stat: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 12, gap: 4 },
  statActive: { backgroundColor: 'rgba(255,255,255,0.45)' },
  statValue: { fontSize: 30, fontWeight: '800', color: '#111' },
  statLabel: { fontSize: 13, fontWeight: '600', color: '#111' },
  sep: { width: 2, height: 56, backgroundColor: '#C9962B' },

  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, marginBottom: 12 },
  sectionText: { fontSize: 16, fontWeight: '800', color: '#111', letterSpacing: 0.5 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 },
  cell: { width: '50%', padding: 6 },
  empty: { alignItems: 'center', marginTop: 60, gap: 14 },
  emptyText: { fontSize: 17, fontWeight: '600', color: '#9CA3AF', textAlign: 'center' },

  iconBox: {
    width: 48, height: 48, borderRadius: 10, borderWidth: 2.5, borderColor: '#111',
    alignItems: 'center', justifyContent: 'center',
  },
  rowCard: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12 },
  rowName: { fontSize: 17, fontWeight: '800', color: '#111' },
  rowCount: { fontSize: 14, color: '#4B5563', marginTop: 2 },

  // Kartu link: thumbBox = area gambar, pill = label nama folder di atas gambar, cardTitle = judul (tinggi 32 = dua baris,
  // dikunci supaya semua kartu sama besar), siteRow = baris nama situs, newTag = label BARU miring, pinBadge = lencana pin.
  thumbBox: { borderBottomWidth: 2.5, borderBottomColor: '#111', alignItems: 'center', justifyContent: 'center' },
  letter: { fontSize: 32, fontWeight: '800', color: '#111' },
  pill: { position: 'absolute', left: 8, bottom: 6, maxWidth: '85%', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  pillText: { fontSize: 12, fontWeight: '800', color: '#111' },
  info: { padding: 8 },
  // Tinggi judul dikunci dua baris supaya semua kartu sama besar, walau judulnya hanya satu baris
  cardTitle: { fontSize: 13, lineHeight: 16, height: 32, fontWeight: '700', color: '#111' },
  siteRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, height: 16 },
  dot: { width: 14, height: 14, borderRadius: 7, backgroundColor: '#D1D5DB' },
  site: { flex: 1, fontSize: 12, color: '#4B5563' },
  newTag: {
    position: 'absolute', top: 2, left: -4, fontSize: 12, fontWeight: '800', color: '#111',
    backgroundColor: '#FFD166', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, overflow: 'hidden',
    transform: [{ rotate: '-12deg' }],
  },
  pinBadge: {
    position: 'absolute', top: 2, right: 4, width: 26, height: 26, borderRadius: 6,
    backgroundColor: '#FFD166', borderWidth: 2, borderColor: '#111', alignItems: 'center', justifyContent: 'center',
  },

  // Chip tag: tagWrap = susunan, tagBody = bentuk label, hole = lubang tali, tagCount = bulatan jumlah.
  tagWrap: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', paddingVertical: 12 },
  tagBody: {
    flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 2.5, borderColor: '#111',
    borderRadius: 12, paddingVertical: 10, paddingLeft: 14, paddingRight: 12,
  },
  hole: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#fff', borderWidth: 2, borderColor: '#111' },
  tagName: { fontSize: 20, fontWeight: '800', color: '#111' },
  tagCount: {
    width: 30, height: 30, borderRadius: 15, backgroundColor: '#fff', borderWidth: 2, borderColor: '#111',
    alignItems: 'center', justifyContent: 'center',
  },
  tagCountText: { fontSize: 15, fontWeight: '800', color: '#111' },
  tagHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  backSq: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
});
