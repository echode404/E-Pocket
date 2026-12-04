/**
 * theme.ts: PENGATURAN TAMPILAN YANG DIPAKAI BERSAMA
 *
 * Berisi pilihan warna dan ikon untuk koleksi, warna tombol menu, warna tag, dan konversi data lama.
 * File ini hanya berisi data (daftar warna/ikon), tidak ada tampilan.
 *
 * Mau ubah apa?
 *  - Tambah/kurangi pilihan warna koleksi -> COLLECTION_COLORS
 *  - Tambah/kurangi pilihan ikon koleksi  -> COLLECTION_ICONS
 *  - Ganti warna tombol menu tekan-lama   -> ACTION_COLORS
 *  - Ganti warna chip tag                 -> TAG_COLORS
 */

import { Ionicons } from '@expo/vector-icons';

// Tipe nama ikon Ionicons. Dengan tipe ini editor otomatis menyarankan nama ikon yang valid
// (dan memberi garis merah kalau salah ketik).
export type IconName = React.ComponentProps<typeof Ionicons>['name'];

// WARNA KOLEKSI
// Dipakai di: form tambah/edit koleksi (kotak WARNA), tab dan kotak ikon di kartu folder, label folder di kartu link.
// Pilihan warna koleksi (pastel). Tambahkan kode hex-mu sendiri di sini, grid di form otomatis bertambah.
export const COLLECTION_COLORS = [
  '#FFD166', '#FF9EB5', '#C8B6FF', '#9EC5FF', '#8FE3CF', '#A8E6A1', '#D8F28B', '#FFB26B',
  '#F5E1B8', '#D9DDE3', '#A9BDD6', '#E3A8D8', '#D2A98B', '#FFC9A8', '#FF9A9A', '#A5A8FF',
];

// IKON KOLEKSI
// Dipakai di: form tambah/edit koleksi (kotak IKON) dan di mana pun ikon sebuah koleksi ditampilkan.
// Pilihan ikon koleksi. Nama ikon dari https://ionic.io/ionicons (pilih yang berakhiran -outline)
export const COLLECTION_ICONS: IconName[] = [
  'folder-outline', 'star-outline', 'heart-outline', 'book-outline', 'musical-notes-outline', 'camera-outline', 'flag-outline', 'moon-outline',
  'sunny-outline', 'cloud-outline', 'location-outline', 'calendar-outline', 'globe-outline', 'gift-outline', 'leaf-outline', 'briefcase-outline',
  'cart-outline', 'airplane-outline', 'car-outline', 'cafe-outline', 'film-outline', 'headset-outline', 'color-palette-outline', 'game-controller-outline',
  'barbell-outline', 'cash-outline', 'call-outline', 'desktop-outline', 'time-outline', 'bulb-outline', 'school-outline', 'shield-outline',
  'restaurant-outline', 'tv-outline', 'notifications-outline', 'key-outline', 'cube-outline', 'layers-outline', 'code-slash-outline', 'flash-outline',
  'bookmark-outline', 'pricetag-outline', 'home-outline', 'laptop-outline', 'people-outline', 'paw-outline', 'medkit-outline', 'bicycle-outline',
  'boat-outline', 'bus-outline', 'train-outline', 'wallet-outline', 'basket-outline', 'bag-handle-outline', 'shirt-outline', 'pizza-outline',
  'beer-outline', 'wine-outline', 'football-outline', 'fitness-outline', 'newspaper-outline', 'mail-outline', 'chatbubble-outline', 'image-outline',
  'videocam-outline', 'mic-outline', 'diamond-outline', 'rocket-outline', 'trophy-outline', 'hammer-outline', 'flask-outline', 'planet-outline',
  'umbrella-outline', 'snow-outline', 'flame-outline', 'water-outline', 'happy-outline', 'glasses-outline', 'watch-outline', 'phone-portrait-outline',
  'wifi-outline', 'server-outline', 'link-outline', 'document-text-outline', 'clipboard-outline', 'library-outline', 'easel-outline', 'ribbon-outline',
];

// Ikon bawaan untuk koleksi baru (dan pengganti kalau ikon yang tersimpan tidak valid).
export const DEFAULT_ICON: IconName = 'folder-outline';

// WARNA TOMBOL MENU TEKAN-LAMA
// Dipakai oleh ActionSheet.tsx. Kuncinya (open, edit, share, pin, danger) dipilih lewat properti `tone` pada tiap aksi.
// Warna tombol di menu bawah
export const ACTION_COLORS = {
  open: '#A8E6A1',   // Buka: hijau
  edit: '#FFD166',   // Edit: kuning
  share: '#9EC5FF',  // Bagikan: biru
  pin: '#FFB26B',    // Pin: oranye
  danger: '#FF9A9A', // Hapus: merah
};

// WARNA CHIP TAG di halaman Cari (tab Tag). Warna dipakai bergantian sesuai urutan tag.
// Mau tambah warna? Cukup tambahkan kode hex di akhir daftar.
export const TAG_COLORS = ['#FF9A9A', '#FFD166', '#8FE3CF', '#9EC5FF', '#C8B6FF', '#FFB26B'];

// Versi lama aplikasi menyimpan ikon koleksi sebagai emoji dan warnanya pekat.
// Dua peta di bawah mengubahnya otomatis ke ikon garis dan warna pastel yang sekarang. Data lama tidak perlu dihapus.
/* ---------- Konversi data lama (emoji dan warna pekat) ---------- */

// Emoji lama -> nama ikon Ionicons yang setara.
const LEGACY_ICON_MAP: Record<string, IconName> = {
  '📁': 'folder-outline', '🛒': 'cart-outline', '⭐': 'star-outline', '💼': 'briefcase-outline',
  '🎮': 'game-controller-outline', '🍜': 'restaurant-outline', '✈️': 'airplane-outline', '✈': 'airplane-outline',
  '📚': 'book-outline', '🎵': 'musical-notes-outline', '💡': 'bulb-outline', '🏠': 'home-outline', '💻': 'laptop-outline',
};

// Warna pekat lama -> warna pastel yang sekarang.
const LEGACY_COLOR_MAP: Record<string, string> = {
  '#F97316': '#FFB26B', '#EF4444': '#FF9A9A', '#EAB308': '#FFD166', '#22C55E': '#A8E6A1',
  '#06B6D4': '#8FE3CF', '#3B82F6': '#9EC5FF', '#8B5CF6': '#C8B6FF', '#EC4899': '#FF9EB5', '#9CA3AF': '#D9DDE3',
};

// Memastikan nilai ikon yang tersimpan valid: emoji lama diubah lewat peta di atas,
// nama ikon yang bentuknya wajar dipakai apa adanya, selain itu diganti DEFAULT_ICON.
export function normalizeIcon(icon: string): IconName {
  if (LEGACY_ICON_MAP[icon]) return LEGACY_ICON_MAP[icon];
  return (/^[a-z][a-z0-9-]*$/.test(icon) ? icon : DEFAULT_ICON) as IconName;
}

// Mengubah warna pekat lama jadi pastel. Warna yang sudah baru dikembalikan apa adanya.
export const normalizeColor = (c: string) => LEGACY_COLOR_MAP[c.toUpperCase()] ?? c;
