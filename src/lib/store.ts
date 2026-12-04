/**
 * store.ts: PUSAT DATA APLIKASI
 *
 * Semua yang tersimpan (koleksi, link, tag, catatan) dikelola di sini:
 *   1. membaca/menulis ke HP, 2. satu salinan data untuk semua layar, 3. fungsi bantu link/koleksi/tag,
 *   4. fitur URUNGKAN, dan fungsi membuka link.
 *
 * Aturan penting: JANGAN mengubah data langsung. Selalu lewat `update(...)` (dari useData) supaya
 * tersimpan ke HP dan semua layar ikut diperbarui.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { alertDialog } from './dialog';
import { decodeEntities, fetchMetadata, isValidUrl, normalizeUrl } from './links';
import { normalizeColor, normalizeIcon } from './theme';

// KOLEKSI (folder). Contoh: "Wishlist", "Figure".
//   id        : nomor unik. "unsorted" khusus untuk folder "Belum Diurutkan".
//   name      : nama yang tampil.
//   color     : warna folder (kode hex), lihat COLLECTION_COLORS di theme.ts.
//   icon      : nama ikon Ionicons, lihat COLLECTION_ICONS di theme.ts.
//   createdAt : waktu dibuat (untuk sortir Terbaru/Terlama). Koleksi lama belum punya, lihat collectionCreatedAt().
export type Collection = {
  id: string;
  name: string;
  color: string;
  icon: string;
  createdAt?: number; // koleksi lama belum punya; lihat collectionCreatedAt()
};
// LINK yang disimpan.
//   url, title, image : alamat, judul, dan gambar (gambar boleh kosong).
//   collectionId      : id koleksi tempat link berada.
//   tags, note        : tag dan catatan pribadi.
//   createdAt         : waktu disimpan.
//   seen              : false = belum pernah dilihat (memunculkan label BARU).
//   isPinned          : true = disematkan (tampil di bagian DISEMATKAN).
//   openCount, lastOpenedAt : riwayat dibuka dari aplikasi, dipakai daftar Sering Dibuka / Baru Dibuka di beranda.
export type LinkItem = {
  id: string;
  url: string;
  title: string;
  image?: string;
  collectionId: string;
  tags: string[];
  note: string;
  createdAt: number;
  seen: boolean;
  isPinned?: boolean;
  openCount?: number;    // berapa kali dibuka dari aplikasi
  lastOpenedAt?: number; // kapan terakhir dibuka
};
// Seluruh isi penyimpanan aplikasi. Inilah yang disimpan ke HP dengan kunci 'epocket_v2'.
// `tags` adalah daftar tag yang dibuat (termasuk yang belum terpasang di link mana pun).
export type Data = { collections: Collection[]; links: LinkItem[]; tags?: string[] };
// Fungsi untuk mengubah data: beri fungsi yang menerima data lama dan mengembalikan data baru.
// Contoh: update((d) => ({ ...d, links: d.links.filter(...) }))
export type Updater = (fn: (d: Data) => Data) => Promise<void>;
// Pilihan urutan link di dalam sebuah koleksi.
export type SortMode = 'newest' | 'oldest' | 'title' | 'site';

// ID folder khusus "Belum Diurutkan" (tempat link masuk saat disimpan cepat dari beranda).
export const UNSORTED = 'unsorted';
// Tulisan untuk tiap pilihan urutan (muncul di menu Urutkan simpanan).
export const SORT_LABELS: Record<SortMode, string> = {
  newest: 'Terbaru dulu',
  oldest: 'Terlama dulu',
  title: 'Judul A-Z',
  site: 'Situs web A-Z',
};

// Kunci penyimpanan di HP. Mengubahnya membuat data lama tidak terbaca, jadi jangan diubah.
const KEY = 'epocket_v2';
// Kunci data versi pertama aplikasi. Hanya dibaca sekali untuk migrasi ke format baru.
const LEGACY_KEY = 'epocket_links';

// Folder "Belum Diurutkan". Selalu ada, tidak bisa dihapus atau diedit.
const DEFAULT_COL: Collection = { id: UNSORTED, name: 'Belum Diurutkan', color: '#D9DDE3', icon: 'folder-outline' };
// Data kosong (hanya folder bawaan). Dipakai sebelum data selesai dibaca dari HP.
const EMPTY: Data = { collections: [DEFAULT_COL], links: [] };

// Mengambil nama situs dari alamat: "https://www.threads.com/abc" -> "threads.com".
export const host = (url: string) =>
  url.replace(/^https?:\/\//i, '').replace(/^www\./, '').split('/')[0];

// ID unik (UUID). Menggantikan Date.now() yang bisa bentrok di milidetik yang sama.
export const newId = () => Crypto.randomUUID();

// Waktu pembuatan koleksi. Koleksi lama memakai ID berupa angka Date.now().
export const collectionCreatedAt = (c: Collection) => c.createdAt ?? (parseInt(c.id, 10) || 0);

// BAGIAN 1: membaca dan menulis data ke HP (AsyncStorage).
/* ---------- Baca dan tulis penyimpanan ---------- */

// Merapikan data yang baru dibaca: memastikan daftar-daftarnya ada, folder bawaan ada, ikon/warna lama
// diubah ke yang baru, dan judul yang masih berisi kode HTML (mis. &#064;) dibersihkan.
function sanitize(raw: Partial<Data>): Data {
  const collections = (Array.isArray(raw.collections) ? raw.collections : []).map((c) => ({
    ...c,
    icon: normalizeIcon(c.icon ?? ''),
    color: normalizeColor(c.color ?? DEFAULT_COL.color),
  }));
  if (!collections.some((c) => c.id === UNSORTED)) collections.unshift(DEFAULT_COL);
  const links = (Array.isArray(raw.links) ? raw.links : []).map((l) => ({
    ...l,
    title: decodeEntities(l.title ?? ''),
    tags: Array.isArray(l.tags) ? l.tags : [],
    note: l.note ?? '',
  }));
  return { ...raw, collections, links };
}

// Membaca semua data saat aplikasi dibuka. Urutannya: data baru -> kalau tidak ada, coba migrasi dari data lama
// -> kalau tidak ada juga, mulai dari data kosong.
// Kegagalan membaca storage dilempar ke atas (bukan diganti data kosong),
// supaya data asli tidak tertimpa data kosong pada penyimpanan berikutnya.
async function loadData(): Promise<Data> {
  const raw = await AsyncStorage.getItem(KEY);
  if (raw) {
    try {
      return sanitize(JSON.parse(raw));
    } catch {
      // JSON rusak: simpan salinannya dulu, baru mulai dari data kosong
      await AsyncStorage.setItem(`${KEY}_corrupt_${Date.now()}`, raw);
      return EMPTY;
    }
  }

  // Migrasi dari versi lama, lalu langsung disimpan ke kunci baru
  const old = await AsyncStorage.getItem(LEGACY_KEY);
  if (!old) return EMPTY;
  let oldLinks: any[] = [];
  try {
    const parsed = JSON.parse(old);
    if (Array.isArray(parsed)) oldLinks = parsed;
  } catch {}
  const migrated = sanitize({
    collections: [DEFAULT_COL],
    links: oldLinks.map((l) => ({ ...l, collectionId: UNSORTED, tags: [], note: '', seen: true })),
  });
  await AsyncStorage.setItem(KEY, JSON.stringify(migrated));
  return migrated;
}

// Antrean penulisan: setiap perubahan ditulis ke HP satu per satu sesuai urutannya,
// sehingga dua perubahan yang berdekatan tidak saling menimpa.
// Penulisan diantre satu per satu supaya urutannya selalu sama dengan urutan perubahan
let writeChain: Promise<void> = Promise.resolve();
// Menyimpan seluruh data ke HP. Biasanya tidak dipanggil langsung; lewat updateData().
export function saveData(d: Data): Promise<void> {
  writeChain = writeChain.catch(() => {}).then(() => AsyncStorage.setItem(KEY, JSON.stringify(d)));
  return writeChain;
}

// BAGIAN 2: satu salinan data yang dipakai bersama semua layar.
// Semua layar membaca dan mengubah salinan yang sama, jadi perubahan di satu layar langsung terlihat di layar lain.
/* ---------- Data bersama untuk semua layar ---------- */

// Salinan data terbaru di memori (null = belum selesai dibaca).
let cache: Data | null = null;
// Proses pembacaan yang sedang berjalan, supaya data tidak dibaca dua kali bersamaan.
let loading: Promise<Data> | null = null;
// Layar-layar yang sedang menampilkan data. Mereka diberi kabar tiap kali data berubah.
const dataListeners = new Set<(d: Data) => void>();

// Memasang data baru sebagai salinan terbaru dan memberi kabar ke semua layar.
const publish = (d: Data) => {
  cache = d;
  dataListeners.forEach((fn) => fn(d));
};

// Memastikan data sudah dibaca dari HP (dipakai ulang kalau sudah pernah).
function ensureLoaded(): Promise<Data> {
  if (cache) return Promise.resolve(cache);
  if (!loading) {
    loading = loadData()
      .then((d) => {
        cache = d;
        return d;
      })
      .finally(() => {
        loading = null;
      });
  }
  return loading;
}

// Pesan kalau penyimpanan ke HP gagal (mis. memori penuh).
const saveFailed = () => alertDialog('Gagal menyimpan', 'Perubahan belum tersimpan. Coba lagi.');

// CARA SATU-SATUNYA MENGUBAH DATA.
// Menerima fungsi pengubah, menerapkannya ke data terbaru, menampilkannya di layar saat itu juga,
// lalu menyimpannya ke HP. Di layar biasanya dipakai lewat `const { update } = useData()`.
export const updateData: Updater = async (fn) => {
  let base = cache;
  if (!base) {
    try {
      await ensureLoaded();
    } catch {
      alertDialog('Gagal memuat data', 'Data tidak bisa dibaca. Tutup aplikasi lalu buka lagi.');
      return;
    }
    base = cache; // baca ulang setelah menunggu, supaya tidak memakai data yang sudah usang
  }
  if (!base) return;
  const next = fn(base);
  publish(next);
  await saveData(next).catch(saveFailed);
};

// Hook untuk layar: `const { data, update } = useData();`
//   data   : data terbaru (layar tergambar ulang otomatis saat berubah)
//   update : fungsi pengubah data (lihat updateData)
export function useData() {
  const [data, setData] = useState<Data>(cache ?? EMPTY);

  useEffect(() => {
    let alive = true;
    dataListeners.add(setData);
    ensureLoaded()
      .then((d) => {
        if (alive) setData(cache ?? d);
      })
      .catch(() => {});
    return () => {
      alive = false;
      dataListeners.delete(setData);
    };
  }, []);

  return { data, update: updateData };
}

// BAGIAN 3: fungsi-fungsi bantu untuk link, koleksi, dan tag.
/* ---------- Fungsi bantu data ---------- */

// Mengurutkan link sesuai pilihan (terbaru, terlama, judul A-Z, atau nama situs A-Z). Hasilnya salinan baru.
export function sortLinks(list: LinkItem[], mode: SortMode) {
  const a = [...list];
  if (mode === 'newest') a.sort((x, y) => y.createdAt - x.createdAt);
  else if (mode === 'oldest') a.sort((x, y) => x.createdAt - y.createdAt);
  else if (mode === 'title') a.sort((x, y) => x.title.localeCompare(y.title));
  else a.sort((x, y) => host(x.url).localeCompare(host(y.url)));
  return a;
}

// Alamat yang sedang diproses (memuat judul). Mencegah link yang sama tersimpan dobel kalau tombol ditekan dua kali.
const adding = new Set<string>();

// MENYIMPAN LINK BARU. Dipakai oleh beranda (tombol +) dan detail koleksi (Tambah link).
// Langkah: cek isi tidak kosong -> cek alamat valid -> cek belum pernah disimpan -> ambil judul dan gambar
// -> simpan di paling depan daftar.
// Hasil: true kalau berhasil, false kalau ditolak (sudah ada dialog yang menjelaskan alasannya).
export async function addLinkTo(data: Data, update: Updater, raw: string, collectionId: string) {
  if (!raw.trim()) return false;
  if (!isValidUrl(raw)) {
    alertDialog('URL tidak valid', 'Masukkan link http atau https yang valid.');
    return false;
  }
  const url = normalizeUrl(raw);
  if ((cache ?? data).links.some((l) => l.url === url)) {
    alertDialog('Sudah ada', 'Link ini sudah tersimpan.');
    return false;
  }
  if (adding.has(url)) return false;
  adding.add(url);
  try {
    const m = await fetchMetadata(url);
    const item: LinkItem = {
      id: newId(),
      url,
      title: m.title,
      image: m.image,
      collectionId,
      tags: [],
      note: '',
      createdAt: Date.now(),
      seen: false,
    };
    await update((d) => ({ ...d, links: [item, ...d.links] }));
    return true;
  } finally {
    adding.delete(url);
  }
}

// Dipakai seperti: update((d) => addCollectionTo(d, { name, color, icon }))
// Satu-satunya tempat koleksi baru dibuat (dipakai beranda, detail koleksi, dan detail link)
export const addCollectionTo = (d: Data, c: Omit<Collection, 'id' | 'createdAt'>): Data => ({
  ...d,
  collections: [...d.collections, { ...c, id: newId(), createdAt: Date.now() }],
});

// Dipakai seperti useState, tetapi nilainya diingat setelah aplikasi ditutup.
// Contoh: const [sort, setSort] = usePersistedState('home_sort', 'newest')
// Menyimpan pilihan (mis. urutan sortir) supaya tidak kembali ke bawaan saat aplikasi dibuka lagi
export function usePersistedState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem('pref_' + key)
      .then((v) => {
        if (!v || !alive) return;
        try {
          setValue(JSON.parse(v));
        } catch {}
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [key]);

  const set = (v: T) => {
    setValue(v);
    AsyncStorage.setItem('pref_' + key, JSON.stringify(v)).catch(() => {});
  };
  return [value, set] as const;
}

// Daftar semua tag untuk menu pilih tag, urut A-Z.
// Semua tag: yang dibuat di daftar + yang sudah dipakai link
export const listTags = (d: Data) =>
  Array.from(new Set([...(d.tags ?? []), ...d.links.flatMap((l) => l.tags)])).sort((a, b) =>
    a.localeCompare(b)
  );

// Dipakai di menu "Buat tag baru". Huruf besar/kecil tidak dibedakan: "Desain" dan "desain" dianggap satu tag.
// Buat tag (kalau belum ada) lalu pasang ke satu link
export const addTagTo = (d: Data, linkId: string, name: string): Data => {
  const tag = listTags(d).find((t) => t.toLowerCase() === name.toLowerCase()) ?? name;
  return {
    ...d,
    tags: Array.from(new Set([...(d.tags ?? []), tag])),
    links: d.links.map((l) =>
      l.id === linkId && !l.tags.includes(tag) ? { ...l, tags: [...l.tags, tag] } : l
    ),
  };
};

// Dipakai di menu Tag -> Edit -> ikon tong sampah.
// Hapus tag dari daftar sekaligus dari semua link
export const removeTagEverywhere = (d: Data, name: string): Data => ({
  ...d,
  tags: (d.tags ?? []).filter((t) => t !== name),
  links: d.links.map((l) => ({ ...l, tags: l.tags.filter((t) => t !== name) })),
});

// BAGIAN 4: tombol URUNGKAN. Sebelum menghapus sesuatu, salinan data disimpan (snapshot).
// Bar "URUNGKAN" muncul 6 detik; kalau ditekan, data dikembalikan ke snapshot itu.
// Bar-nya sendiri digambar oleh UndoHost di components/ui.tsx.
/* ---------- Urungkan (undo) global: dipakai lintas layar ---------- */

// Satu catatan undo: pesan yang tampil (mis. "Link dihapus") dan data sebelum perubahan.
export type UndoItem = { message: string; snapshot: Data };

// Penerima kabar undo (UndoHost).
const undoListeners = new Set<(u: UndoItem | null) => void>();
// Catatan undo yang sedang aktif (null = tidak ada).
let undoItem: UndoItem | null = null;
// Penghitung waktu 6 detik sebelum bar URUNGKAN hilang sendiri.
let undoTimer: ReturnType<typeof setTimeout> | null = null;

// Mengembalikan data ke snapshot (saat URUNGKAN ditekan). Perhatian: perubahan lain yang dibuat setelah
// penghapusan, dalam rentang 6 detik itu, ikut dibatalkan.
export async function restoreData(d: Data) {
  publish(d);
  await saveData(d).catch(saveFailed);
}

// Menyembunyikan bar URUNGKAN.
export function clearUndo() {
  undoItem = null;
  if (undoTimer) clearTimeout(undoTimer);
  undoTimer = null;
  undoListeners.forEach((fn) => fn(null));
}

// Menampilkan bar URUNGKAN selama 6 detik. Ubah angka 6000 untuk durasi lain.
export function showUndo(message: string, snapshot: Data) {
  undoItem = { message, snapshot };
  undoListeners.forEach((fn) => fn(undoItem));
  if (undoTimer) clearTimeout(undoTimer);
  undoTimer = setTimeout(clearUndo, 6000);
}

// Dipakai UndoHost untuk tahu kapan bar harus tampil/hilang.
export function subscribeUndo(fn: (u: UndoItem | null) => void) {
  undoListeners.add(fn);
  fn(undoItem);
  return () => {
    undoListeners.delete(fn);
  };
}

// Dipakai di semua tempat yang membuka link (kartu Sering Dibuka, tombol Buka, menu tekan-lama).
// Menambah hitungan dibuka dan waktu terakhir dibuka, lalu membuka link di browser HP.
// Buka link di browser sekaligus mencatat riwayat bukanya (untuk "Sering Dibuka" / "Baru Dibuka")
export function openLinkTracked(update: Updater, link: LinkItem) {
  update((d) => ({
    ...d,
    links: d.links.map((l) =>
      l.id === link.id ? { ...l, openCount: (l.openCount ?? 0) + 1, lastOpenedAt: Date.now() } : l
    ),
  }));
  Linking.openURL(link.url).catch(() =>
    alertDialog('Tidak bisa membuka link', 'Periksa alamat link-nya, lalu coba lagi.')
  );
}
