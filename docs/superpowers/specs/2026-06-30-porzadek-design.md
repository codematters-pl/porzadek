# Porządek — Technical Design

> Home organization app: mark where things are stored, find items quickly,
> attach photos (compressed and organized).
>
> Date: 2026-06-30 · Status: design approved, before implementation plan

## 1. Goal and scope

The app lets users catalog the contents of their home: build a tree of locations
(rooms, furniture, containers), assign items with photos and metadata to them, and then
**find things quickly** — via full-text search, QR codes on boxes, and barcodes on products.

The architecture and a significant amount of code are copied from the existing
`bezpieczneosiedle` monorepo (NestJS + Prisma + Supabase Auth + BullMQ; Expo + NativeWind +
TanStack Query + Zustand).

### Primary scenarios
- "Where did I put item X?" → search → full location path (Home › Garage › Shelf › Box 3).
- "What's in this box?" → scan the box QR → list of contents.
- Tidying up: select items → scan the target box QR → "move here".
- Quick access to frequently needed things → favorites + recently viewed.

## 2. Architecture

Monorepo **pnpm + turbo** (same as bezpieczneosiedle).

| Package | Stack | Role |
|---|---|---|
| `apps/api` | NestJS 11, Swagger, BullMQ, Prisma, Supabase Auth | REST API + photo worker |
| `apps/mobile` | Expo 55, expo-router, NativeWind, TanStack Query, Zustand | mobile app (iOS + Android) |
| `packages/database` | Prisma (schema + migrations) | data model |
| `packages/types` | TypeScript | shared types/DTOs API ↔ mobile |
| `packages/eslint-config`, `packages/typescript-config` | — | shared configs |
| `docker/` | Postgres + Redis | local + dev VPS environment |

Mobile additionally: `expo-camera` (QR/barcode scanning), `expo-image-manipulator`
(client-side resize), `expo-image` (caching + display), `expo-secure-store` (session).

### "Offline-ready" assumptions (no offline-write in MVP)
Every entity has `id: uuid` (client-generatable in the future), `createdAt`, `updatedAt`,
and soft-delete `deletedAt`. This lets us add full offline-write later (mutation queue, sync)
without reworking the model.

## 3. Data model (Prisma)

All entities that belong to a space are scoped by `spaceId` and isolated between spaces
at the query + guard level.

- **User** — Supabase Auth account (minimal mirror in our DB: `id`, `email`).
- **Space** — space/home: `name`, `ownerId`.
- **SpaceMember** — `userId`, `spaceId`, `role` (`owner` | `editor` | `viewer`).
- **SpaceInvite** — `spaceId`, `tokenHash`, `role`, `expiresAt`, `acceptedAt` (hashed token — bezpieczneosiedle pattern).
- **LocationType** — *user-defined* level type (e.g. "Floor", "Room", "Wardrobe", "Box"), per space: `name`, `icon?`.
- **Location** — node in the location tree:
  - `parentId` (self-reference, arbitrary nesting), `locationTypeId`, `spaceId`, `name`,
  - `coverPhotoId?` (photo cover), `qrCode` (unique slug for scanning).
- **Item** — an item:
  - basic: `name`, `description?`, `quantity`, `locationId`,
  - advanced (optional): `brand?`, `model?`, `value?`, `barcode?`, `warrantyUntil?`, `documents?`,
  - relations: `tags[]`, `categoryId?`.
- **Tag** — per-space label (`name`).
- **Category** — per-space category (`name`).
- **Photo** — `itemId?` | `locationId?`, `originalPath`, `thumbPath?`, `previewPath?`, `status` (`pending` | `processed` | `failed`).
- **Favorite** — `userId`, `itemId`, `spaceId` (manually starred favorites).
- **ActivityLog** — `spaceId`, `actorId`, `entityType`, `entityId`, `action`, `from?`, `to?`, `createdAt` (move history + changes — bezpieczneosiedle pattern).

> Note: "recently viewed" is stored locally on the device (mobile), no DB entity required.

## 4. Photo pipeline (compression + variants)

Hybrid strategy (client downscales, backend produces variants):

1. **Phone**: resize to max ~2000 px + JPEG/WebP compression (`expo-image-manipulator`).
2. **Upload** straight to storage via a signed upload URL issued by the API.
3. **API** creates `Photo { status: pending }` and enqueues a **BullMQ** job.
4. **Worker** (`sharp`): generates `thumb` (for lists) + `preview` (for details), writes to storage, sets `status: processed` (or `failed`).
5. **Mobile**: `thumb` in lists, `preview` in detail views; `expo-image` handles caching.

### Storage abstraction (backend choice)
A `StorageProvider` port in NestJS with two implementations, selected via the `STORAGE_PROVIDER` env:

- `supabase` — **Supabase Storage** (private bucket, signed URLs).
- `do_spaces` — **DigitalOcean Spaces** (S3-compatible, `@aws-sdk/client-s3`, signed URLs).

Port interface: `getUploadUrl()`, `getSignedReadUrl()`, `putObject()` (worker), `deleteObject()`.
The worker and URL issuing go exclusively through the port — the rest of the code does not know
the concrete backend. Mobile receives ready signed URLs from the API, so it is independent of the
storage choice.

## 5. Auth, spaces, and sharing

- **Supabase Auth**: email/password + Google + Apple.
  - Mobile stores the session in `expo-secure-store`; API verifies the JWT (`supabase-auth.provider.ts` pattern).
- A user can own/belong to **multiple spaces**; the app has an active-space switcher.
- **Invites**: an owner generates a link/token (hashed); the invitee joins as `editor`/`viewer`.
- Roles enforced by an API guard; every query is scoped to `spaceId` + membership check.

## 6. Search, QR, and barcodes

### Search
- Full-text (Postgres `tsvector` over `name` + `description` + `brand` + `model`).
- Filters: space, location (including subtree), tag, category.
- Each result returns the item + **full location path** (breadcrumb).

### QR on locations
- API generates a unique `qrCode` slug per location.
- Mobile renders it and allows printing a label (e.g. "Box #3").
- Scanning the QR → opens the location: name, path, list of contents.
- **"Move here"** mode: select items → scan the target QR → move + `ActivityLog` entry.

### Barcodes / QR on products
- Scanning a product saves the `barcode` on the item.
- Scanning the same code again → finds the existing item ("you already have this in Box 3").
- No external product database in MVP.

## 7. "Quick locate" features in MVP

- **Favorites** — manual starring + a dedicated list (`Favorite`).
- **Recently viewed / pinned** — quick access (local device state).
- **Item move history** — from `ActivityLog` ("was in Box 3, moved to Wardrobe").
- **Location photo cover** — a photo of the shelf/wardrobe as a visual aid.
- **Quick "move here"** — moving selected items by scanning the target QR.

## 8. UX: adding an item (progressive disclosure)

Default basic form: **name, photo, tag, quantity, short description**.
An "advanced" toggle reveals: brand/model, value, receipt/document, barcode, warranty/expiry.

## 9. Out of MVP scope (backlog)

- **Offline-write** (local DB, mutation queue, conflict resolution, photo sync).
  Architecture is prepared (UUID, soft-delete, `updatedAt`) but not implemented.
- External product database by barcode (Open Food Facts / UPC, auto-fill).
- Step-by-step navigation ("hot/cold").
- Voice search.
- Location suggestions when adding ("you keep similar things in the Tools Box").
- NFC instead of / alongside QR (hardware exists in bezpieczneosiedle).

## 10. Deployment and secrets (bezpieczneosiedle pattern)

### Secrets: SOPS + age
- Secrets are stored as encrypted `*.enc.env` files in `infra/secrets/{local,dev,prod}/`.
- Encrypted with **SOPS** using **age** keys; per-environment rules in `infra/secrets/.sops.yaml`
  (`path_regex` → age public key for `local|dev` vs `prod`).
- Private age keys live outside the repo; files are decrypted into plain `.env` by
  `generate-all-envs.sh` right before deploy.
- Secrets include: `DATABASE_URL`, `SUPABASE_URL` / `SUPABASE_*_KEY`,
  storage config (`STORAGE_PROVIDER` + Supabase **or** DO Spaces keys), `REDIS_URL`.

### Deploy: same Docker host as bezpieczneosiedle (for now)
- **Initially the backend lands on the same Docker host / dev VPS as bezpieczneosiedle** —
  shared Traefik (reverse proxy + Let's Encrypt), no separate infrastructure.
  Porządek services are added as extra containers: **api**, **worker** (photos/BullMQ), **redis**
  (or a shared Redis — to be decided at implementation time).
- Defined in `infra/deployment/docker-compose.yml`; scripts in `infra/scripts/deploy/`:
  `build-images.sh` → `deploy-images.sh` → `deploy-backend.sh`
  (copies config, decrypts SOPS, starts containers).
- The `deploy-backend` and `deploy-admin` skills (from bezpieczneosiedle) are available in-session — we follow their pattern.
- **Later**: possibly split off to a dedicated host / backend architecture (separate age keys
  under `prod` already provisioned in `.sops.yaml`). Decision deferred.

## 11. Build order (outline)

1. Monorepo skeleton (copied configs, `database`, `types`, docker Postgres+Redis).
2. Auth + Space/Member/Invite (spaces and sharing).
3. LocationType + Location (tree, QR slug) + Item (basic fields).
4. Photo pipeline (StorageProvider + BullMQ worker + sharp).
5. Full-text search + filters + breadcrumb.
6. QR/barcode scanning (mobile) + "move here" mode.
7. Favorites, recently viewed, move history, photo covers.
8. Advanced item fields + tags/categories.
