import { useEffect, useState } from 'react';

// Status kunci aplikasi yang bisa dibaca semua komponen.
// Menu dari bawah dan dialog memakai Modal (jendela terpisah di atas layar), jadi mereka harus
// menyembunyikan diri sendiri saat aplikasi terkunci, kalau tidak akan tampil di atas layar kunci.
let locked = true; // aplikasi selalu mulai dalam keadaan terkunci
const listeners = new Set<(v: boolean) => void>();

export function setLockedState(v: boolean) {
  if (locked === v) return;
  locked = v;
  listeners.forEach((fn) => fn(v));
}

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
