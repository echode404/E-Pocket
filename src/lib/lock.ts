/**
 * lock.ts: STATUS "APLIKASI SEDANG TERKUNCI"
 *
 * Layar kunci (components/LockScreen.tsx) hanyalah lapisan di atas aplikasi. Menu dari bawah dan dialog
 * tampil di jendela tersendiri yang selalu berada di atas segalanya, jadi tanpa file ini mereka tetap
 * terlihat di atas layar kunci. Status di sini dibaca oleh mereka supaya menyembunyikan diri saat terkunci.
 */

import { useEffect, useState } from 'react';

// Status kunci aplikasi yang bisa dibaca semua komponen.
// Menu dari bawah dan dialog memakai Modal (jendela terpisah di atas layar), jadi mereka harus
// menyembunyikan diri sendiri saat aplikasi terkunci, kalau tidak akan tampil di atas layar kunci.
let locked = true; // aplikasi selalu mulai dalam keadaan terkunci
const listeners = new Set<(v: boolean) => void>();

// Mengubah status kunci. Dipanggil hanya oleh app/_layout.tsx.
export function setLockedState(v: boolean) {
  if (locked === v) return;
  locked = v;
  listeners.forEach((fn) => fn(v));
}

// Hook untuk membaca status kunci di komponen: `const locked = useLocked();`
// Komponen akan tergambar ulang otomatis saat status berubah. Dipakai oleh Sheet (ui.tsx) dan ConfirmHost.
export function useLocked() {
  const [value, setValue] = useState(locked);
  useEffect(() => {
    listeners.add(setValue);
    setValue(locked);
    return () => {
      listeners.delete(setValue);
    };
  }, []);
  return value;
}
