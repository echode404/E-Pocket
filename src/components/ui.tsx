/**
 * ui.tsx: KOMPONEN TAMPILAN YANG DIPAKAI BERSAMA
 *
 * Isi (urut dari atas):
 *   Brut             kotak bergaya neo-brutalism (garis hitam + bayangan keras)
 *   IconBtn          tombol ikon persegi kecil
 *   CollectionIcon   ikon sebuah koleksi
 *   PasteButton      tombol tempel kuning
 *   FolderCard       kartu folder (beranda dan Cari)
 *   Sheet            kotak yang naik dari bawah layar (dasar semua menu)
 *   MenuRow          satu baris di menu
 *   CollectionPicker menu "Pindahkan ke koleksi"
 *   CollectionForm / EditCollectionForm   form tambah / edit koleksi
 *   useUndo / UndoHost                    fitur URUNGKAN
 *
 * Gaya (ukuran, warna, jarak) semuanya ada di `const s = StyleSheet.create` di bagian paling bawah.
 */

import { Ionicons } from '@expo/vector-icons';
import { ReactNode, useEffect, useRef, useState } from 'react';
import {
  Animated, Dimensions, Keyboard, Modal, Pressable, ScrollView, StyleProp, StyleSheet, Text, TextInput,
  TouchableOpacity, useWindowDimensions, View, ViewStyle,
} from 'react-native';
import { useLocked } from '../lib/lock';
import { clearUndo, Collection, Data, restoreData, showUndo, subscribeUndo, UndoItem } from '../lib/store';
import { COLLECTION_COLORS, COLLECTION_ICONS, DEFAULT_ICON, IconName, normalizeIcon } from '../lib/theme';

// Properti Brut:
//   children      : isi kotak
//   style         : gaya KOTAK DEPAN (padding, tinggi, dll.)
//   wrap          : gaya PEMBUNGKUS LUAR (margin, lebar, flex)
//   onPress/onLongPress : ketuk / tekan lama (kalau tidak ada, kotak tidak bisa diketuk)
//   bg            : warna latar kotak (bawaan putih)
//   radius        : kelengkungan sudut (bawaan 16)
type BrutProps = {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  wrap?: StyleProp<ViewStyle>;
  onPress?: () => void;
  onLongPress?: () => void;
  bg?: string;
  radius?: number;
};

// BRUT: kotak bergaya "neo-brutalism" yang dipakai di hampir semua tampilan aplikasi:
// garis tepi hitam tebal + bayangan hitam keras di kanan-bawah.
//
// Cara kerja: ada dua lapisan. Lapisan belakang berwarna hitam digeser 5 piksel ke kanan-bawah (itulah
// bayangannya), lapisan depan adalah kotak berwarna dengan garis tepi.
//   - Bayangan lebih tebal/tipis?  ubah angka 5 (paddingRight/paddingBottom dan left/top, harus sama)
//   - Garis tepi lebih tebal?      ubah borderWidth (2.5)
//
// Contoh: <Brut bg="#FFD166" radius={12} onPress={...} style={{ padding: 14 }}>isi</Brut>
export function Brut({ children, style, wrap, onPress, onLongPress, bg = '#fff', radius = 16 }: BrutProps) {
  // Kalau ada onPress/onLongPress, kotak bisa diketuk (TouchableOpacity). Kalau tidak, hanya View biasa.
  // Itu sebabnya Brut tanpa onPress aman membungkus kolom ketik (fokus keyboard tidak hilang).
  const Wrapper: any = onPress || onLongPress ? TouchableOpacity : View;
  return (
    <Wrapper
      onPress={onPress}
      onLongPress={onLongPress}
      activeOpacity={0.85}
      style={[{ paddingRight: 5, paddingBottom: 5 }, wrap]}
    >
      {/* Lapisan belakang = bayangan hitam. */}
      <View
        style={{
          position: 'absolute', left: 5, top: 5, right: 0, bottom: 0,
          backgroundColor: '#111', borderRadius: radius,
        }}
      />
      {/* Lapisan depan = kotak berwarna dengan garis tepi. overflow hidden membuat isinya ikut terpotong mengikuti sudut melengkung. */}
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

// Tombol persegi kecil (46x46) berisi satu ikon. Dipakai di header: kembali, titik tiga, home, folder baru, cari, edit judul.
// Contoh: <IconBtn name="search" onPress={...} />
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

// Warna dan ukuran tombol: lihat gaya `pasteBtn` di bagian GAYA paling bawah file ini.
// Tombol tempel (paste) kuning: dipakai di beranda dan di form tambah link supaya tampilannya sama persis
export function PasteButton({ onPress }: { onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7} hitSlop={8} style={s.pasteBtn}>
      <Ionicons name="clipboard-outline" size={20} color="#111" />
    </TouchableOpacity>
  );
}

// FOLDERCARD
// Dipakai di: beranda (grid Koleksiku) dan halaman Cari (daftar koleksi).
// Props: col (koleksinya), count (jumlah simpanan), hasNew (tampilkan label BARU), onPress, onLongPress.
// Ukuran: tinggi kartu = folderBody.height (96); lebar tab = folderTab.width. Lihat bagian GAYA.
// Kartu koleksi berbentuk map (ada tab warna di atas), ringkas berbentuk persegi panjang.
// Tinggi badan kartu tetap, jadi semua kartu sama besar.
export function FolderCard({
  col, count, hasNew, onPress, onLongPress,
}: {
  col: Collection; count: number; hasNew?: boolean; onPress?: () => void; onLongPress?: () => void;
}) {
  return (
    // Ruang 12 di atas supaya tab yang menonjol tidak terpotong.
    <View style={{ paddingTop: 12 }}>
      {/* Tab berwarna di kiri-atas kartu. Digambar SEBELUM kotak, sehingga bagian bawahnya tertutup kotak dan tampak menyatu. */}
      <View style={[s.folderTab, { backgroundColor: col.color }]} />
      <Brut onPress={onPress} onLongPress={onLongPress} style={s.folderBody}>
        {/* Baris atas kartu: kotak ikon di kiri, lalu keterangan "N simpanan" dan label BARU di kanannya. */}
        <View style={s.folderTop}>
          <View style={[s.folderIcon, { backgroundColor: col.color }]}>
            <CollectionIcon icon={col.icon} size={22} />
          </View>
          <View style={s.folderMeta}>
            <Text style={s.folderCount}>{count} simpanan</Text>
            {hasNew && <Text style={s.folderBadge}>BARU</Text>}
          </View>
        </View>
        {/* Nama folder di bagian bawah kartu. Satu baris; kalau kepanjangan dipotong dengan "...".
           Mau dua baris? ubah numberOfLines jadi 2 dan naikkan folderBody.height. */}
        <Text style={s.folderName} numberOfLines={1}>{col.name}</Text>
      </Brut>
    </View>
  );
}

// Mengukur tinggi keyboard (0 kalau tertutup). Dipakai form koleksi supaya kotak warna/ikon tidak tertutup keyboard.
function useKeyboardHeight() {
  const [h, setH] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => setH(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setH(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return h;
}

/* ---------- Menu dari bawah ---------- */
// Lapisan gelap menutupi SELURUH layar di belakang menu, jadi tidak ada putih yang bocor di sudut melengkung.
// SHEET: kotak putih yang naik dari bawah layar. Dipakai hampir semua menu: titik tiga, sortir, tambah link,
// pindahkan, form koleksi, tag, dan menu tekan-lama.
// Pakai: <Sheet visible={bool} onClose={fn}> isi </Sheet>
// Animasi: buka 240 ms, tutup 180 ms (ubah `duration` di bawah).
export function Sheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  // mounted tetap true selama animasi menutup, supaya menu tidak lenyap mendadak.
  const [mounted, setMounted] = useState(visible);
  // anim: 0 = tertutup, 1 = terbuka penuh.
  const anim = useRef(new Animated.Value(0)).current;
  const locked = useLocked();

  // Menjalankan animasi buka saat `visible` menjadi true, dan animasi tutup saat menjadi false.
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

  // Saat terkunci, menu disembunyikan (isinya tetap ada dan muncul lagi setelah dibuka kuncinya)
  if (!mounted || locked) return null;

  // H = tinggi layar. translateY menggeser kotak dari bawah layar (H) ke posisi normal (0) mengikuti anim.
  const H = Dimensions.get('window').height;
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [H, 0] });

  return (
    // Modal = jendela di atas segalanya. onRequestClose = tombol Back HP menutup menu.
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        {/* Latar gelap seluruh layar (0.4 = tingkat gelap). Mengetuknya menutup menu. */}
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.4)', opacity: anim }]}>
          <Pressable style={{ flex: 1 }} onPress={onClose} />
        </Animated.View>
        {/* Kotak putih menu (gayanya: `sheet` di bagian GAYA). */}
        <Animated.View style={[s.sheet, { transform: [{ translateY }] }]}>{children}</Animated.View>
      </View>
    </Modal>
  );
}

// Satu baris menu: ikon + tulisan (+ keterangan di kanan + tanda panah). danger = merah. hideArrow = tanpa panah.
// Dipakai di menu titik tiga dan menu Urutkan.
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

/* ---------- Daftar "Pindahkan ke koleksi" ---------- */

// COLLECTIONPICKER: menu "Pindahkan ke koleksi" (dipakai di detail link dan mode pilih di detail koleksi).
// Langkah: pilih koleksi tujuan -> tombol kuning "Pindahkan ke ...". Tombol folder di kanan-atas = buat koleksi baru.
// Props: collections (semua koleksi), currentId (koleksi saat ini, tidak bisa dipilih), onPick(idTujuan), onAddNew.
export function CollectionPicker({
  visible, title, collections, currentId, onPick, onClose, onAddNew,
}: {
  visible: boolean; title: string; collections: Collection[]; currentId: string;
  onPick: (id: string) => void; onClose: () => void; onAddNew: () => void;
}) {
  // selectedId = koleksi tujuan yang sedang dipilih (null = belum memilih).
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (visible) setSelectedId(null);
  }, [visible]);

  // currentCol = koleksi tempat link berada sekarang (ditampilkan pudar); otherCols = pilihan tujuan.
  const currentCol = collections.find((c) => c.id === currentId);
  const otherCols = collections.filter((c) => c.id !== currentId);
  const selectedName = collections.find((c) => c.id === selectedId)?.name;

  return (
    <Sheet visible={visible} onClose={onClose}>
      {/* Judul + tombol buat-koleksi-baru (ikon folder) di kanan. */}
      <View style={s.pickHead}>
        <Text style={[s.sheetTitle, { marginBottom: 0 }]}>{title}</Text>
        <Brut onPress={onAddNew} radius={10} style={s.closeBtn}>
          <Ionicons name="folder-open-outline" size={22} color="#111" />
        </Brut>
      </View>

      {/* Daftar koleksi. Tinggi maksimal 320, lebih dari itu bisa digeser. */}
      <ScrollView style={{ maxHeight: 320 }}>
        {currentCol && (
          <View style={[s.pickRow, { opacity: 0.55, backgroundColor: '#F6F6F6' }]}>
            <View style={[s.pickIcon, { backgroundColor: currentCol.color }]}>
              <CollectionIcon icon={currentCol.icon} size={20} />
            </View>
            <Text style={[s.pickName, { fontStyle: 'italic' }]}>{currentCol.name} (Saat ini)</Text>
          </View>
        )}

        {otherCols.map((c) => {
          const on = selectedId === c.id;
          return (
            <TouchableOpacity
              key={c.id}
              activeOpacity={0.7}
              style={[s.pickRow, on && { backgroundColor: '#FFE9A8' }]}
              onPress={() => setSelectedId(c.id)}
            >
              <View style={[s.pickIcon, { backgroundColor: c.color }]}>
                <CollectionIcon icon={c.icon} size={20} />
              </View>
              <Text style={s.pickName}>{c.name}</Text>
              {on && <Ionicons name="checkmark-circle" size={24} color="#111" />}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Garis pemisah daftar dan tombol. */}
      <View style={s.pickDivider} />

      {/* Tombol bawah: kuning "Pindahkan ke ..." setelah memilih; abu-abu "Pilih koleksi" kalau belum memilih. */}
      {selectedId ? (
        <Brut
          onPress={() => onPick(selectedId)}
          bg="#FFD166"
          wrap={{ marginTop: 16 }}
          style={{ padding: 15, alignItems: 'center' }}
        >
          <Text style={{ fontWeight: '800', fontSize: 16, color: '#111' }}>{`Pindahkan ke "${selectedName}"`}</Text>
        </Brut>
      ) : (
        <View style={s.pickDisabled}>
          <Text style={{ fontWeight: '800', fontSize: 16, color: '#9CA3AF' }}>Pilih koleksi</Text>
        </View>
      )}
    </Sheet>
  );
}

/* ---------- Form koleksi (nama tetap terlihat, warna dan ikon di kotak scroll) ---------- */

// Grid warna dan ikon di form koleksi: COLS = jumlah kolom, GAP = jarak antar kotak.
// Ukuran tiap kotak dihitung otomatis dari lebar layar.
const COLS = 8;
const GAP = 8;

// COLLECTIONEDITOR: form tambah/edit koleksi (dipakai oleh CollectionForm dan EditCollectionForm di bawah).
// initial = null -> mode tambah; initial = sebuah koleksi -> mode edit (kolom terisi nilai koleksi itu).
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
  // Ukuran layar dan tinggi keyboard, dipakai untuk menentukan tinggi kotak scroll agar tidak tertutup keyboard.
  const { width, height } = useWindowDimensions();
  const kb = useKeyboardHeight();

  // Lebar kotak = lebar layar - tepi sheet - bingkai dan padding kotak scroll
  const size = Math.floor((width - 73 - GAP * (COLS - 1)) / COLS);
  // Tinggi kotak scroll menyesuaikan sisa layar. Naikkan angka 290 jika form masih tertutup di HP kecil.
  const boxH = Math.max(150, Math.min(340, height - kb - 290));

  // Isi form: nama, warna yang dipilih, ikon yang dipilih.
  const [name, setName] = useState('');
  const [color, setColor] = useState(COLLECTION_COLORS[0]);
  const [icon, setIcon] = useState<string>(DEFAULT_ICON);

  // Setiap form dibuka, isinya diisi ulang: dari koleksi yang diedit, atau nilai awal untuk koleksi baru.
  useEffect(() => {
    if (!visible) return;
    setName(initial?.name ?? '');
    setColor(initial?.color ?? COLLECTION_COLORS[0]);
    setIcon(initial ? normalizeIcon(initial.icon) : DEFAULT_ICON);
  }, [visible, initial?.id]);

  // Nama wajib diisi. save() mengirim data ke layar (onSave) lalu menutup form.
  const canSave = name.trim().length > 0;
  const save = () => {
    if (!canSave) return;
    onSave({ name: name.trim(), color, icon });
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose}>
      {/* Judul form + tombol tutup (X). */}
      <View style={s.editorHead}>
        <Text style={s.sheetTitle}>{title}</Text>
        <Brut onPress={onClose} radius={10} style={s.closeBtn}>
          <Ionicons name="close" size={24} color="#111" />
        </Brut>
      </View>

      {/* Label NAMA dan penghitung huruf (maksimal 40). */}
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

      {/* Kotak yang bisa di-scroll: warna dan ikon */}
      <View style={[s.pickBox, { height: boxH }]}>
        <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator>
          <Text style={[s.lbl, { marginTop: 12, marginBottom: 10 }]}>WARNA</Text>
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
                  {on && <Ionicons name="checkmark" size={20} color="#111" />}
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[s.lbl, { marginTop: 20, marginBottom: 10 }]}>IKON</Text>
          <View style={s.grid}>
            {COLLECTION_ICONS.map((i) => {
              const on = icon === i;
              return (
                <TouchableOpacity
                  key={i}
                  activeOpacity={0.8}
                  onPress={() => setIcon(i)}
                  style={{
                    width: size, height: size, borderRadius: 8, backgroundColor: on ? color : '#fff',
                    borderWidth: on ? 3 : 1.5, borderColor: '#111', alignItems: 'center', justifyContent: 'center',
                  }}
                >
                  <Ionicons name={i} size={Math.round(size * 0.58)} color="#111" />
                </TouchableOpacity>
              );
            })}
          </View>
          <View style={{ height: 14 }} />
        </ScrollView>
      </View>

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

// Form untuk membuat koleksi BARU. Dipakai di beranda (ikon folder di kanan-atas) dan di menu Pindahkan.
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

// Form untuk mengedit koleksi yang sudah ada. initialData = koleksi yang diedit.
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

// UNDO. run(pesan, snapshot, aksi): menjalankan `aksi` (misalnya menghapus) lalu menampilkan bar URUNGKAN.
// snapshot = salinan data SEBELUM perubahan (biasanya kirim `data` dari useData()).
// Dipakai: const { run } = useUndo();
export function useUndo() {
  const run = (message: string, snapshot: Data, action: () => void) => {
    action();
    showUndo(message, snapshot);
  };
  return { run };
}

// Bar hitam di dasar layar berisi pesan dan tombol kuning URUNGKAN. Posisinya diatur gaya `undoBar`.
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

// GAYA. Dikelompokkan: tombol paste -> kartu folder -> menu dari bawah -> menu pindah koleksi -> form koleksi -> bar undo.
const s = StyleSheet.create({
  // Tombol tempel kuning (di beranda dan form tambah link): padding = ukuran, backgroundColor = warna.
  pasteBtn: {
    padding: 6, backgroundColor: '#FFD166', borderRadius: 8, borderWidth: 1.5, borderColor: '#111',
  },
  // Tab di atas kartu folder: width/height = ukuran tab, left = jarak dari kiri.
  folderTab: {
    position: 'absolute', top: 0, left: 14, width: 64, height: 24,
    borderTopLeftRadius: 10, borderTopRightRadius: 10, borderWidth: 2.5, borderColor: '#111',
  },
  // Badan kartu folder. height: 96 = TINGGI KARTU (ubah untuk memperbesar/memperkecil semua kartu folder).
  folderBody: { height: 96, padding: 10, justifyContent: 'space-between' },
  folderTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  // Kotak ikon di dalam kartu folder (40x40).
  folderIcon: {
    width: 40, height: 40, borderRadius: 8, borderWidth: 2.5, borderColor: '#111',
    alignItems: 'center', justifyContent: 'center',
  },
  // Keterangan jumlah simpanan dan label BARU (otomatis turun baris kalau tidak muat).
  folderMeta: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 },
  folderCount: { fontSize: 12, color: '#4B5563' },
  folderBadge: {
    fontSize: 11, fontWeight: '800', color: '#111', backgroundColor: '#FFD166',
    paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6, overflow: 'hidden',
  },
  // Nama folder (ukuran huruf 16).
  folderName: { fontSize: 16, lineHeight: 20, fontWeight: '800', color: '#111' },

  // Gaya `sheet` = kotak putih menu: borderTopLeftRadius/borderTopRightRadius = kelengkungan sudut atas (28);
  // paddingHorizontal/Top/Bottom = ruang dalam.
  // Garis hitam hanya di atas dan kedua sisi; bagian bawah rata dengan tepi layar
  sheet: {
    backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28,
    borderTopWidth: 2.5, borderLeftWidth: 2.5, borderRightWidth: 2.5, borderColor: '#111',
    paddingHorizontal: 20, paddingTop: 20, paddingBottom: 32,
  },
  sheetTitle: { fontSize: 20, fontWeight: '800', color: '#111', marginBottom: 12 },
  // Gaya baris MenuRow.
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    paddingVertical: 16, borderBottomWidth: 2, borderBottomColor: '#111',
  },
  rowText: { flex: 1, fontSize: 17, fontWeight: '600', color: '#111' },
  rowRight: { color: '#6B7280', fontSize: 14 },

  // Gaya menu Pindahkan ke koleksi (pick...).
  pickHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10, paddingHorizontal: 8, borderRadius: 12 },
  pickIcon: {
    width: 40, height: 40, borderRadius: 8, borderWidth: 2, borderColor: '#111',
    alignItems: 'center', justifyContent: 'center',
  },
  pickName: { flex: 1, fontSize: 17, fontWeight: '600', color: '#111' },
  pickDivider: { height: 2, backgroundColor: '#E5E7EB', marginTop: 8 },
  pickDisabled: {
    marginTop: 16, marginRight: 5, marginBottom: 5, paddingVertical: 15, borderRadius: 16,
    borderWidth: 2.5, borderColor: '#9CA3AF', backgroundColor: '#EFEFEF', alignItems: 'center',
  },

  // Gaya form koleksi: editorHead = baris judul, pickBox = kotak scroll warna/ikon, grid = susunan kotak warna/ikon.
  editorHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  closeBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  lblRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  lbl: { fontSize: 13, fontWeight: '800', color: '#111' },
  counter: { fontSize: 13, color: '#9CA3AF' },
  input: {
    borderWidth: 2, borderColor: '#111', borderRadius: 12,
    padding: 14, fontSize: 16, backgroundColor: '#FAFAFA', color: '#111',
  },
  pickBox: {
    marginTop: 16, borderWidth: 2, borderColor: '#111', borderRadius: 14,
    backgroundColor: '#FAFAFA', paddingHorizontal: 12,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },

  // Bar URUNGKAN. bottom: 24 = jarak dari dasar layar (naikkan kalau tertutup tombol navigasi HP).
  undoBar: {
    position: 'absolute', left: 16, right: 16, bottom: 24, flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#111', borderRadius: 14, paddingVertical: 12, paddingLeft: 16, paddingRight: 8,
  },
  undoText: { flex: 1, color: '#fff', fontWeight: '600', fontSize: 14 },
  undoBtn: { backgroundColor: '#FFD166', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 },
  undoBtnText: { fontWeight: '800', color: '#111', fontSize: 13 },
});
