import React, { useState } from 'react';
import { User, signOut } from 'firebase/auth';
import { Download, Upload, LogOut, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { auth, importVaultBackup } from '../lib/firebase';
import { ProductCollection, ProductLink } from '../types/vault';

interface BackupAccountViewProps {
  user: User;
  products: ProductLink[];
  collections: ProductCollection[];
}

export const BackupAccountView: React.FC<BackupAccountViewProps> = ({
  user,
  products,
  collections,
}) => {
  const [importing, setImporting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'ShelfKeep',
      collections: collections.map((c) => ({
        id: c.id,
        name: c.name,
      })),
      products: products.map((p) => ({
        url: p.url,
        title: p.title,
        store: p.store,
        price: p.price,
        currency: p.currency,
        collectionId: p.collectionId,
        priority: p.priority,
        status: p.status,
        notes: p.notes,
        imageUrl: p.imageUrl,
      })),
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `shelfkeep-backup-${dateStamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    setFeedback({
      type: 'ok',
      text: `Exported ${products.length} saved product links and ${collections.length} collections.`,
    });
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || importing) return;

    setFeedback(null);
    setImporting(true);
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw);
      const colList = Array.isArray(parsed.collections) ? parsed.collections : [];
      const prodList = Array.isArray(parsed.products) ? parsed.products : [];

      if (prodList.length === 0 && colList.length === 0) {
        throw new Error('The selected JSON file contains no products or collections.');
      }

      const result = await importVaultBackup(user.uid, colList, prodList);
      setFeedback({
        type: 'ok',
        text: `Imported ${result.importedProducts} products and ${result.importedCollections} collections into your vault.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Invalid backup JSON file.',
      });
    } finally {
      setImporting(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  return (
    <section className="mx-auto max-w-[1320px] px-6 py-10">
      <div className="mb-10 border-b border-[#5B1827] pb-6">
        <p className="text-xs font-semibold text-[#E6CFD4]">
          Portability & Security
        </p>
        <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-[#FAF5F0] text-balance">
          Backup & Account
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#DFC8CC]">
          Your saved links sync automatically to your private cloud vault. Download a JSON archive anytime for offline safekeeping.
        </p>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'err' ? 'alert' : 'status'}
          className={`mb-8 flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${
            feedback.type === 'err'
              ? 'border-[#F5B7C2]/40 bg-[#2B070F] text-[#FAD2DA]'
              : 'border-emerald-300/40 bg-[#FAF6F1] text-emerald-900'
          }`}
        >
          {feedback.type === 'err' ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F5B7C2]" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E6DAD2] bg-[#FAF6F1] p-6 shadow-md lg:col-span-7">
          <h2 className="text-lg font-semibold tracking-tight text-[#26070E]">
            Portable JSON Backup
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#63424A]">
            Export every saved product URL, store name, price, collection, and personal note into a clean JSON file, or restore an archive back into your vault.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-2 rounded-lg bg-[#5A1424] px-5 py-2.5 text-xs font-semibold text-[#FAF5F0] transition-colors hover:bg-[#3A0C16] cursor-pointer"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Export Vault (.json)</span>
            </button>

            <label className="inline-flex items-center gap-2 rounded-lg border border-[#DECFC4] bg-white px-5 py-2.5 text-xs font-semibold text-[#26070E] transition-colors hover:border-[#5A1424] cursor-pointer">
              {importing ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#5A1424]" aria-hidden="true" />
              ) : (
                <Upload className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{importing ? 'Importing...' : 'Import Backup (.json)'}</span>
              <input
                type="file"
                accept="application/json,.json"
                disabled={importing}
                onChange={handleImportJson}
                className="sr-only"
              />
            </label>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-6 border-t border-[#E6DAD2] pt-6">
            <div>
              <span className="text-xs text-[#63424A]">Total Saved Links</span>
              <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-[#5A1424]">
                {products.length}
              </p>
            </div>
            <div>
              <span className="text-xs text-[#63424A]">Custom Collections</span>
              <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-[#5A1424]">
                {collections.length}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-[#E6DAD2] bg-[#FAF6F1] p-6 shadow-md lg:col-span-5">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-[#26070E]">
              Signed-In Account
            </h2>
            <p className="mt-2 text-sm text-[#63424A]">
              All product links are stored privately under your verified account.
            </p>

            <div className="mt-6 space-y-2 border-t border-[#E6DAD2] pt-5 text-sm">
              <div className="flex items-center justify-between gap-4">
                <span className="text-[#63424A]">Name</span>
                <span className="truncate font-medium text-[#26070E]">
                  {user.displayName || 'Vault Member'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-[#63424A]">Email</span>
                <span className="truncate font-mono text-xs text-[#26070E]">
                  {user.email}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-8 border-t border-[#E6DAD2] pt-5">
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-2 rounded-lg border border-[#DECFC4] bg-white px-4 py-2 text-xs font-semibold text-[#5A1424] transition-colors hover:border-[#5A1424] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
