import React, { useMemo, useState } from 'react';
import { Search, Plus, Bookmark } from 'lucide-react';
import {
  ProductCollection,
  ProductLink,
  ProductPriority,
  ProductStatus,
  SortOrder,
} from '../types/vault';
import { parseNumericPrice } from '../lib/productUtils';
import { ProductCard } from './ProductCard';

interface VaultGalleryProps {
  mode: 'vault' | 'purchased';
  loading: boolean;
  products: ProductLink[];
  collections: ProductCollection[];
  initialCollectionFilter?: string;
  onAddProduct: () => void;
  onInspectProduct: (product: ProductLink) => void;
  onTogglePurchased: (product: ProductLink) => void;
  onDeleteProduct: (product: ProductLink) => Promise<void> | void;
}

const PRIORITY_RANK: Record<ProductPriority, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

export const VaultGallery: React.FC<VaultGalleryProps> = ({
  mode,
  loading,
  products,
  collections,
  initialCollectionFilter = 'all',
  onAddProduct,
  onInspectProduct,
  onTogglePurchased,
  onDeleteProduct,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [collectionFilter, setCollectionFilter] = useState(initialCollectionFilter);
  const [storeFilter, setStoreFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ProductStatus>(
    mode === 'purchased' ? 'purchased' : 'saved'
  );
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');

  React.useEffect(() => {
    setCollectionFilter(initialCollectionFilter);
  }, [initialCollectionFilter]);

  React.useEffect(() => {
    setStatusFilter(mode === 'purchased' ? 'purchased' : 'saved');
  }, [mode]);

  const collectionMap = useMemo(() => {
    const map = new Map<string, string>();
    map.set('uncategorized', 'Uncategorized');
    collections.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [collections]);

  const uniqueStores = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.store.trim()) set.add(p.store.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = products.filter((p) => {
      if (mode === 'purchased' && p.status !== 'purchased') return false;
      if (mode === 'vault' && statusFilter !== 'all' && p.status !== statusFilter) {
        return false;
      }
      if (collectionFilter !== 'all' && p.collectionId !== collectionFilter) {
        return false;
      }
      if (storeFilter !== 'all' && p.store !== storeFilter) {
        return false;
      }
      if (q) {
        const hay = `${p.title} ${p.store} ${p.notes} ${p.url}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortOrder === 'newest') return b.createdAtMs - a.createdAtMs;
      if (sortOrder === 'oldest') return a.createdAtMs - b.createdAtMs;
      if (sortOrder === 'priority') {
        const diff = PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority];
        return diff !== 0 ? diff : b.createdAtMs - a.createdAtMs;
      }
      const priceA = parseNumericPrice(a.price);
      const priceB = parseNumericPrice(b.price);
      if (priceA === null && priceB === null) return 0;
      if (priceA === null) return 1;
      if (priceB === null) return -1;
      return sortOrder === 'price-asc' ? priceA - priceB : priceB - priceA;
    });

    return sorted;
  }, [
    products,
    mode,
    statusFilter,
    collectionFilter,
    storeFilter,
    searchQuery,
    sortOrder,
  ]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    collectionFilter !== 'all' ||
    storeFilter !== 'all' ||
    (mode === 'vault' && statusFilter !== 'saved');

  return (
    <section className="mx-auto max-w-[1320px] px-6 py-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-6 border-b border-[#5B1827] pb-6">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2 text-xs text-[#DFC8CC]">
            <span className="font-semibold text-[#FAF5F0]">
              {mode === 'purchased' ? 'Acquired Items' : 'Personal Vault'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{filteredProducts.length} Items</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{uniqueStores.length} Stores</span>
          </div>
          <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-[#FAF5F0] text-balance sm:text-5xl">
            {mode === 'purchased' ? 'Purchased Archive' : 'Saved Product Links'}
          </h1>
        </div>

        <button
          type="button"
          onClick={onAddProduct}
          className="inline-flex items-center gap-2 rounded-lg bg-[#FAF5F0] px-4 py-2.5 text-xs font-semibold text-[#3A0C16] transition-colors hover:bg-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add Product</span>
        </button>
      </div>

      {/* Workspace Filter Bar */}
      <div className="mb-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="relative min-w-[240px] flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#D5B7BD]"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search saved products"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, store, or notes..."
              className="w-full rounded-lg border border-[#6E2234] bg-[#4E1321] py-2 pl-10 pr-4 text-sm text-[#FAF5F0] placeholder:text-[#D5B7BD] focus:border-[#FAF5F0] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by store"
              value={storeFilter}
              onChange={(e) => setStoreFilter(e.target.value)}
              className="rounded-lg border border-[#6E2234] bg-[#4E1321] px-3 py-2 text-xs font-medium text-[#FAF5F0] focus:border-[#FAF5F0] focus:outline-none"
            >
              <option value="all">All Stores</option>
              {uniqueStores.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            {mode === 'vault' && (
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | ProductStatus)}
                className="rounded-lg border border-[#6E2234] bg-[#4E1321] px-3 py-2 text-xs font-medium text-[#FAF5F0] focus:border-[#FAF5F0] focus:outline-none"
              >
                <option value="saved">Saved Only</option>
                <option value="all">All Statuses</option>
                <option value="purchased">Purchased</option>
                <option value="archived">Archived</option>
              </select>
            )}

            <select
              aria-label="Sort products"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as SortOrder)}
              className="rounded-lg border border-[#6E2234] bg-[#4E1321] px-3 py-2 text-xs font-medium text-[#FAF5F0] focus:border-[#FAF5F0] focus:outline-none"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="priority">Highest Priority</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        {/* Collection Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setCollectionFilter('all')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              collectionFilter === 'all'
                ? 'bg-[#FAF5F0] text-[#3A0C16]'
                : 'border border-[#6E2234] bg-[#4E1321] text-[#E4CFD3] hover:text-[#FAF5F0]'
            }`}
          >
            All Collections
          </button>

          {collections.map((col) => (
            <button
              key={col.id}
              type="button"
              onClick={() => setCollectionFilter(col.id)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                collectionFilter === col.id
                  ? 'bg-[#FAF5F0] text-[#3A0C16]'
                  : 'border border-[#6E2234] bg-[#4E1321] text-[#E4CFD3] hover:text-[#FAF5F0]'
              }`}
            >
              {col.name}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setCollectionFilter('uncategorized')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              collectionFilter === 'uncategorized'
                ? 'bg-[#FAF5F0] text-[#3A0C16]'
                : 'border border-[#6E2234] bg-[#4E1321] text-[#E4CFD3] hover:text-[#FAF5F0]'
            }`}
          >
            Uncategorized
          </button>
        </div>
      </div>

      {/* Loading Skeletons */}
      {loading ? (
        <div className="grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="overflow-hidden rounded-xl border border-[#E6DAD2] bg-[#FAF6F1]"
            >
              <div className="aspect-[4/3] w-full animate-pulse bg-[#EADFD7]" />
              <div className="space-y-3 p-5">
                <div className="h-3 w-24 animate-pulse rounded bg-[#E5D7CE]" />
                <div className="h-5 w-3/4 animate-pulse rounded bg-[#E5D7CE]" />
                <div className="h-4 w-20 animate-pulse rounded bg-[#E5D7CE]" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredProducts.length === 0 ? (
        hasActiveFilters || mode === 'purchased' ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-[#E6DAD2] bg-[#FAF6F1] px-6 py-20 text-center shadow-lg">
            <Bookmark className="h-8 w-8 text-[#5A1424]" aria-hidden="true" />
            <h2 className="mt-4 text-xl font-semibold tracking-tight text-[#26070E]">
              {hasActiveFilters
                ? 'No matching products found'
                : 'No purchased items yet'}
            </h2>
            <p className="mt-2 max-w-md text-sm text-[#63424A]">
              {hasActiveFilters
                ? 'Try clearing your search or switching collection and store filters.'
                : 'Mark items as purchased from your vault to keep a record of everything you bought.'}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setCollectionFilter('all');
                  setStoreFilter('all');
                  setStatusFilter(mode === 'purchased' ? 'purchased' : 'saved');
                }}
                className="mt-6 rounded-lg border border-[#DECFC4] bg-white px-4 py-2 text-xs font-semibold text-[#5A1424] hover:border-[#5A1424] cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 items-stretch overflow-hidden rounded-xl border border-[#E6DAD2] bg-[#FAF6F1] shadow-xl lg:grid-cols-12">
            <div className="aspect-[4/3] w-full overflow-hidden bg-[#EFE6DD] lg:col-span-6 lg:aspect-auto">
              <img
                src="/src/assets/images/hero_curated_shelf_1795849443074.jpg"
                alt="Curated handbag, fragrance, and watch on stone and burgundy velvet"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="flex flex-col justify-center p-8 sm:p-12 lg:col-span-6">
              <p className="text-xs font-semibold text-[#6E454E]">
                Ready for Your First Link
              </p>
              <h2 className="mt-2 font-display text-3xl font-semibold text-[#26070E]">
                Your vault is empty
              </h2>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-[#63424A]">
                Paste any product link from Amazon, Flipkart, Myntra, Etsy, or independent shops. ShelfKeep automatically captures the product photo when available and stores your size, price, and collection notes.
              </p>
              <div className="mt-7">
                <button
                  type="button"
                  onClick={onAddProduct}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#5A1424] px-5 py-2.5 text-sm font-semibold text-[#FAF5F0] transition-colors hover:bg-[#3A0C16] cursor-pointer"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Save First Product</span>
                </button>
              </div>
            </div>
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3">
          {filteredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              collectionName={
                collectionMap.get(product.collectionId) || 'Uncategorized'
              }
              onInspect={onInspectProduct}
              onTogglePurchased={onTogglePurchased}
              onDelete={onDeleteProduct}
            />
          ))}
        </div>
      )}
    </section>
  );
};
