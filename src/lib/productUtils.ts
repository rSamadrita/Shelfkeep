import { ProductDraft, ProductPriority, ProductStatus } from '../types/vault';

const KNOWN_STORES: Array<[RegExp, string]> = [
  [/amazon\./i, 'Amazon'],
  [/amzn\./i, 'Amazon'],
  [/flipkart\./i, 'Flipkart'],
  [/myntra\./i, 'Myntra'],
  [/ajio\./i, 'Ajio'],
  [/nykaa\./i, 'Nykaa'],
  [/meesho\./i, 'Meesho'],
  [/etsy\./i, 'Etsy'],
  [/ebay\./i, 'eBay'],
  [/target\./i, 'Target'],
  [/walmart\./i, 'Walmart'],
  [/bestbuy\./i, 'Best Buy'],
  [/apple\./i, 'Apple'],
  [/nike\./i, 'Nike'],
  [/adidas\./i, 'Adidas'],
  [/zara\./i, 'Zara'],
  [/hm\.com/i, 'H&M'],
  [/uniqlo\./i, 'Uniqlo'],
  [/sephora\./i, 'Sephora'],
  [/ikea\./i, 'IKEA'],
  [/asos\./i, 'ASOS'],
  [/nordstrom\./i, 'Nordstrom'],
  [/ssense\./i, 'SSENSE'],
  [/farfetch\./i, 'Farfetch'],
  [/mrporter\./i, 'MR PORTER'],
  [/net-a-porter\./i, 'NET-A-PORTER'],
  [/tatacliq\./i, 'Tata CLiQ'],
  [/blinkit\./i, 'Blinkit'],
  [/zepto/i, 'Zepto'],
  [/croma\./i, 'Croma'],
  [/reliancedigital\./i, 'Reliance Digital'],
];

export function isValidHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.length < 8 || trimmed.length > 2048) return false;
  if (!/^https?:\/\/.+/i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function detectStoreFromUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
    for (const [pattern, label] of KNOWN_STORES) {
      if (pattern.test(host)) return label;
    }
    const base = host.split('.')[0] || '';
    if (!base) return '';
    return base.charAt(0).toUpperCase() + base.slice(1);
  } catch {
    return '';
  }
}

export function getHostnameLabel(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.hostname.replace(/^www\./i, '');
  } catch {
    return rawUrl;
  }
}

export function createSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function parseNumericPrice(price: string): number | null {
  const cleaned = price.replace(/[^0-9.]/g, '');
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function formatDisplayPrice(price: string, currency: string): string {
  const trimmed = price.trim();
  if (!trimmed) return 'Price not set';
  const symbolMap: Record<string, string> = {
    USD: '$',
    INR: '₹',
    EUR: '€',
    GBP: '£',
    JPY: '¥',
    CAD: 'C$',
    AUD: 'A$',
  };
  const symbol = symbolMap[currency] || currency || '';
  if (/^[$₹€£¥]/.test(trimmed)) return trimmed;
  return `${symbol}${trimmed}`;
}

export function sanitizeProductDraft(draft: ProductDraft): {
  valid: boolean;
  error?: string;
  sanitized?: ProductDraft;
} {
  const url = draft.url.trim();
  const title = draft.title.trim().slice(0, 160);
  const store = draft.store.trim().slice(0, 80);
  const price = draft.price.trim().slice(0, 32);
  const currency = (draft.currency.trim() || 'USD').slice(0, 8);
  const rawCol = draft.collectionId.trim() || 'uncategorized';
  const collectionId = /^[a-zA-Z0-9_-]+$/.test(rawCol) ? rawCol.slice(0, 128) : 'uncategorized';
  const notes = draft.notes.trim().slice(0, 1000);
  const imageUrl = draft.imageUrl.trim().slice(0, 2048);

  if (!isValidHttpUrl(url)) {
    return { valid: false, error: 'Enter a valid product link starting with http:// or https://.' };
  }
  if (!title) {
    return { valid: false, error: 'Please enter a product title.' };
  }
  if (!store) {
    return { valid: false, error: 'Please enter the shopping app or store name.' };
  }
  if (imageUrl && !isValidHttpUrl(imageUrl)) {
    return { valid: false, error: 'Optional image URL must start with http:// or https://.' };
  }

  const allowedPriorities: ProductPriority[] = ['low', 'medium', 'high'];
  const allowedStatuses: ProductStatus[] = ['saved', 'purchased', 'archived'];

  return {
    valid: true,
    sanitized: {
      url,
      title,
      store,
      price,
      currency,
      collectionId,
      priority: allowedPriorities.includes(draft.priority) ? draft.priority : 'medium',
      status: allowedStatuses.includes(draft.status) ? draft.status : 'saved',
      notes,
      imageUrl,
    },
  };
}

export function getStoreSwatchGradient(storeName: string): string {
  let hash = 0;
  for (let i = 0; i < storeName.length; i++) {
    hash = storeName.charCodeAt(i) + ((hash << 5) - hash);
  }
  const palettes = [
    'linear-gradient(135deg, #F3ECE5 0%, #E7DBD2 100%)',
    'linear-gradient(135deg, #F5EFEA 0%, #EADFD7 100%)',
    'linear-gradient(135deg, #F1E9E4 0%, #E4D6CE 100%)',
    'linear-gradient(135deg, #F4EDE6 0%, #E8DDD3 100%)',
    'linear-gradient(135deg, #F2EAE7 0%, #E5D7D3 100%)',
  ];
  return palettes[Math.abs(hash) % palettes.length];
}
