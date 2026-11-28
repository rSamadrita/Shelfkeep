export type ProductPriority = 'low' | 'medium' | 'high';
export type ProductStatus = 'saved' | 'purchased' | 'archived';
export type VaultView = 'vault' | 'collections' | 'purchased' | 'backup';
export type SortOrder = 'newest' | 'oldest' | 'price-asc' | 'price-desc' | 'priority';

export interface ProductLink {
  id: string;
  ownerId: string;
  url: string;
  title: string;
  store: string;
  price: string;
  currency: string;
  collectionId: string;
  priority: ProductPriority;
  status: ProductStatus;
  notes: string;
  imageUrl: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ProductCollection {
  id: string;
  ownerId: string;
  name: string;
  createdAtMs: number;
}

export interface ProductDraft {
  url: string;
  title: string;
  store: string;
  price: string;
  currency: string;
  collectionId: string;
  priority: ProductPriority;
  status: ProductStatus;
  notes: string;
  imageUrl: string;
}
