import 'dotenv/config';
import express from 'express';
import dns from 'dns/promises';
import http from 'http';
import https from 'https';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';
import zlib from 'zlib';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

const MAX_HTML_BYTES = 1200 * 1024;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 8500;
const MAX_REDIRECTS = 4;

const CRAWLER_USER_AGENTS = [
  'WhatsApp/2.23.20.0',
  'facebookexternalhit/1.1',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
];

function isPrivateOrReservedIp(ip: string): boolean {
  const cleaned = ip.trim().toLowerCase();
  if (cleaned.startsWith('::ffff:')) {
    return isPrivateOrReservedIp(cleaned.slice(7));
  }

  const version = net.isIP(cleaned);
  if (version === 4) {
    const parts = cleaned.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = parts;
    if (a === 0) return true;
    if (a === 10) return true;
    if (a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }

  if (version === 6) {
    if (cleaned === '::' || cleaned === '::1') return true;
    if (
      cleaned.startsWith('fe80:') ||
      cleaned.startsWith('fe9') ||
      cleaned.startsWith('fea') ||
      cleaned.startsWith('feb')
    ) {
      return true;
    }
    if (cleaned.startsWith('fc') || cleaned.startsWith('fd')) return true;
    if (cleaned.startsWith('ff')) return true;
    return false;
  }

  return true;
}

async function assertSafePublicUrl(rawUrl: string): Promise<{
  parsed: URL;
  pinnedAddress: string;
  pinnedFamily: 4 | 6;
}> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Invalid URL format.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http and https URLs are supported.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URLs with embedded credentials are not allowed.');
  }
  if (parsed.port && parsed.port !== '80' && parsed.port !== '443') {
    throw new Error('Custom ports are not allowed.');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal'
  ) {
    throw new Error('Private or local addresses are not allowed.');
  }

  const ipVer = net.isIP(host);
  if (ipVer === 4 || ipVer === 6) {
    if (isPrivateOrReservedIp(host)) {
      throw new Error('Private or reserved IP addresses are not allowed.');
    }
    return { parsed, pinnedAddress: host, pinnedFamily: ipVer };
  }

  const records = await dns.lookup(host, { all: true });
  if (!records || records.length === 0) {
    throw new Error('Could not resolve host.');
  }
  for (const record of records) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new Error('Host resolved to a private or restricted IP address.');
    }
  }

  const first = records[0];
  return {
    parsed,
    pinnedAddress: first.address,
    pinnedFamily: first.family === 6 ? 6 : 4,
  };
}

interface HttpResult {
  statusCode: number;
  headers: http.IncomingHttpHeaders;
  body: Buffer;
  finalUrl: string;
}

function requestOnce(
  parsed: URL,
  pinnedAddress: string,
  pinnedFamily: 4 | 6,
  reqHeaders: Record<string, string>,
  maxBytes: number
): Promise<{ statusCode: number; headers: http.IncomingHttpHeaders; body: Buffer }> {
  return new Promise((resolve, reject) => {
    const isHttps = parsed.protocol === 'https:';
    const transport = isHttps ? https : http;

    const req = transport.request(
      parsed,
      {
        method: 'GET',
        headers: reqHeaders,
        lookup: (_hostname, options, callback) => {
          if (options && typeof options === 'object' && 'all' in options && options.all) {
            (
              callback as unknown as (
                err: NodeJS.ErrnoException | null,
                addresses: Array<{ address: string; family: number }>
              ) => void
            )(null, [{ address: pinnedAddress, family: pinnedFamily }]);
          } else {
            callback(null, pinnedAddress, pinnedFamily);
          }
        },
      },
      (res) => {
        const statusCode = res.statusCode || 0;
        if (statusCode >= 300 && statusCode < 400) {
          res.resume();
          resolve({ statusCode, headers: res.headers, body: Buffer.alloc(0) });
          return;
        }

        const encoding = String(res.headers['content-encoding'] || '').toLowerCase();
        let stream: NodeJS.ReadableStream = res;

        if (encoding === 'gzip') {
          const gunzip = zlib.createGunzip();
          res.pipe(gunzip);
          stream = gunzip;
        } else if (encoding === 'deflate') {
          const inflate = zlib.createInflate();
          res.pipe(inflate);
          stream = inflate;
        } else if (encoding === 'br') {
          const brotli = zlib.createBrotliDecompress();
          res.pipe(brotli);
          stream = brotli;
        }

        const chunks: Buffer[] = [];
        let total = 0;
        let finished = false;

        const done = () => {
          if (finished) return;
          finished = true;
          resolve({
            statusCode,
            headers: res.headers,
            body: Buffer.concat(chunks),
          });
        };

        stream.on('data', (chunk: Buffer) => {
          total += chunk.length;
          if (total <= maxBytes) {
            chunks.push(chunk);
          } else {
            const overflow = total - maxBytes;
            const keep = chunk.length - overflow;
            if (keep > 0) chunks.push(chunk.subarray(0, keep));
            res.destroy();
            done();
          }
        });

        stream.on('end', done);
        stream.on('error', (err) => {
          if (chunks.length > 0) done();
          else reject(err);
        });
      }
    );

    req.setTimeout(FETCH_TIMEOUT_MS, () => {
      req.destroy(new Error('Request timed out'));
    });

    req.on('error', reject);
    req.end();
  });
}

async function fetchWithValidatedRedirects(
  rawUrl: string,
  reqHeaders: Record<string, string>,
  maxBytes: number
): Promise<HttpResult | null> {
  let currentUrl = rawUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const { parsed, pinnedAddress, pinnedFamily } = await assertSafePublicUrl(currentUrl);
    const res = await requestOnce(parsed, pinnedAddress, pinnedFamily, reqHeaders, maxBytes);

    if (res.statusCode >= 300 && res.statusCode < 400) {
      const location = res.headers.location;
      if (!location) return { ...res, finalUrl: parsed.href };
      const nextUrl = new URL(Array.isArray(location) ? location[0] : location, parsed.href).href;
      currentUrl = nextUrl;
      continue;
    }

    return { ...res, finalUrl: parsed.href };
  }

  return null;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\\u002F/gi, '/')
    .replace(/\\\//g, '/')
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) ? String.fromCharCode(code) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCharCode(code) : '';
    })
    .trim();
}

function parseAttributes(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex = /([a-zA-Z0-9_:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(tag)) !== null) {
    const key = match[1].toLowerCase();
    const value = match[2] ?? match[3] ?? match[4] ?? '';
    attrs[key] = decodeHtmlEntities(value);
  }
  return attrs;
}

function resolveSafeHttpUrl(candidate: string, baseUrl: string): string {
  let cleaned = decodeHtmlEntities(candidate).trim();
  if (!cleaned || cleaned.startsWith('data:') || cleaned.startsWith('javascript:')) return '';
  if (cleaned.startsWith('//')) {
    cleaned = `https:${cleaned}`;
  }
  try {
    const resolved = new URL(cleaned, baseUrl);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return '';
    return resolved.href.slice(0, 2048);
  } catch {
    return '';
  }
}

function isLikelyProductPhoto(url: string): boolean {
  const lower = url.toLowerCase();
  if (lower.endsWith('.svg') || lower.includes('favicon') || lower.includes('1x1')) {
    return false;
  }
  if (lower.includes('sprite') || lower.includes('pixel.gif') || lower.includes('blank.gif')) {
    return false;
  }
  if (lower.includes('app-icon_')) {
    return false;
  }
  return true;
}

function extractFromJsonLd(html: string, baseUrl: string): {
  imageUrl?: string;
  title?: string;
  price?: string;
  currency?: string;
} {
  const scriptRegex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;

  const findProductNode = (node: unknown): Record<string, unknown> | null => {
    if (!node || typeof node !== 'object') return null;
    if (Array.isArray(node)) {
      for (const item of node) {
        const found = findProductNode(item);
        if (found) return found;
      }
      return null;
    }
    const obj = node as Record<string, unknown>;
    const rawType = obj['@type'];
    const types = Array.isArray(rawType) ? rawType : [rawType];
    if (types.some((t) => typeof t === 'string' && t.toLowerCase().includes('product'))) {
      return obj;
    }
    if (obj['@graph']) {
      return findProductNode(obj['@graph']);
    }
    return null;
  };

  while ((match = scriptRegex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      const product = findProductNode(parsed);
      if (!product) continue;

      let rawImg = '';
      if (typeof product.image === 'string') {
        rawImg = product.image;
      } else if (Array.isArray(product.image)) {
        const first = product.image[0];
        if (typeof first === 'string') rawImg = first;
        else if (
          first &&
          typeof first === 'object' &&
          typeof (first as Record<string, unknown>).url === 'string'
        ) {
          rawImg = String((first as Record<string, unknown>).url);
        }
      } else if (product.image && typeof product.image === 'object') {
        rawImg = String((product.image as Record<string, unknown>).url || '');
      }

      const offersRaw = Array.isArray(product.offers) ? product.offers[0] : product.offers;
      const offers =
        offersRaw && typeof offersRaw === 'object'
          ? (offersRaw as Record<string, unknown>)
          : null;

      return {
        imageUrl: rawImg ? resolveSafeHttpUrl(rawImg, baseUrl) : '',
        title:
          typeof product.name === 'string' ? decodeHtmlEntities(product.name).slice(0, 160) : '',
        price:
          offers && (offers.price !== undefined || offers.lowPrice !== undefined)
            ? String(offers.price ?? offers.lowPrice).slice(0, 32)
            : '',
        currency:
          offers && typeof offers.priceCurrency === 'string'
            ? offers.priceCurrency.toUpperCase().slice(0, 8)
            : '',
      };
    } catch {
      // Ignore malformed JSON-LD block
    }
  }
  return {};
}

function extractMetadataFromHtml(html: string, baseUrl: string): {
  imageUrl: string;
  title: string;
  store: string;
  price: string;
  currency: string;
} {
  const metaMap = new Map<string, string>();
  const metaRegex = /<meta\b[^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = metaRegex.exec(html)) !== null) {
    const attrs = parseAttributes(m[0]);
    const key = (attrs.property || attrs.name || attrs.itemprop || '').toLowerCase();
    const content = attrs.content || '';
    if (key && content && !metaMap.has(key)) {
      metaMap.set(key, content);
    }
  }

  let imageSrcLink = '';
  const linkRegex = /<link\b[^>]*>/gi;
  while ((m = linkRegex.exec(html)) !== null) {
    const attrs = parseAttributes(m[0]);
    const rel = (attrs.rel || '').toLowerCase();
    if (rel === 'image_src' && attrs.href) {
      imageSrcLink = attrs.href;
      break;
    }
  }

  const jsonLd = extractFromJsonLd(html, baseUrl);

  const amazonHiRes = html.match(/"hiRes"\s*:\s*"(https?:\/\/[^"]+)"/i)?.[1] || '';
  const amazonLarge = html.match(/"large"\s*:\s*"(https?:\/\/[^"]+)"/i)?.[1] || '';
  const amazonOldHires = html.match(/data-old-hires\s*=\s*["'](https?:\/\/[^"']+)["']/i)?.[1] || '';
  const amazonLanding =
    html.match(/id\s*=\s*["']landingImage["'][^>]*src\s*=\s*["'](https?:\/\/[^"']+)["']/i)?.[1] || '';

  const ogImg =
    metaMap.get('og:image:secure_url') ||
    metaMap.get('og:image') ||
    metaMap.get('og:image:url') ||
    '';

  const isAmazonSocialCard = ogImg.includes('_BO30,') || ogImg.includes('PIRIOFOURANDHALF');

  const imageCandidates = [
    isAmazonSocialCard ? amazonHiRes : '',
    isAmazonSocialCard ? amazonOldHires : '',
    isAmazonSocialCard ? amazonLarge : '',
    ogImg,
    metaMap.get('twitter:image:src'),
    metaMap.get('twitter:image'),
    jsonLd.imageUrl,
    amazonHiRes,
    amazonOldHires,
    amazonLanding,
    amazonLarge,
    imageSrcLink,
  ].filter(Boolean) as string[];

  let imageUrl = '';
  for (const rawCandidate of imageCandidates) {
    const resolved = resolveSafeHttpUrl(rawCandidate, baseUrl);
    if (resolved && isLikelyProductPhoto(resolved)) {
      imageUrl = resolved;
      break;
    }
  }

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const htmlTitle = titleMatch?.[1] ? decodeHtmlEntities(titleMatch[1].replace(/\s+/g, ' ')) : '';
  const rawTitle = (
    metaMap.get('og:title') ||
    metaMap.get('twitter:title') ||
    jsonLd.title ||
    htmlTitle ||
    ''
  ).slice(0, 160);

  // Ignore generic store-home titles when a product page returned a soft bot-wall
  const title = /^(amazon\.in|amazon\.com|robot check|access denied)$/i.test(rawTitle.trim())
    ? ''
    : rawTitle;

  const store = (metaMap.get('og:site_name') || '').slice(0, 80);
  const price = (
    metaMap.get('product:price:amount') ||
    metaMap.get('og:price:amount') ||
    jsonLd.price ||
    ''
  ).slice(0, 32);
  const currency = (
    metaMap.get('product:price:currency') ||
    metaMap.get('og:price:currency') ||
    jsonLd.currency ||
    ''
  )
    .toUpperCase()
    .slice(0, 8);

  return { imageUrl, title, store, price, currency };
}

async function fetchProductMetadata(rawUrl: string): Promise<{
  imageUrl: string;
  title: string;
  store: string;
  price: string;
  currency: string;
  blocked: boolean;
}> {
  let lastBlocked = false;

  for (const ua of CRAWLER_USER_AGENTS) {
    try {
      const result = await fetchWithValidatedRedirects(
        rawUrl,
        {
          'User-Agent': ua,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
          'Accept-Encoding': 'gzip, deflate, br',
        },
        MAX_HTML_BYTES
      );

      if (!result) continue;

      if (result.statusCode === 403 || result.statusCode === 429 || result.statusCode === 503) {
        lastBlocked = true;
        continue;
      }

      if (result.statusCode < 200 || result.statusCode >= 300) continue;

      const contentType = String(result.headers['content-type'] || '').toLowerCase();
      if (!contentType.includes('text/html') && !contentType.includes('application/xhtml+xml')) {
        continue;
      }

      const html = result.body.toString('utf8');
      const extracted = extractMetadataFromHtml(html, result.finalUrl);

      if (extracted.imageUrl || extracted.title) {
        return { ...extracted, blocked: false };
      }

      if (/captcha|robot check|access denied|cloudflare/i.test(html.slice(0, 8000))) {
        lastBlocked = true;
      }
    } catch {
      // Try next UA on transient timeout/abort
    }
  }

  return {
    imageUrl: '',
    title: '',
    store: '',
    price: '',
    currency: '',
    blocked: lastBlocked,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'shelfkeep-vault' });
  });

  app.post('/api/products/fetch-metadata', async (req, res) => {
    const rawUrl = req.body?.url;
    if (!rawUrl || typeof rawUrl !== 'string') {
      res.status(400).json({ error: 'A valid product URL is required.' });
      return;
    }

    try {
      await assertSafePublicUrl(rawUrl);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Invalid product URL.',
      });
      return;
    }

    try {
      const result = await fetchProductMetadata(rawUrl);
      res.json(result);
    } catch {
      res.json({
        imageUrl: '',
        title: '',
        store: '',
        price: '',
        currency: '',
        blocked: true,
      });
    }
  });

  app.get('/api/products/image-proxy', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    if (!rawUrl) {
      res.status(400).send('Image URL required');
      return;
    }

    try {
      await assertSafePublicUrl(rawUrl);
    } catch {
      res.status(400).send('Invalid image URL');
      return;
    }

    try {
      const result = await fetchWithValidatedRedirects(
        rawUrl,
        {
          'User-Agent': CRAWLER_USER_AGENTS[2],
          Accept: 'image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8,*/*;q=0.5',
          'Accept-Encoding': 'gzip, deflate, br',
        },
        MAX_IMAGE_BYTES
      );

      if (!result || result.statusCode < 200 || result.statusCode >= 300) {
        res.status(404).send('Image unavailable');
        return;
      }

      const contentType = String(result.headers['content-type'] || '')
        .toLowerCase()
        .split(';')[0]
        .trim();
      const allowedImageTypes = new Set([
        'image/jpeg',
        'image/jpg',
        'image/png',
        'image/webp',
        'image/gif',
        'image/avif',
      ]);
      if (!allowedImageTypes.has(contentType)) {
        res.status(415).send('Unsupported image type');
        return;
      }

      res.setHeader('Content-Type', contentType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(result.body);
    } catch {
      res.status(502).send('Could not load image');
    }
  });

  if (isProduction) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ShelfKeep server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
