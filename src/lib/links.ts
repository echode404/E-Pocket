export function normalizeUrl(input: string) {
  const t = input.trim();
  if (!t) return '';
  return /^https?:\/\//i.test(t) ? t : 'https://' + t;
}

const HOST = '(?:(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+[a-z]{2,}|localhost|\\d{1,3}(?:\\.\\d{1,3}){3})';
const URL_RE = new RegExp(`^https?:\\/\\/${HOST}(?::\\d{2,5})?(?:[/?#]\\S*)?$`, 'i');

// Harus alamat web sungguhan (mis. google.com atau https://google.com/abc), bukan teks biasa
export const isValidUrl = (raw: string) => URL_RE.test(normalizeUrl(raw));

function decode(s: string) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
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
      title: decode(rawTitle.trim()) || host,
      image: image && image.startsWith('http') ? decode(image) : undefined,
    };
  } catch {
    return { ok: false, title: host, image: undefined as string | undefined };
  }
}