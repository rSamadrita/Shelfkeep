import React, { useEffect, useState } from 'react';
import {
  X,
  ExternalLink,
  Copy,
  Check,
  Trash2,
  Loader2,
  Plus,
  AlertCircle,
  Sparkles,
  Image as ImageIcon,
} from 'lucide-react';
import {
  ProductCollection,
  ProductDraft,
  ProductLink,
  ProductPriority,
  ProductStatus,
} from '../types/vault';
import { detectStoreFromUrl, isValidHttpUrl } from '../lib/productUtils';

interface ProductDrawerProps {
  isOpen: boolean;
  editingProduct: ProductLink | null;
  collections: ProductCollection[];
  onClose: () => void;
  onSave: (draft: ProductDraft, existingId?: string) => Promise<void>;
  onDelete: (productId: string) => Promise<void>;
  onQuickCreateCollection: (name: string) => Promise<string>;
}

const CURRENCIES = ['USD', 'INR', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY'];

const EMPTY_DRAFT: ProductDraft = {
  url: '',
  title: '',
  store: '',
  price: '',
  currency: 'USD',
  collectionId: 'uncategorized',
  priority: 'medium',
  status: 'saved',
  notes: '',
  imageUrl: '',
};

interface FetchedMetadata {
  imageUrl?: string;
  title?: string;
  store?: string;
  price?: string;
  currency?: string;
  blocked?: boolean;
}

export const ProductDrawer: React.FC<ProductDrawerProps> = ({
  isOpen,
  editingProduct,
  collections,
  onClose,
  onSave,
  onDelete,
  onQuickCreateCollection,
}) => {
  const [draft, setDraft] = useState<ProductDraft>(EMPTY_DRAFT);
  const [newColMode, setNewColMode] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [creatingCol, setCreatingCol] = useState(false);

  const [fetchingMeta, setFetchingMeta] = useState(false);
  const [metaNotice, setMetaNotice] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<'direct' | 'proxy' | 'failed'>('direct');
  const [lastFetchedUrl, setLastFetchedUrl] = useState('');

  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setConfirmDelete(false);
    setNewColMode(false);
    setNewColName('');
    setMetaNotice(null);
    setPreviewMode('direct');
    setFetchingMeta(false);

    if (editingProduct) {
      setDraft({
        url: editingProduct.url,
        title: editingProduct.title,
        store: editingProduct.store,
        price: editingProduct.price,
        currency: editingProduct.currency || 'USD',
        collectionId: editingProduct.collectionId || 'uncategorized',
        priority: editingProduct.priority || 'medium',
        status: editingProduct.status || 'saved',
        notes: editingProduct.notes || '',
        imageUrl: editingProduct.imageUrl || '',
      });
      setLastFetchedUrl(editingProduct.url);
    } else {
      setDraft(EMPTY_DRAFT);
      setLastFetchedUrl('');
    }
  }, [isOpen, editingProduct]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const fetchLinkMetadata = async (targetUrl: string, forceOverwriteImage = false) => {
    const trimmed = targetUrl.trim();
    if (!isValidHttpUrl(trimmed)) return;

    setFetchingMeta(true);
    setMetaNotice(null);
    setLastFetchedUrl(trimmed);

    try {
      const res = await fetch('/api/products/fetch-metadata', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmed }),
      });

      if (!res.ok) {
        setMetaNotice('Could not read link preview. You can paste an image URL below.');
        return;
      }

      const data = (await res.json()) as FetchedMetadata;
      setPreviewMode('direct');

      setDraft((prev) => {
        const nextImage =
          forceOverwriteImage || !prev.imageUrl.trim()
            ? data.imageUrl || prev.imageUrl
            : prev.imageUrl;
        const nextTitle = !prev.title.trim() && data.title ? data.title : prev.title;
        const nextStore =
          !prev.store.trim() && data.store
            ? data.store
            : prev.store || detectStoreFromUrl(trimmed);
        const nextPrice = !prev.price.trim() && data.price ? data.price : prev.price;
        const nextCurrency =
          !prev.price.trim() && data.currency && CURRENCIES.includes(data.currency)
            ? data.currency
            : prev.currency;

        return {
          ...prev,
          imageUrl: nextImage,
          title: nextTitle,
          store: nextStore,
          price: nextPrice,
          currency: nextCurrency,
        };
      });

      if (data.imageUrl) {
        setMetaNotice('Product photo fetched from link.');
      } else if (data.blocked) {
        setMetaNotice('This storefront blocks automatic previews — paste an image URL below if you want a photo.');
      } else {
        setMetaNotice('No preview image found on that page — paste an image URL manually if needed.');
      }
    } catch {
      setMetaNotice('Could not connect to preview service — you can still enter details manually.');
    } finally {
      setFetchingMeta(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const trimmed = draft.url.trim();
    if (!isValidHttpUrl(trimmed)) return;
    if (trimmed === lastFetchedUrl) return;

    const timer = setTimeout(() => {
      void fetchLinkMetadata(trimmed, false);
    }, 550);

    return () => clearTimeout(timer);
  }, [draft.url, isOpen, lastFetchedUrl]);

  if (!isOpen) return null;

  const handleUrlChange = (val: string) => {
    const detected = detectStoreFromUrl(val);
    setDraft((prev) => ({
      ...prev,
      url: val,
      store: prev.store.trim() ? prev.store : detected,
    }));
  };

  const handleCreateInlineCollection = async () => {
    if (!newColName.trim() || creatingCol) return;
    setCreatingCol(true);
    setError(null);
    try {
      const id = await onQuickCreateCollection(newColName.trim());
      setDraft((prev) => ({ ...prev, collectionId: id }));
      setNewColMode(false);
      setNewColName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create collection.');
    } finally {
      setCreatingCol(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError(null);
    setSaving(true);
    try {
      await onSave(draft, editingProduct?.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editingProduct || deleting) return;
    setDeleting(true);
    setError(null);
    try {
      await onDelete(editingProduct.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete product.');
      setDeleting(false);
    }
  };

  const handleCopyUrl = async () => {
    if (!draft.url.trim()) return;
    try {
      await navigator.clipboard.writeText(draft.url.trim());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore
    }
  };

  const activePreviewSrc =
    !isValidHttpUrl(draft.imageUrl) || previewMode === 'failed'
      ? ''
      : previewMode === 'direct'
        ? draft.imageUrl
        : `/api/products/image-proxy?url=${encodeURIComponent(draft.imageUrl)}`;
  const hasValidPreviewImage = Boolean(activePreviewSrc);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#1D0409]/65 backdrop-blur-xs">
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-heading"
        className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-[#E6DAD2] bg-[#FAF6F1] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#5B1827] bg-[#2E0911] px-6 py-5">
          <div className="min-w-0 pr-4">
            <p className="text-xs font-medium text-[#DFC8CC]">
              {editingProduct ? 'Edit Saved Link' : 'Save New Product'}
            </p>
            <h2
              id="drawer-heading"
              className="mt-0.5 truncate text-xl font-semibold tracking-tight text-[#FAF5F0]"
            >
              {editingProduct ? editingProduct.title : 'Add to Vault'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-lg p-2 text-[#DFC8CC] transition-colors hover:bg-[#4A101E] hover:text-white shrink-0 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-5 overflow-y-auto px-6 py-6">
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label htmlFor="prod-url" className="text-xs font-semibold text-[#26070E]">
                Product Link *
              </label>
              {isValidHttpUrl(draft.url) && (
                <div className="flex items-center gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => void fetchLinkMetadata(draft.url, true)}
                    disabled={fetchingMeta}
                    className="inline-flex items-center gap-1 font-medium text-[#5A1424] hover:text-[#3A0C16] disabled:opacity-50 cursor-pointer"
                  >
                    {fetchingMeta ? (
                      <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                    ) : (
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                    )}
                    <span>{fetchingMeta ? 'Fetching...' : 'Fetch Photo'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="inline-flex items-center gap-1 text-[#63424A] hover:text-[#26070E] cursor-pointer"
                  >
                    {copied ? (
                      <Check className="h-3 w-3 text-emerald-700" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3 w-3" aria-hidden="true" />
                    )}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                  <a
                    href={draft.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#5A1424] hover:text-[#3A0C16]"
                  >
                    <span>Visit</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              )}
            </div>
            <input
              id="prod-url"
              type="url"
              required
              value={draft.url}
              onChange={(e) => handleUrlChange(e.target.value)}
              placeholder="https://www.amazon.com/dp/..."
              className="w-full rounded-lg border border-[#DECFC4] bg-white px-3.5 py-2.5 font-mono text-xs text-[#26070E] placeholder:text-[#8E747A] focus:border-[#5A1424] focus:outline-none"
            />
            {(fetchingMeta || metaNotice) && (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#63424A]">
                {fetchingMeta && <Loader2 className="h-3 w-3 animate-spin text-[#5A1424]" aria-hidden="true" />}
                <span>{fetchingMeta ? 'Looking up product photo and details...' : metaNotice}</span>
              </p>
            )}
          </div>

          {/* Live Product Image Preview */}
          {(hasValidPreviewImage || fetchingMeta) && (
            <div className="overflow-hidden rounded-xl border border-[#DECFC4] bg-white">
              <div className="flex items-center justify-between border-b border-[#EFE6DD] px-3.5 py-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#26070E]">
                  <ImageIcon className="h-3.5 w-3.5 text-[#5A1424]" aria-hidden="true" />
                  <span>Product Photo Preview</span>
                </span>
                {draft.imageUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setDraft((prev) => ({ ...prev, imageUrl: '' }));
                      setPreviewMode('direct');
                    }}
                    className="text-xs font-medium text-[#63424A] hover:text-[#26070E] cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
              {fetchingMeta && !hasValidPreviewImage ? (
                <div className="flex aspect-[4/3] w-full items-center justify-center bg-[#F4EDE6]">
                  <Loader2 className="h-6 w-6 animate-spin text-[#5A1424]" aria-hidden="true" />
                </div>
              ) : (
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#EFE6DD]">
                  <img
                    src={activePreviewSrc}
                    alt={draft.title || 'Product preview'}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setPreviewMode((prev) => (prev === 'direct' ? 'proxy' : 'failed'))
                    }
                    className="h-full w-full object-cover"
                  />
                </div>
              )}
            </div>
          )}

          <div>
            <label htmlFor="prod-title" className="mb-1.5 block text-xs font-semibold text-[#26070E]">
              Product Title *
            </label>
            <input
              id="prod-title"
              type="text"
              required
              maxLength={160}
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              placeholder="e.g., Merino Wool Overshirt — Charcoal"
              className="w-full rounded-lg border border-[#DECFC4] bg-white px-3.5 py-2.5 text-sm text-[#26070E] placeholder:text-[#8E747A] focus:border-[#5A1424] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prod-store" className="mb-1.5 block text-xs font-semibold text-[#26070E]">
                Shopping App / Store *
              </label>
              <input
                id="prod-store"
                type="text"
                required
                maxLength={80}
                value={draft.store}
                onChange={(e) => setDraft({ ...draft, store: e.target.value })}
                placeholder="Amazon, Myntra, Etsy..."
                className="w-full rounded-lg border border-[#DECFC4] bg-white px-3.5 py-2.5 text-sm text-[#26070E] placeholder:text-[#8E747A] focus:border-[#5A1424] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="prod-price" className="mb-1.5 block text-xs font-semibold text-[#26070E]">
                Price (Optional)
              </label>
              <div className="flex gap-2">
                <select
                  aria-label="Currency"
                  value={draft.currency}
                  onChange={(e) => setDraft({ ...draft, currency: e.target.value })}
                  className="rounded-lg border border-[#DECFC4] bg-white px-2.5 py-2.5 font-mono text-xs text-[#26070E] focus:border-[#5A1424] focus:outline-none"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  id="prod-price"
                  type="text"
                  maxLength={32}
                  value={draft.price}
                  onChange={(e) => setDraft({ ...draft, price: e.target.value })}
                  placeholder="129.00"
                  className="min-w-0 flex-1 rounded-lg border border-[#DECFC4] bg-white px-3 py-2.5 font-mono text-sm tabular-nums text-[#26070E] placeholder:text-[#8E747A] focus:border-[#5A1424] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="prod-collection" className="text-xs font-semibold text-[#26070E]">
                Collection
              </label>
              <button
                type="button"
                onClick={() => setNewColMode((m) => !m)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#5A1424] hover:text-[#3A0C16] cursor-pointer"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                <span>{newColMode ? 'Cancel' : 'New Collection'}</span>
              </button>
            </div>

            {newColMode ? (
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={60}
                  value={newColName}
                  onChange={(e) => setNewColName(e.target.value)}
                  placeholder="e.g., Winter Wardrobe"
                  className="min-w-0 flex-1 rounded-lg border border-[#DECFC4] bg-white px-3 py-2 text-sm text-[#26070E] focus:border-[#5A1424] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleCreateInlineCollection}
                  disabled={!newColName.trim() || creatingCol}
                  className="rounded-lg bg-[#5A1424] px-3.5 py-2 text-xs font-semibold text-[#FAF5F0] hover:bg-[#3A0C16] disabled:opacity-50 cursor-pointer"
                >
                  {creatingCol ? 'Adding...' : 'Create'}
                </button>
              </div>
            ) : (
              <select
                id="prod-collection"
                value={draft.collectionId}
                onChange={(e) => setDraft({ ...draft, collectionId: e.target.value })}
                className="w-full rounded-lg border border-[#DECFC4] bg-white px-3.5 py-2.5 text-sm text-[#26070E] focus:border-[#5A1424] focus:outline-none"
              >
                <option value="uncategorized">Uncategorized</option>
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prod-priority" className="mb-1.5 block text-xs font-semibold text-[#26070E]">
                Priority
              </label>
              <select
                id="prod-priority"
                value={draft.priority}
                onChange={(e) =>
                  setDraft({ ...draft, priority: e.target.value as ProductPriority })
                }
                className="w-full rounded-lg border border-[#DECFC4] bg-white px-3.5 py-2.5 text-sm text-[#26070E] focus:border-[#5A1424] focus:outline-none"
              >
                <option value="high">High Priority</option>
                <option value="medium">Considering</option>
                <option value="low">Someday</option>
              </select>
            </div>

            <div>
              <label htmlFor="prod-status" className="mb-1.5 block text-xs font-semibold text-[#26070E]">
                Status
              </label>
              <select
                id="prod-status"
                value={draft.status}
                onChange={(e) =>
                  setDraft({ ...draft, status: e.target.value as ProductStatus })
                }
                className="w-full rounded-lg border border-[#DECFC4] bg-white px-3.5 py-2.5 text-sm text-[#26070E] focus:border-[#5A1424] focus:outline-none"
              >
                <option value="saved">Saved</option>
                <option value="purchased">Purchased</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="prod-image" className="mb-1.5 block text-xs font-semibold text-[#26070E]">
              Image URL (Auto-filled from link or paste manually)
            </label>
            <input
              id="prod-image"
              type="url"
              maxLength={2048}
              value={draft.imageUrl}
              onChange={(e) => {
                setPreviewMode('direct');
                setDraft({ ...draft, imageUrl: e.target.value });
              }}
              placeholder="https://..."
              className="w-full rounded-lg border border-[#DECFC4] bg-white px-3.5 py-2.5 font-mono text-xs text-[#26070E] placeholder:text-[#8E747A] focus:border-[#5A1424] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="prod-notes" className="mb-1.5 block text-xs font-semibold text-[#26070E]">
              Notes (Size, color, coupon, gift recipient)
            </label>
            <textarea
              id="prod-notes"
              rows={3}
              maxLength={1000}
              value={draft.notes}
              onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              placeholder="Size M, wait for weekend sale, birthday gift idea..."
              className="w-full rounded-lg border border-[#DECFC4] bg-white px-3.5 py-2.5 text-sm leading-relaxed text-[#26070E] placeholder:text-[#8E747A] focus:border-[#5A1424] focus:outline-none"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-4 border-t border-[#E6DAD2] pt-5">
            {editingProduct ? (
              confirmDelete ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={deleting}
                    className="rounded-lg bg-red-700 px-3 py-2 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50 cursor-pointer"
                  >
                    {deleting ? 'Removing...' : 'Confirm Delete'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="text-xs text-[#63424A] hover:text-[#26070E] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#63424A] transition-colors hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Delete</span>
                </button>
              )
            ) : (
              <span />
            )}

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-[#DECFC4] bg-white px-4 py-2 text-xs font-medium text-[#63424A] hover:border-[#5A1424] hover:text-[#26070E] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-[#5A1424] px-5 py-2 text-xs font-semibold text-[#FAF5F0] transition-colors hover:bg-[#3A0C16] disabled:opacity-50 cursor-pointer"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                <span>{editingProduct ? 'Save Changes' : 'Save Product'}</span>
              </button>
            </div>
          </div>
        </form>
      </aside>
    </div>
  );
};
