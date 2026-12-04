/**
 * share.ts: FORMAT TEKS UNTUK FITUR "BAGIKAN"
 *
 * Semua tombol Bagikan di aplikasi memakai file ini, jadi hasilnya selalu seragam.
 * Mau ubah format teks yang dikirim? Ubah di sini saja (lihat contoh format di bawah).
 */

import { Share } from 'react-native';
import { alertDialog } from './dialog';
import type { Collection, LinkItem } from './store';

// Satu-satunya tempat format teks "Bagikan" ditentukan, supaya semua fitur share hasilnya sama.
//
// Satu link:
//   Judul link
//   https://alamat-link
//
// Satu koleksi:
//   Koleksi: Nama koleksi
//
//   1. Judul pertama
//   https://alamat-pertama
//
//   2. Judul kedua
//   https://alamat-kedua

// Daftar bernomor: "1. Judul" lalu alamatnya di baris bawah, tiap link dipisah satu baris kosong.
const numbered = (links: LinkItem[]) =>
  links.map((l, i) => `${i + 1}. ${l.title}\n${l.url}`).join('\n\n');

// Membuka menu Bagikan bawaan HP (WhatsApp, Telegram, dst.). Kalau pengguna membatalkan, diabaikan.
const send = (message: string) => {
  Share.share({ message }).catch(() => {});
};

// Bagikan SATU link. Dipakai di: detail link, menu tekan-lama link (Cari dan detail koleksi).
export const shareLink = (l: LinkItem) => send(`${l.title}\n${l.url}`);

// Dipakai oleh mode pilih di detail koleksi (tombol Bagikan).
// Beberapa link yang dipilih (mode pilih). Satu link memakai format satu link.
export function shareLinks(links: LinkItem[]) {
  if (links.length === 0) return;
  if (links.length === 1) return shareLink(links[0]);
  send(numbered(links));
}

// Bagikan SATU koleksi beserta isinya. Dipakai di: beranda (tekan lama folder), Cari (tekan lama folder),
// dan menu titik tiga di detail koleksi. Koleksi kosong menampilkan dialog "Kosong" dan tidak membagikan apa-apa.
export function shareCollection(c: Collection, links: LinkItem[]) {
  if (links.length === 0) {
    alertDialog('Kosong', 'Folder ini belum ada link untuk dibagikan.');
    return;
  }
  send(`Koleksi: ${c.name}\n\n${numbered(links)}`);
}
