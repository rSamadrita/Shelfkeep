/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, User } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import {
  auth,
  createCollection,
  createProduct,
  deleteCollectionWithReassign,
  deleteProduct,
  googleProvider,
  renameCollection,
  subscribeCollections,
  subscribeProducts,
  updateProduct,
  updateProductStatus,
} from './lib/firebase';
import {
  ProductCollection,
  ProductDraft,
  ProductLink,
  VaultView,
} from './types/vault';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TopBar } from './components/TopBar';
import { SignInGate } from './components/SignInGate';
import { VaultGallery } from './components/VaultGallery';
import { CollectionsView } from './components/CollectionsView';
import { BackupAccountView } from './components/BackupAccountView';
import { ProductDrawer } from './components/ProductDrawer';
import { isValidHttpUrl } from './lib/productUtils';

function ShelfKeepApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [products, setProducts] = useState<ProductLink[]>([]);
  const [collections, setCollections] = useState<ProductCollection[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [syncError, setSyncError] = useState<Error | null>(null);

  const [activeView, setActiveView] = useState<VaultView>('vault');
  const [collectionJump, setCollectionJump] = useState<string>('all');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductLink | null>(null);
  const attemptedImageBackfillRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setProducts([]);
        setCollections([]);
        setDataLoading(false);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    setDataLoading(true);
    setSyncError(null);

    let productsLoaded = false;
    let collectionsLoaded = false;

    const checkReady = () => {
      if (productsLoaded && collectionsLoaded) {
        setDataLoading(false);
      }
    };

    const unsubProducts = subscribeProducts(
      user.uid,
      (list) => {
        setProducts(list);
        productsLoaded = true;
        checkReady();
      },
      (err) => {
        setSyncError(err);
        setDataLoading(false);
      }
    );

    const unsubCollections = subscribeCollections(
      user.uid,
      (list) => {
        setCollections(list);
        collectionsLoaded = true;
        checkReady();
      },
      (err) => {
        setSyncError(err);
        setDataLoading(false);
      }
    );

    return () => {
      unsubProducts();
      unsubCollections();
    };
  }, [authReady, user]);

  useEffect(() => {
    if (!user || dataLoading || products.length === 0) return;

    const missing = products.filter(
      (p) =>
        !p.imageUrl &&
        isValidHttpUrl(p.url) &&
        !attemptedImageBackfillRef.current.has(p.id)
    );
    if (missing.length === 0) return;

    let cancelled = false;
    const batch = missing.slice(0, 6);
    batch.forEach((p) => attemptedImageBackfillRef.current.add(p.id));

    const runBackfill = async () => {
      for (const item of batch) {
        if (cancelled) break;
        try {
          const res = await fetch('/api/products/fetch-metadata', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: item.url }),
          });
          if (!res.ok) continue;
          const data = (await res.json()) as { imageUrl?: string };
          if (data.imageUrl && isValidHttpUrl(data.imageUrl) && !cancelled) {
            await updateProduct(user.uid, item.id, {
              url: item.url,
              title: item.title,
              store: item.store,
              price: item.price,
              currency: item.currency,
              collectionId: item.collectionId,
              priority: item.priority,
              status: item.status,
              notes: item.notes,
              imageUrl: data.imageUrl,
            });
          }
        } catch {
          // Ignore silent backfill failure for individual items
        }
      }
    };

    void runBackfill();
    return () => {
      cancelled = true;
    };
  }, [user, dataLoading, products]);

  if (syncError) {
    throw syncError;
  }

  const handleOpenAdd = () => {
    setEditingProduct(null);
    setDrawerOpen(true);
  };

  const handleOpenInspect = (product: ProductLink) => {
    setEditingProduct(product);
    setDrawerOpen(true);
  };

  const handlePrimaryBarAction = () => {
    if (!user) {
      void signInWithPopup(auth, googleProvider);
      return;
    }
    handleOpenAdd();
  };

  const handleSaveProduct = async (draft: ProductDraft, existingId?: string) => {
    if (!user) return;
    if (existingId) {
      await updateProduct(user.uid, existingId, draft);
    } else {
      await createProduct(user.uid, draft);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    if (!user) return;
    await deleteProduct(user.uid, productId);
  };

  const handleTogglePurchased = async (product: ProductLink) => {
    if (!user) return;
    const nextStatus = product.status === 'purchased' ? 'saved' : 'purchased';
    await updateProductStatus(user.uid, product.id, nextStatus);
  };

  const handleQuickCreateCollection = async (name: string): Promise<string> => {
    if (!user) throw new Error('Sign in required.');
    return await createCollection(user.uid, name);
  };

  return (
    <div className="min-h-screen bg-[#3A0C16] text-[#FAF5F0]">
      <TopBar
        isAuthenticated={Boolean(user)}
        activeView={activeView}
        onNavigate={(view) => {
          if (view === 'vault') setCollectionJump('all');
          setActiveView(view);
        }}
        onPrimaryAction={handlePrimaryBarAction}
      />

      <main className="pb-20">
        {!authReady ? (
          <div className="flex min-h-[60vh] items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#FAF5F0]" aria-label="Loading vault" />
          </div>
        ) : !user ? (
          <SignInGate />
        ) : (
          <>
            {(activeView === 'vault' || activeView === 'purchased') && (
              <VaultGallery
                mode={activeView}
                loading={dataLoading}
                products={products}
                collections={collections}
                initialCollectionFilter={collectionJump}
                onAddProduct={handleOpenAdd}
                onInspectProduct={handleOpenInspect}
                onTogglePurchased={(p) => void handleTogglePurchased(p)}
                onDeleteProduct={(p) => handleDeleteProduct(p.id)}
              />
            )}

            {activeView === 'collections' && (
              <CollectionsView
                collections={collections}
                products={products}
                onCreateCollection={async (name) => {
                  await createCollection(user.uid, name);
                }}
                onRenameCollection={async (id, name) => {
                  await renameCollection(user.uid, id, name);
                }}
                onDeleteCollection={async (id, affected) => {
                  await deleteCollectionWithReassign(user.uid, id, affected);
                }}
                onOpenCollectionInVault={(collectionId) => {
                  setCollectionJump(collectionId);
                  setActiveView('vault');
                }}
              />
            )}

            {activeView === 'backup' && (
              <BackupAccountView
                user={user}
                products={products}
                collections={collections}
              />
            )}
          </>
        )}
      </main>

      {user && (
        <ProductDrawer
          isOpen={drawerOpen}
          editingProduct={editingProduct}
          collections={collections}
          onClose={() => setDrawerOpen(false)}
          onSave={handleSaveProduct}
          onDelete={handleDeleteProduct}
          onQuickCreateCollection={handleQuickCreateCollection}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ShelfKeepApp />
    </ErrorBoundary>
  );
}
