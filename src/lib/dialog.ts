/**
 * dialog.ts: DIALOG KONFIRMASI DAN PESAN, bisa dipanggil dari mana saja
 *
 * Cara pakai di file lain:
 *   import { confirmDialog, alertDialog } from '../components/ConfirmDialog';
 *
 * File ini hanya menyimpan "dialog mana yang sedang tampil". Tampilannya digambar oleh
 * ConfirmHost di components/ConfirmDialog.tsx (dipasang sekali di app/_layout.tsx).
 */

// Isi sebuah dialog. Hanya `title` yang wajib.
// Label tombol bawaan: konfirmasi = "Hapus", batal = "Batal".
export type DialogOptions = {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string | null; // null = tanpa tombol batal (mode pesan)
  tone?: 'danger' | 'primary'; // danger = merah muda + tulisan putih, primary = kuning
  onConfirm?: () => void;
  onCancel?: () => void;
};

// Dialog yang sedang tampil (null = tidak ada). Disimpan di luar React supaya dialog bisa
// dipanggil dari fungsi biasa mana pun, bukan hanya dari dalam komponen.
let current: DialogOptions | null = null;
// Daftar penerima kabar. ConfirmHost (ConfirmDialog.tsx) mendaftar di sini untuk tahu kapan harus menampilkan/menutup dialog.
const subs = new Set<(d: DialogOptions | null) => void>();
// Memberi tahu semua penerima bahwa dialog berubah.
const emit = () => subs.forEach((f) => f(current));

// Menampilkan dialog.
export function showDialog(o: DialogOptions) {
  current = o;
  emit();
}

// Menutup dialog yang sedang tampil.
export function closeDialog() {
  current = null;
  emit();
}

// Mendaftar untuk menerima perubahan dialog. Mengembalikan fungsi untuk berhenti mendaftar.
// Dipakai hanya oleh ConfirmHost.
export function subscribeDialog(fn: (d: DialogOptions | null) => void) {
  subs.add(fn);
  fn(current);
  return () => {
    subs.delete(fn);
  };
}

// Contoh: confirmDialog({ title: 'Hapus link', message: '...', onConfirm: () => hapus() })
// tone 'danger' (bawaan) = tombol konfirmasi merah muda; 'primary' = kuning.
// Konfirmasi dua tombol (Batal / Hapus)
export const confirmDialog = (o: Omit<DialogOptions, 'tone'> & { tone?: 'danger' | 'primary' }) =>
  showDialog({ tone: 'danger', ...o });

// Contoh: alertDialog('Sudah ada', 'Link ini sudah tersimpan.')
// Pesan satu tombol (OK) seperti "URL tidak valid"
export const alertDialog = (title: string, message?: string, onOk?: () => void) =>
  showDialog({ title, message, confirmLabel: 'OK', cancelLabel: null, tone: 'primary', onConfirm: onOk });
