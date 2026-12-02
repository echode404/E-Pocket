export type DialogOptions = {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string | null; // null = tanpa tombol batal (mode pesan)
  tone?: 'danger' | 'primary'; // danger = merah muda + tulisan putih, primary = kuning
  onConfirm?: () => void;
  onCancel?: () => void;
};

let current: DialogOptions | null = null;
const subs = new Set<(d: DialogOptions | null) => void>();
const emit = () => subs.forEach((f) => f(current));

export function showDialog(o: DialogOptions) {
  current = o;
  emit();
}

export function closeDialog() {
  current = null;
  emit();
}

export function subscribeDialog(fn: (d: DialogOptions | null) => void) {
  subs.add(fn);
  fn(current);
  return () => {
    subs.delete(fn);
  };
}

// Konfirmasi dua tombol (Batal / Hapus)
export const confirmDialog = (o: Omit<DialogOptions, 'tone'> & { tone?: 'danger' | 'primary' }) =>
  showDialog({ tone: 'danger', ...o });

// Pesan satu tombol (OK) seperti "URL tidak valid"
export const alertDialog = (title: string, message?: string, onOk?: () => void) =>
  showDialog({ title, message, confirmLabel: 'OK', cancelLabel: null, tone: 'primary', onConfirm: onOk });