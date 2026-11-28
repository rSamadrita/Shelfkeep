import React, { useState } from 'react';
import { FolderPlus, Pencil, Trash2, ArrowRight, Check, X, AlertCircle } from 'lucide-react';
import { ProductCollection, ProductLink } from '../types/vault';

interface CollectionsViewProps {
  collections: ProductCollection[];
  products: ProductLink[];
  onCreateCollection: (name: string) => Promise<void>;
  onRenameCollection: (id: string, name: string) => Promise<void>;
  onDeleteCollection: (id: string, affectedProducts: ProductLink[]) => Promise<void>;
  onOpenCollectionInVault: (collectionId: string) => void;
}

export const CollectionsView: React.FC<CollectionsViewProps> = ({
  collections,
  products,
  onCreateCollection,
  onRenameCollection,
  onDeleteCollection,
  onOpenCollectionInVault,
}) => {
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || creating) return;
    setError(null);
    setCreating(true);
    try {
      await onCreateCollection(newName.trim());
      setNewName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create collection.');
    } finally {
      setCreating(false);
    }
  };

  const handleSaveRename = async (id: string) => {
    if (!editingName.trim()) return;
    setError(null);
    try {
      await onRenameCollection(id, editingName.trim());
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to rename collection.');
    }
  };

  const handleConfirmDelete = async (id: string) => {
    setError(null);
    const affected = products.filter((p) => p.collectionId === id);
    try {
      await onDeleteCollection(id, affected);
      setConfirmDeleteId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete collection.');
    }
  };

  const uncategorizedCount = products.filter(
    (p) => !p.collectionId || p.collectionId === 'uncategorized'
  ).length;

  return (
    <section className="mx-auto max-w-[1320px] px-6 py-10">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-6 border-b border-[#5B1827] pb-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold text-[#E6CFD4]">
            Curated Folders
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-[#FAF5F0] text-balance">
            Collections
          </h1>
          <p className="mt-2 text-sm text-[#DFC8CC]">
            Group saved products by wardrobe, home upgrades, gift ideas, or seasonal wishlists.
          </p>
        </div>

        <form onSubmit={handleCreate} className="flex items-center gap-2">
          <input
            type="text"
            maxLength={60}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New collection name..."
            className="w-56 rounded-lg border border-[#6E2234] bg-[#4E1321] px-3.5 py-2 text-sm text-[#FAF5F0] placeholder:text-[#D5B7BD] focus:border-[#FAF5F0] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!newName.trim() || creating}
            className="inline-flex items-center gap-2 rounded-lg bg-[#FAF5F0] px-4 py-2 text-xs font-semibold text-[#3A0C16] transition-colors hover:bg-white disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Create</span>
          </button>
        </form>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-2.5 rounded-lg border border-[#FAF5F0]/25 bg-[#2B070F] px-4 py-3 text-xs text-[#FAD2DA]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F5B7C2]" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {collections.map((col) => {
          const count = products.filter((p) => p.collectionId === col.id).length;
          const isEditing = editingId === col.id;
          const isDeleting = confirmDeleteId === col.id;

          return (
            <div
              key={col.id}
              className="flex flex-col justify-between rounded-xl border border-[#E6DAD2] bg-[#FAF6F1] p-6 shadow-md"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-[#63424A]">
                  <span className="font-mono tabular-nums">{count} Saved</span>
                </div>

                {isEditing ? (
                  <div className="mt-3 flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={60}
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      className="min-w-0 flex-1 rounded-lg border border-[#DECFC4] bg-white px-3 py-1.5 text-sm text-[#26070E] focus:border-[#5A1424] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveRename(col.id)}
                      aria-label="Save name"
                      className="rounded-md p-1.5 text-emerald-700 hover:bg-[#EFE6DD] cursor-pointer"
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      aria-label="Cancel rename"
                      className="rounded-md p-1.5 text-[#63424A] hover:bg-[#EFE6DD] cursor-pointer"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <h2 className="mt-2 text-lg font-semibold tracking-tight text-[#26070E]">
                    {col.name}
                  </h2>
                )}
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-[#E6DAD2] pt-4">
                <button
                  type="button"
                  onClick={() => onOpenCollectionInVault(col.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5A1424] hover:text-[#3A0C16] cursor-pointer"
                >
                  <span>View Items</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>

                {isDeleting ? (
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => handleConfirmDelete(col.id)}
                      className="font-semibold text-red-700 hover:text-red-800 cursor-pointer"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="text-[#63424A] hover:text-[#26070E] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(col.id);
                        setEditingName(col.name);
                      }}
                      aria-label={`Rename ${col.name}`}
                      className="rounded-md p-1.5 text-[#63424A] hover:bg-[#EFE6DD] hover:text-[#26070E] cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(col.id)}
                      aria-label={`Delete ${col.name}`}
                      className="rounded-md p-1.5 text-[#63424A] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        <div className="flex flex-col justify-between rounded-xl border border-[#DECFC4] bg-[#F2E9E1] p-6 shadow-md">
          <div>
            <span className="font-mono text-xs tabular-nums text-[#63424A]">
              {uncategorizedCount} Saved
            </span>
            <h2 className="mt-2 text-lg font-semibold tracking-tight text-[#26070E]">
              Uncategorized
            </h2>
          </div>

          <div className="mt-6 border-t border-[#DECFC4] pt-4">
            <button
              type="button"
              onClick={() => onOpenCollectionInVault('uncategorized')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5A1424] hover:text-[#3A0C16] cursor-pointer"
            >
              <span>View Items</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
