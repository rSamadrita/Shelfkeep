# Security Specification — ShelfKeep

## 1. Data Invariants
1. Every `ProductLink` and `ProductCollection` belongs strictly to a single authenticated, email-verified user (`ownerId == request.auth.uid == userId`).
2. Document IDs (`userId`, `productId`, `collectionId`) must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
3. `url` must start with `http://` or `https://` and be between 8 and 2048 characters.
4. `ownerId`, `id`, and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
5. No blanket `list` or `read` permissions; every `list` rule enforces `resource.data.ownerId == request.auth.uid`.

## 2. Adversarial Payloads Blocked
1. Unauthenticated read/write to `/users/{uid}/products/{id}` -> DENIED.
2. Authenticated user A reading or listing user B's products -> DENIED.
3. Unverified email user writing a product -> DENIED.
4. Injecting a ghost field (e.g. `isAdmin: true`) on create or update -> DENIED via `hasOnly`.
5. Spoofing `ownerId` to another user's UID -> DENIED.
6. Modifying `ownerId` or `createdAt` during an update -> DENIED.
7. Submitting `javascript:alert(1)` as `url` or `imageUrl` -> DENIED via regex `^https?://.+`.
8. Submitting oversized `notes` (> 1000 chars) or `title` (> 160 chars) -> DENIED.
9. Submitting an invalid `priority` (`critical`) or `status` (`deleted`) -> DENIED.
10. Injecting an invalid path ID (`../../evil` or 200-char ID) -> DENIED via `isValidId`.
11. Submitting a client-forged past/future `createdAt` or `updatedAt` timestamp -> DENIED via `request.time`.
12. Deleting another user's collection or product -> DENIED.
