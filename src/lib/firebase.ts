import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getFirestore,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  ProductCollection,
  ProductDraft,
  ProductLink,
  ProductStatus,
} from '../types/vault';
import { createSafeId, sanitizeProductDraft } from './productUtils';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: Array<{
      providerId?: string | null;
      email?: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

export function subscribeProducts(
  uid: string,
  onData: (items: ProductLink[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = `users/${uid}/products`;
  const q = query(collection(db, path), where('ownerId', '==', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: ProductLink[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          ownerId: String(data.ownerId || uid),
          url: String(data.url || ''),
          title: String(data.title || ''),
          store: String(data.store || ''),
          price: String(data.price || ''),
          currency: String(data.currency || 'USD'),
          collectionId: String(data.collectionId || 'uncategorized'),
          priority: (data.priority as ProductLink['priority']) || 'medium',
          status: (data.status as ProductLink['status']) || 'saved',
          notes: String(data.notes || ''),
          imageUrl: String(data.imageUrl || ''),
          createdAtMs: toMillis(data.createdAt),
          updatedAtMs: toMillis(data.updatedAt),
        };
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeCollections(
  uid: string,
  onData: (items: ProductCollection[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = `users/${uid}/collections`;
  const q = query(collection(db, path), where('ownerId', '==', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: ProductCollection[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          ownerId: String(data.ownerId || uid),
          name: String(data.name || ''),
          createdAtMs: toMillis(data.createdAt),
        };
      });
      list.sort((a, b) => a.createdAtMs - b.createdAtMs);
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createProduct(uid: string, draft: ProductDraft): Promise<string> {
  const check = sanitizeProductDraft(draft);
  if (!check.valid || !check.sanitized) {
    throw new Error(check.error || 'Invalid product details.');
  }

  const productId = createSafeId('prod');
  const path = `users/${uid}/products/${productId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'products', productId), {
      id: productId,
      ownerId: uid,
      ...check.sanitized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return productId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProduct(
  uid: string,
  productId: string,
  draft: ProductDraft
): Promise<void> {
  const check = sanitizeProductDraft(draft);
  if (!check.valid || !check.sanitized) {
    throw new Error(check.error || 'Invalid product details.');
  }

  const path = `users/${uid}/products/${productId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'products', productId), {
      ...check.sanitized,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateProductStatus(
  uid: string,
  productId: string,
  status: ProductStatus
): Promise<void> {
  const path = `users/${uid}/products/${productId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'products', productId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProduct(uid: string, productId: string): Promise<void> {
  const path = `users/${uid}/products/${productId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createCollection(uid: string, rawName: string): Promise<string> {
  const name = rawName.trim().slice(0, 60);
  if (!name) {
    throw new Error('Collection name cannot be empty.');
  }
  const collectionId = createSafeId('col');
  const path = `users/${uid}/collections/${collectionId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'collections', collectionId), {
      id: collectionId,
      ownerId: uid,
      name,
      createdAt: serverTimestamp(),
    });
    return collectionId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function renameCollection(
  uid: string,
  collectionId: string,
  rawName: string
): Promise<void> {
  const name = rawName.trim().slice(0, 60);
  if (!name) {
    throw new Error('Collection name cannot be empty.');
  }
  const path = `users/${uid}/collections/${collectionId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'collections', collectionId), {
      name,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCollectionWithReassign(
  uid: string,
  collectionId: string,
  affectedProducts: ProductLink[]
): Promise<void> {
  const path = `users/${uid}/collections/${collectionId}`;
  try {
    const batch = writeBatch(db);
    affectedProducts.forEach((p) => {
      batch.update(doc(db, 'users', uid, 'products', p.id), {
        collectionId: 'uncategorized',
        updatedAt: serverTimestamp(),
      });
    });
    batch.delete(doc(db, 'users', uid, 'collections', collectionId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function importVaultBackup(
  uid: string,
  collections: Array<{ id?: string; name: string }>,
  products: Array<Partial<ProductDraft>>
): Promise<{ importedCollections: number; importedProducts: number }> {
  const colPath = `users/${uid}/collections`;
  const prodPath = `users/${uid}/products`;
  const collectionMap = new Map<string, string>();
  let importedCollections = 0;
  let importedProducts = 0;

  try {
    const batch = writeBatch(db);

    for (const c of collections.slice(0, 40)) {
      const cleanName = String(c.name || '').trim().slice(0, 60);
      if (!cleanName) continue;
      const newId = createSafeId('col');
      if (c.id) {
        collectionMap.set(String(c.id), newId);
      }
      batch.set(doc(db, colPath, newId), {
        id: newId,
        ownerId: uid,
        name: cleanName,
        createdAt: serverTimestamp(),
      });
      importedCollections++;
    }

    for (const raw of products.slice(0, 200)) {
      const mappedCollectionId =
        raw.collectionId && collectionMap.has(raw.collectionId)
          ? collectionMap.get(raw.collectionId)!
          : 'uncategorized';

      const check = sanitizeProductDraft({
        url: String(raw.url || ''),
        title: String(raw.title || ''),
        store: String(raw.store || ''),
        price: String(raw.price || ''),
        currency: String(raw.currency || 'USD'),
        collectionId: mappedCollectionId,
        priority: (raw.priority as ProductLink['priority']) || 'medium',
        status: (raw.status as ProductLink['status']) || 'saved',
        notes: String(raw.notes || ''),
        imageUrl: String(raw.imageUrl || ''),
      });
      if (!check.valid || !check.sanitized) continue;

      const newId = createSafeId('prod');
      batch.set(doc(db, prodPath, newId), {
        id: newId,
        ownerId: uid,
        ...check.sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      importedProducts++;
    }

    await batch.commit();
    return { importedCollections, importedProducts };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, prodPath);
  }
}
