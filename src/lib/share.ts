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

const numbered = (links: LinkItem[]) =>
  links.map((l, i) => `${i + 1}. ${l.title}\n${l.url}`).join('\n\n');

const send = (message: string) => {
  Share.share({ message }).catch(() => {});
};

export const shareLink = (l: LinkItem) => send(`${l.title}\n${l.url}`);

// Beberapa link yang dipilih (mode pilih). Satu link memakai format satu link.
export function shareLinks(links: LinkItem[]) {
  if (links.length === 0) return;
  if (links.length === 1) return shareLink(links[0]);
  send(numbered(links));
}

export function shareCollection(c: Collection, links: LinkItem[]) {
  if (links.length === 0) {
    alertDialog('Kosong', 'Folder ini belum ada link untuk dibagikan.');
    return;
  }
  send(`Koleksi: ${c.name}\n\n${numbered(links)}`);
}
