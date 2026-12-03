# E-Pocket

Aplikasi Expo / React Native untuk menyimpan link ke dalam koleksi. Semua data disimpan lokal di perangkat (tanpa server).

## Fitur

- Simpan link cepat dari beranda, otomatis mengambil judul dan gambar situs
- Koleksi berwarna dengan ikon, tag, catatan, dan sematkan (pin)
- Daftar **Sering Dibuka** / **Baru Dibuka** di beranda (ketuk judulnya untuk berganti urutan)
- Pencarian, sortir, mode pilih banyak link, urungkan (undo)
- Kunci password; terkunci lagi setelah 1 menit di background

## Menjalankan

```bash
npm install
npx expo start
```

Perintah lain: `npx expo lint`, `npx tsc --noEmit`, `npx expo-doctor`.

## Struktur

- `src/app/` — layar (Expo Router): beranda `links.tsx`, `search.tsx`, `collection/[id].tsx`, `link/[id].tsx`
- `src/components/` — komponen bersama (`ui.tsx` berisi `Brut`, `FolderCard`, `PasteButton`, dll.)
- `src/lib/store.ts` — data bersama semua layar, penyimpanan, undo
- `src/lib/links.ts` — validasi URL dan pengambilan metadata

## Catatan keamanan

Password hanya mengunci tampilan aplikasi. Hash-nya disimpan di SecureStore dan percobaan salah dibatasi, tetapi
data link di AsyncStorage **tidak dienkripsi**. Jangan simpan informasi yang sangat sensitif di dalamnya.

## Data lama yang rusak

Jika data tersimpan rusak, aplikasi menyimpan salinannya di kunci `epocket_v2_corrupt_<waktu>` sebelum memulai dari kosong.
