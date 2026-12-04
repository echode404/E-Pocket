import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { alertDialog } from './dialog';
import { decodeEntities, fetchMetadata, isValidUrl, normalizeUrl } from './links';
import { normalizeColor, normalizeIcon } from './theme';

export type Collection = {
  id: string;
  name: string;
  color: string;
  icon: string;
  createdAt?: number; // koleksi lama belum punya; lihat collectionCreatedAt()
};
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
export type Data = { collections: Collection[]; links: LinkItem[]; tags?: string[] };
export type Updater = (fn: (d: Data) => Data) => Promise<void>;
export type SortMode = 'newest' | 'oldest' | 'title' | 'site';

export const UNSORTED = 'unsorted';
export const SORT_LABELS: Record<SortMode, string> = {
  newest: 'Terbaru dulu',
  oldest: 'Terlama dulu',
  title: 'Judul A-Z',
  site: 'Situs web A-Z',
};

const KEY = 'epocket_v2';
const LEGACY_KEY = 'epocket_links';

const DEFAULT_COL: Collection = { id: UNSORTED, name: 'Belum Diurutkan', color: '#D9DDE3', icon: 'folder-outline' };
const EMPTY: Data = { collections: [DEFAULT_COL], links: [] };

export const host = (url: string) =>
  url.replace(/^https?:\/\//i, '').replace(/^www\./, '').split('/')[0];

// ID unik (UUID). Menggantikan Date.now() yang bisa bentrok di milidetik yang sama.
export const newId = () => Crypto.randomUUID();

// Waktu pembuatan koleksi. Koleksi lama memakai ID berupa angka Date.now().
export const collectionCreatedAt = (c: Collection) => c.createdAt ?? (parseInt(c.id, 10) || 0);

/* ---------- Baca dan tulis penyimpanan ---------- */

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

// Penulisan diantre satu per satu supaya urutannya selalu sama dengan urutan perubahan
let writeChain: Promise<void> = Promise.resolve();
export function saveData(d: Data): Promise<void> {
  writeChain = writeChain.catch(() => {}).then(() => AsyncStorage.setItem(KEY, JSON.stringify(d)));
  return writeChain;
}

/* ---------- Data bersama untuk semua layar ---------- */

let cache: Data | null = null;
let loading: Promise<Data> | null = null;
const dataListeners = new Set<(d: Data) => void>();

const publish = (d: Data) => {
  cache = d;
  dataListeners.forEach((fn) => fn(d));
};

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

const saveFailed = () => alertDialog('Gagal menyimpan', 'Perubahan belum tersimpan. Coba lagi.');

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

/* ---------- Fungsi bantu data ---------- */

export function sortLinks(list: LinkItem[], mode: SortMode) {
  const a = [...list];
  if (mode === 'newest') a.sort((x, y) => y.createdAt - x.createdAt);
  else if (mode === 'oldest') a.sort((x, y) => x.createdAt - y.createdAt);
  else if (mode === 'title') a.sort((x, y) => x.title.localeCompare(y.title));
  else a.sort((x, y) => host(x.url).localeCompare(host(y.url)));
  return a;
}

export async function addLinkTo(data: Data, update: Updater, raw: string, collectionId: string) {
  if (!raw.trim()) return false;
  if (!isValidUrl(raw)) {
    alertDialog('URL tidak valid', 'Masukkan link http atau https yang valid.');
    return false;
  }
  const url = normalizeUrl(raw);
  if (data.links.some((l) => l.url === url)) {
    alertDialog('Sudah ada', 'Link ini sudah tersimpan.');
    return false;
  }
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
}

// Satu-satunya tempat koleksi baru dibuat (dipakai beranda, detail koleksi, dan detail link)
export const addCollectionTo = (d: Data, c: Omit<Collection, 'id' | 'createdAt'>): Data => ({
  ...d,
  collections: [...d.collections, { ...c, id: newId(), createdAt: Date.now() }],
});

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

// Semua tag: yang dibuat di daftar + yang sudah dipakai link
export const listTags = (d: Data) =>
  Array.from(new Set([...(d.tags ?? []), ...d.links.flatMap((l) => l.tags)])).sort((a, b) =>
    a.localeCompare(b)
  );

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

// Hapus tag dari daftar sekaligus dari semua link
export const removeTagEverywhere = (d: Data, name: string): Data => ({
  ...d,
  tags: (d.tags ?? []).filter((t) => t !== name),
  links: d.links.map((l) => ({ ...l, tags: l.tags.filter((t) => t !== name) })),
});

/* ---------- Urungkan (undo) global: dipakai lintas layar ---------- */

export type UndoItem = { message: string; snapshot: Data };

const undoListeners = new Set<(u: UndoItem | null) => void>();
let undoItem: UndoItem | null = null;
let undoTimer: ReturnType<typeof setTimeout> | null = null;

export async function restoreData(d: Data) {
  publish(d);
  await saveData(d).catch(saveFailed);
}

export function clearUndo() {
  undoItem = null;
  if (undoTimer) clearTimeout(undoTimer);
  undoTimer = null;
  undoListeners.forEach((fn) => fn(null));
}

export function showUndo(message: string, snapshot: Data) {
  undoItem = { message, snapshot };
  undoListeners.forEach((fn) => fn(undoItem));
  if (undoTimer) clearTimeout(undoTimer);
  undoTimer = setTimeout(clearUndo, 6000);
}

export function subscribeUndo(fn: (u: UndoItem | null) => void) {
  undoListeners.add(fn);
  fn(undoItem);
  return () => {
    undoListeners.delete(fn);
  };
}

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
