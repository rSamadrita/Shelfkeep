import React, { useEffect, useState } from 'react';
import {
  ExternalLink,
  Copy,
  Check,
  CheckCircle2,
  Circle,
  SlidersHorizontal,
  Trash2,
  Loader2,
} from 'lucide-react';
import { ProductLink } from '../types/vault';
import {
  formatDisplayPrice,
  getHostnameLabel,
  getStoreSwatchGradient,
} from '../lib/productUtils';

interface ProductCardProps {
  product: ProductLink;
  collectionName: string;
  onInspect: (product: ProductLink) => void;
  onTogglePurchased: (product: ProductLink) => void;
  onDelete: (product: ProductLink) => Promise<void> | void;
}

const PRIORITY_LABELS: Record<ProductLink['priority'], string> = {
  high: 'High Priority',
  medium: 'Considering',
  low: 'Someday',
};

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  collectionName,
  onInspect,
  onTogglePurchased,
  onDelete,
}) => {
  const [imgMode, setImgMode] = useState<'direct' | 'proxy' | 'failed'>('direct');
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setImgMode('direct');
  }, [product.imageUrl]);

  const activeImgSrc =
    !product.imageUrl || imgMode === 'failed'
      ? ''
      : imgMode === 'direct'
        ? product.imageUrl
        : `/api/products/image-proxy?url=${encodeURIComponent(product.imageUrl)}`;

  const showImage = Boolean(activeImgSrc);
  const monogram = (product.store.trim()[0] || product.title.trim()[0] || 'S').toUpperCase();
  const isPurchased = product.status === 'purchased';
  const hasPrice = Boolean(product.price.trim());

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(product.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleConfirmDelete = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (deleting) return;
    setDeleting(true);
    try {
      await onDelete(product);
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-[#E6DAD2] bg-[#FAF6F1] shadow-[0_10px_28px_-8px_rgba(20,3,8,0.45)] transition-all duration-150 ease-out hover:-translate-y-0.5 hover:shadow-[0_16px_34px_-8px_rgba(20,3,8,0.55)]">
      <button
        type="button"
        onClick={() => onInspect(product)}
        className="relative aspect-[4/3] w-full overflow-hidden bg-[#EFE6DD] text-left cursor-pointer"
        aria-label={`Inspect ${product.title}`}
      >
        {showImage ? (
          <img
            src={activeImgSrc}
            alt={product.title}
            referrerPolicy="no-referrer"
            onError={() => {
              setImgMode((prev) => (prev === 'direct' ? 'proxy' : 'failed'));
            }}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div
            className="relative flex h-full w-full flex-col items-center justify-center px-6 text-center"
            style={{ background: getStoreSwatchGradient(product.store) }}
          >
            <span className="font-display text-6xl font-semibold tracking-tight text-[#4A101E]">
              {monogram}
            </span>
            <span className="mt-2 max-w-[200px] truncate text-xs text-[#6E454E]">
              {getHostnameLabel(product.url)}
            </span>
          </div>
        )}
      </button>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2 text-xs text-[#6E454E]">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="truncate font-semibold text-[#5A1424]">{product.store}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{collectionName}</span>
            <span aria-hidden="true">·</span>
            <span
              className={
                product.priority === 'high'
                  ? 'shrink-0 font-semibold text-[#5A1424]'
                  : 'shrink-0'
              }
            >
              {PRIORITY_LABELS[product.priority]}
            </span>
          </div>
          {isPurchased && (
            <span className="shrink-0 font-semibold text-emerald-800">Purchased</span>
          )}
        </div>

        <div className="mt-2.5 flex items-baseline justify-between gap-3">
          <button
            type="button"
            onClick={() => onInspect(product)}
            className="min-w-0 flex-1 text-left cursor-pointer"
          >
            <h2 className="line-clamp-2 text-[17px] font-semibold leading-snug tracking-tight text-[#26070E] transition-colors group-hover:text-[#5A1424]">
              {product.title}
            </h2>
          </button>

          {hasPrice && (
            <span className="shrink-0 text-[15px] font-semibold tabular-nums text-[#3A0C16]">
              {formatDisplayPrice(product.price, product.currency)}
            </span>
          )}
        </div>

        <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-[#63424A]">
          {product.notes ? product.notes : getHostnameLabel(product.url)}
        </p>

        <div className="mt-auto pt-4">
          <div className="flex items-center justify-between gap-2 border-t border-[#E6DAD2] pt-3.5 text-xs">
            {confirmDelete ? (
              <div className="flex w-full items-center justify-between gap-2">
                <span className="font-medium text-[#26070E]">Remove from vault?</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    disabled={deleting}
                    className="rounded-md border border-[#DECFC4] bg-white px-2.5 py-1 text-xs font-medium text-[#63424A] hover:text-[#26070E] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmDelete}
                    disabled={deleting}
                    className="inline-flex items-center gap-1 rounded-md bg-red-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50 cursor-pointer"
                  >
                    {deleting && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
                    <span>{deleting ? 'Deleting...' : 'Delete'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-3.5">
                  <a
                    href={product.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#5A1424] transition-colors hover:text-[#3A0C16] whitespace-nowrap"
                  >
                    <span>Open Link</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>

                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1 text-[#63424A] transition-colors hover:text-[#26070E] whitespace-nowrap cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                        <span className="font-medium text-emerald-800">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onTogglePurchased(product)}
                    title={isPurchased ? 'Move back to Saved' : 'Mark as Purchased'}
                    aria-label={isPurchased ? `Mark ${product.title} as saved` : `Mark ${product.title} as purchased`}
                    className="rounded-md p-1.5 text-[#63424A] transition-colors hover:bg-[#EFE6DD] hover:text-[#5A1424] cursor-pointer"
                  >
                    {isPurchased ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                    ) : (
                      <Circle className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onInspect(product)}
                    aria-label={`Edit ${product.title}`}
                    title="Edit product"
                    className="rounded-md p-1.5 text-[#63424A] transition-colors hover:bg-[#EFE6DD] hover:text-[#26070E] cursor-pointer"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setConfirmDelete(true);
                    }}
                    aria-label={`Delete ${product.title}`}
                    title="Delete product"
                    className="rounded-md p-1.5 text-[#63424A] transition-colors hover:bg-red-50 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </article>
  );
};
