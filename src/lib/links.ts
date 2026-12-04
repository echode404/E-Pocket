export function normalizeUrl(input: string) {
  const t = input.trim();
  if (!t) return '';
  return /^https?:\/\//i.test(t) ? t : 'https://' + t;
}

// Domain sungguhan (a.b, www.a.com, id.shp.ee), alamat IP, atau localhost
const IPV4 = '(?:(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)';
const HOST =
  `(?:(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+(?:[a-z]{2,24}|xn--[a-z0-9-]{2,59})|localhost|${IPV4})`;
const URL_RE = new RegExp(`^https?:\\/\\/${HOST}(?::\\d{2,5})?(?:[/?#]\\S*)?$`, 'i');

// Wajib diawali http:// atau https:// (tidak dilengkapi otomatis), seperti aplikasi contoh
export const isValidUrl = (raw: string) => URL_RE.test(raw.trim());

const NAMED_ENTITIES: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };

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

function pickMeta(html: string, prop: string) {
  const a = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']*)["']`, 'i');
  const b = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${prop}["']`, 'i');
  return html.match(a)?.[1] ?? html.match(b)?.[1];
}

export async function fetchMetadata(url: string) {
  const host = url.replace(/^https?:\/\//i, '').split('/')[0];
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    const html = (await res.text()).slice(0, 200000);
    const rawTitle =
      pickMeta(html, 'og:title') ?? html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? host;
    const image = pickMeta(html, 'og:image');
    return {
      ok: res.ok,
      title: decodeEntities(rawTitle.trim()) || host,
      image: image && image.startsWith('http') ? decodeEntities(image) : undefined,
    };
  } catch {
    return { ok: false, title: host, image: undefined as string | undefined };
  }
}