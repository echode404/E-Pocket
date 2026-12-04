/**
 * links.ts: ALAMAT (URL) DAN INFORMASI SITUS
 *
 * Isi: merapikan dan memeriksa alamat link, serta mengambil judul + gambar dari situsnya.
 * Dipakai oleh: store.ts (menyimpan link) dan layar detail link (tombol Muat Ulang).
 */

// Merapikan alamat yang diketik/ditempel: spasi di ujung dibuang dan kalau belum diawali
// http:// atau https:// maka ditambahkan https://. Teks kosong menghasilkan teks kosong.
export function normalizeUrl(input: string) {
  const t = input.trim();
  if (!t) return '';
  return /^https?:\/\//i.test(t) ? t : 'https://' + t;
}

// PEMERIKSA ALAMAT (URL)
// Tiga potongan di bawah (IPV4, HOST, URL_RE) disusun jadi satu pola yang menerima:
//   domain (a.com, www.a.com, id.shp.ee), alamat IP, atau localhost, lalu opsional port dan path.
// Domain sungguhan (a.b, www.a.com, id.shp.ee), alamat IP, atau localhost
const IPV4 = '(?:(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)';
const HOST =
  `(?:(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+(?:[a-z]{2,24}|xn--[a-z0-9-]{2,59})|localhost|${IPV4})`;
// Pola lengkap: http(s)://  + HOST + (port) + (path/query).
const URL_RE = new RegExp(`^https?:\\/\\/${HOST}(?::\\d{2,5})?(?:[/?#]\\S*)?$`, 'i');

// Dipakai sebelum menyimpan link. Alamat tanpa http(s):// dianggap tidak valid
// (muncul dialog "URL tidak valid").
// Wajib diawali http:// atau https:// (tidak dilengkapi otomatis), seperti aplikasi contoh
export const isValidUrl = (raw: string) => URL_RE.test(raw.trim());

// Entitas HTML bernama yang dikenali (&amp; &quot; &apos; &lt; &gt; &nbsp;).
// Entitas bentuk angka (&#064; atau &#x40;) ditangani langsung di decodeEntities().
const NAMED_ENTITIES: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };

// Dipakai pada judul dan alamat gambar yang diambil dari situs, karena situs sering menulis
// karakter khusus dalam bentuk kode HTML.
// Mengubah entitas HTML jadi huruf aslinya, termasuk bentuk angka seperti &#064; (@) dan &#x27; (')
export function decodeEntities(s: string) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      try {
        return String.fromCodePoint(code);
      } catch {
        return m;
      }
    }
    return NAMED_ENTITIES[e.toLowerCase()] ?? m;
  });
}

// Mencari isi sebuah tag <meta> (misal og:title atau og:image) di dalam teks HTML.
// Mendukung dua urutan atribut: property lebih dulu atau content lebih dulu.
function pickMeta(html: string, prop: string) {
  // Kutip pembuka dicocokkan lagi dengan kutip penutup (\1), supaya judul seperti "Domino's Pizza" tidak terpotong
  const content = `content=(["'])((?:(?!\\1)[\\s\\S])*)\\1`;
  const a = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*${content}`, 'i');
  const b = new RegExp(`<meta[^>]+${content}[^>]*(?:property|name)=["']${prop}["']`, 'i');
  return html.match(a)?.[2] ?? html.match(b)?.[2];
}

// MENGAMBIL JUDUL DAN GAMBAR DARI SEBUAH LINK
// Dipanggil saat link ditambahkan (store.ts -> addLinkTo) dan saat tombol "Muat Ulang" ditekan.
//
// Langkahnya: buka halaman (maks. 8 detik), baca 200 KB pertama, ambil og:title (cadangan: tag <title>,
// lalu nama situs) dan og:image.
//
// Hasil: { ok, title, image }.
//   ok = false kalau gagal (tidak ada internet, timeout, atau halaman error 404/403/500). Dalam kasus itu
//   judulnya nama situs saja, supaya judul halaman error tidak ikut tersimpan.
//
// Mau ubah batas waktu? Angka 8000 (milidetik) di bawah.
export async function fetchMetadata(url: string) {
  const host = url.replace(/^https?:\/\//i, '').split('/')[0];
  const fallback = { ok: false, title: host, image: undefined as string | undefined };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    const html = (await res.text()).slice(0, 200000);
    // Halaman error (404, 403, 500, ...) punya judul seperti "Maaf. Terjadi error" yang tidak berguna
    if (!res.ok) return fallback;
    const rawTitle =
      pickMeta(html, 'og:title') ?? html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? host;
    const image = pickMeta(html, 'og:image');
    return {
      ok: true,
      title: decodeEntities(rawTitle.trim()) || host,
      image: image && image.startsWith('http') ? decodeEntities(image) : undefined,
    };
  } catch {
    return fallback;
  } finally {
    clearTimeout(timer); // berhenti menghitung mundur, apa pun hasilnya
  }
}
