import { normalizeColor, normalizeIcon } from './theme';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { alertDialog } from './dialog';
import { fetchMetadata, isValidUrl, normalizeUrl } from './links';
import { Linking } from 'react-native';

export type Collection = { id: string; name: string; color: string; icon: string };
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
  isPinned?: boolean; // <-- TAMBAHKAN INI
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

const DEFAULT_COL: Collection = { id: UNSORTED, name: 'Belum Diurutkan', color: '#D9DDE3', icon: 'folder-outline' };

export const host = (url: string) =>
  url.replace(/^https?:\/\//i, '').replace(/^www\./, '').split('/')[0];

export async function loadData(): Promise<Data> {
  const raw = await AsyncStorage.getItem(KEY);
  if (raw) {
    const d: Data = JSON.parse(raw);
    d.collections = d.collections.map((c) => ({ ...c, icon: normalizeIcon(c.icon), color: normalizeColor(c.color) }));
    if (!d.collections.some((c) => c.id === UNSORTED)) d.collections.unshift(DEFAULT_COL);
    return d;
  }
  const old = await AsyncStorage.getItem('epocket_links');
  const oldLinks = old ? JSON.parse(old) : [];
  return {
    collections: [DEFAULT_COL],
    links: oldLinks.map((l: any) => ({
      ...l, collectionId: UNSORTED, tags: [], note: '', seen: true,
    })),
  };
}

export async function saveData(d: Data) {
  await AsyncStorage.setItem(KEY, JSON.stringify(d));
}

export function useData() {
  const [data, setData] = useState<Data>({ collections: [DEFAULT_COL], links: [] });
  const ref = useRef(data);

  const reload = useCallback(() => {
    loadData().then((d) => {
      ref.current = d;
      setData(d);
    });
  }, []);

  useFocusEffect(reload);

  useEffect(() => {
    restoreListeners.add(reload);
    return () => {
      restoreListeners.delete(reload);
    };
  }, [reload]);

  const update: Updater = async (fn) => {
    const next = fn(ref.current);
    ref.current = next;
    setData(next);
    await saveData(next);
  };

  return { data, update };
}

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
    id: Date.now().toString(),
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

// Menyimpan pilihan (mis. urutan sortir) supaya tidak kembali ke bawaan saat aplikasi dibuka lagi
export function usePersistedState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);

  useEffect(() => {
    AsyncStorage.getItem('pref_' + key).then((v) => {
      if (v) setValue(JSON.parse(v));
    });
  }, [key]);

  const set = (v: T) => {
    setValue(v);
    AsyncStorage.setItem('pref_' + key, JSON.stringify(v));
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

// --- Urungkan (undo) global: dipakai lintas layar ---
export type UndoItem = { message: string; snapshot: Data };

const restoreListeners = new Set<() => void>();
const undoListeners = new Set<(u: UndoItem | null) => void>();
let undoItem: UndoItem | null = null;
let undoTimer: ReturnType<typeof setTimeout> | null = null;

export async function restoreData(d: Data) {
  await saveData(d);
  restoreListeners.forEach((fn) => fn());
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

// Buka link di browser sekaligus mencatat riwayat bukanya (untuk "Link yang sering dibuka")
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