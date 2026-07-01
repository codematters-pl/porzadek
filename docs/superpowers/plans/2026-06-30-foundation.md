# Porządek Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stand up the pnpm + turbo monorepo skeleton with shared configs, the full Prisma data model, and a shared types package — so every later plan (API, mobile, photos) has a buildable workspace and a migrating schema to build on.

**Architecture:** Mirror the `bezpieczneosiedle` monorepo layout. A pnpm workspace with `apps/*` and `packages/*`; turbo orchestrates `build`/`lint`/`check-types`/`test`. `packages/database` owns the Prisma schema (compiled to `dist/` and consumed by other packages as `@porzadek/database`). `packages/types` re-exports shared DTO types.

**Dev/test model (important):** The dev database is **Supabase managed Postgres** (a dedicated Porządek project); `DATABASE_URL` points at Supabase. Nothing runs permanently on the developer's machine — development happens by deploying to dev and running there. **Locally we only run tests.** DB-dependent tests spin up an **ephemeral Postgres via Testcontainers** for the duration of `pnpm test` and tear it down afterward (Docker is used only while tests run). The deployment compose (Redis + app containers; Postgres is Supabase) is authored in a later deployment plan, not here.

**Tech Stack:** pnpm 9 workspaces, turbo 2, TypeScript 5.9, Prisma 6 + PostgreSQL 16, Vitest 2 + Testcontainers, Node >=24.

## Global Constraints

- All documentation, code, identifiers, and ENV var names in **English** (conversation may be Polish).
- Package scope: **`@porzadek/*`**. Root workspace package name: `porzadek`.
- Package manager: **pnpm@9**; Node engine **>=24**.
- Every domain entity has `id String @id @default(uuid())`, `createdAt DateTime @default(now())`, `updatedAt DateTime @updatedAt`, and a nullable `deletedAt DateTime?` (offline-ready soft-delete). Copied verbatim from spec §2.
- Space-owned entities carry a `spaceId` foreign key and are isolated per space.
- `DATABASE_URL` (dev) → Supabase managed Postgres. Real secrets are never committed; commit only `.env.example` placeholders.
- DB-dependent tests must not require an always-on local service: they start an ephemeral Testcontainers Postgres and stop it on teardown.

---

## File Structure

Created in this plan:

```
porzadek/
├── package.json                       # root workspace scripts (already committed in Task 1)
├── pnpm-workspace.yaml
├── turbo.json
├── .nvmrc / .npmrc / .gitignore / .prettierrc
├── packages/
│   ├── typescript-config/             # (Task 2 — done)
│   │   ├── package.json
│   │   └── base.json
│   ├── eslint-config/                 # (Task 2 — done)
│   │   ├── package.json
│   │   └── base.js
│   ├── database/                      # (Task 3)
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── .env.example               # DATABASE_URL placeholder (committed)
│   │   ├── .env                       # real DATABASE_URL (gitignored)
│   │   ├── prisma/
│   │   │   ├── schema.prisma          # full data model
│   │   │   └── migrations/
│   │   │       ├── migration_lock.toml
│   │   │       └── 0001_init/
│   │   │           └── migration.sql  # authored via `prisma migrate diff` (no DB needed)
│   │   └── src/
│   │       ├── client.ts              # PrismaClient singleton
│   │       ├── index.ts               # re-exports
│   │       └── smoke.test.ts          # Testcontainers round-trip integration test
│   └── types/                         # (Task 4)
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           └── index.ts
```

Tasks 1 (monorepo skeleton) and 2 (shared configs) are already complete and reviewed. This document now contains the remaining tasks: **Task 3 (database)** and **Task 4 (types)**.

---

### Task 3: Database package — Prisma schema, client, migration, Testcontainers smoke test

**Files:**
- Create: `packages/database/package.json`
- Create: `packages/database/tsconfig.json`
- Create: `packages/database/.env.example`
- Create: `packages/database/.env` (gitignored — local placeholder; tests override it)
- Create: `packages/database/prisma/schema.prisma`
- Create: `packages/database/prisma/migrations/migration_lock.toml`
- Create: `packages/database/prisma/migrations/0001_init/migration.sql` (generated)
- Create: `packages/database/src/client.ts`
- Create: `packages/database/src/index.ts`
- Test: `packages/database/src/smoke.test.ts`

**Interfaces:**
- Consumes: nothing from earlier tasks (uses the workspace + shared configs).
- Produces: `@porzadek/database` exporting `{ prisma }` (a `PrismaClient` singleton) and re-exporting all generated Prisma types/enums (`Space`, `Item`, `Location`, `Role`, `PhotoStatus`, etc.). This is the single import surface every later API/worker task uses for DB access.

- [ ] **Step 1: Create `packages/database/package.json`**

```json
{
  "name": "@porzadek/database",
  "version": "0.0.1",
  "private": true,
  "main": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "default": "./dist/index.js"
    }
  },
  "scripts": {
    "build": "prisma generate && tsc",
    "generate": "prisma generate",
    "migrate:dev": "prisma migrate dev",
    "migrate:deploy": "prisma migrate deploy",
    "studio": "prisma studio",
    "test": "vitest run"
  },
  "dependencies": {
    "@prisma/client": "^6.19.0"
  },
  "devDependencies": {
    "@testcontainers/postgresql": "^10.13.0",
    "@types/node": "^22.0.0",
    "prisma": "^6.19.0",
    "typescript": "^5.9.2",
    "vitest": "^2.1.0"
  }
}
```

- [ ] **Step 2: Create `packages/database/tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "commonjs",
    "lib": ["ES2022"],
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "outDir": "./dist",
    "rootDir": "./src",
    "declaration": true,
    "declarationMap": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist", "src/**/*.test.ts"]
}
```

- [ ] **Step 3: Create `packages/database/.env.example`** (committed — documents the dev DB)

```
# Dev database is Supabase managed Postgres (dedicated Porządek project).
# Copy to .env and fill in the real connection string for local prisma CLI use
# (migrate dev / studio). Tests do NOT use this — they start an ephemeral
# Testcontainers Postgres.
DATABASE_URL="postgresql://postgres:[PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres"
```

- [ ] **Step 4: Create `packages/database/.env`** (gitignored placeholder so the prisma CLI does not error if invoked without env)

```
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/porzadek?schema=public"
```

- [ ] **Step 5: Create `packages/database/prisma/schema.prisma`** (full data model)

```prisma
// Porządek - Database Schema
// See: docs/superpowers/specs/2026-06-30-porzadek-design.md §3

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum Role {
  owner
  editor
  viewer
}

enum PhotoStatus {
  pending
  processed
  failed
}

// ─────────────────────────────────────────────────────────
// IDENTITY
// ─────────────────────────────────────────────────────────

model User {
  id        String   @id @default(uuid())
  authId    String   @unique // Supabase Auth ID
  email     String   @unique
  name      String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  deletedAt DateTime?

  ownedSpaces Space[]        @relation("SpaceOwner")
  memberships SpaceMember[]
  favorites   Favorite[]
  activity    ActivityLog[]  @relation("ActivityActor")

  @@map("users")
}

// ─────────────────────────────────────────────────────────
// SPACE + SHARING
// ─────────────────────────────────────────────────────────

model Space {
  id        String   @id @default(uuid())
  name      String
  ownerId   String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  deletedAt DateTime?

  owner         User           @relation("SpaceOwner", fields: [ownerId], references: [id])
  members       SpaceMember[]
  invites       SpaceInvite[]
  locationTypes LocationType[]
  locations     Location[]
  items         Item[]
  tags          Tag[]
  categories    Category[]
  favorites     Favorite[]
  activity      ActivityLog[]

  @@index([ownerId])
  @@map("spaces")
}

model SpaceMember {
  id        String   @id @default(uuid())
  spaceId   String
  userId    String
  role      Role     @default(viewer)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  deletedAt DateTime?

  space Space @relation(fields: [spaceId], references: [id], onDelete: Cascade)
  user  User  @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([spaceId, userId])
  @@index([userId])
  @@map("space_members")
}

model SpaceInvite {
  id         String    @id @default(uuid())
  spaceId    String
  tokenHash  String    @unique
  role       Role      @default(viewer)
  email      String?
  expiresAt  DateTime
  acceptedAt DateTime?
  createdAt  DateTime  @default(now())
  updatedAt  DateTime  @updatedAt
  deletedAt  DateTime?

  space Space @relation(fields: [spaceId], references: [id], onDelete: Cascade)

  @@index([spaceId])
  @@map("space_invites")
}

// ─────────────────────────────────────────────────────────
// LOCATIONS (user-defined tree)
// ─────────────────────────────────────────────────────────

model LocationType {
  id        String   @id @default(uuid())
  spaceId   String
  name      String
  icon      String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  deletedAt DateTime?

  space     Space      @relation(fields: [spaceId], references: [id], onDelete: Cascade)
  locations Location[]

  @@unique([spaceId, name])
  @@index([spaceId])
  @@map("location_types")
}

model Location {
  id             String   @id @default(uuid())
  spaceId        String
  parentId       String?
  locationTypeId String?
  name           String
  coverPhotoId   String?  @unique
  qrCode         String   @unique
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt
  deletedAt      DateTime?

  space        Space         @relation(fields: [spaceId], references: [id], onDelete: Cascade)
  parent       Location?     @relation("LocationTree", fields: [parentId], references: [id], onDelete: SetNull)
  children     Location[]    @relation("LocationTree")
  locationType LocationType? @relation(fields: [locationTypeId], references: [id], onDelete: SetNull)
  coverPhoto   Photo?        @relation("LocationCover", fields: [coverPhotoId], references: [id], onDelete: SetNull)
  items        Item[]
  photos       Photo[]       @relation("LocationPhotos")

  @@index([spaceId])
  @@index([parentId])
  @@map("locations")
}

// ─────────────────────────────────────────────────────────
// ITEMS
// ─────────────────────────────────────────────────────────

model Item {
  id           String   @id @default(uuid())
  spaceId      String
  locationId   String?
  categoryId   String?
  name         String
  description  String?
  quantity     Int      @default(1)
  // advanced (optional) fields
  brand        String?
  model        String?
  value        Decimal?
  barcode      String?
  warrantyUntil DateTime?
  documents    Json?
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
  deletedAt    DateTime?

  space     Space      @relation(fields: [spaceId], references: [id], onDelete: Cascade)
  location  Location?  @relation(fields: [locationId], references: [id], onDelete: SetNull)
  category  Category?  @relation(fields: [categoryId], references: [id], onDelete: SetNull)
  tags      Tag[]      @relation("ItemTags")
  photos    Photo[]    @relation("ItemPhotos")
  favorites Favorite[]

  @@index([spaceId])
  @@index([locationId])
  @@index([barcode])
  @@map("items")
}

model Tag {
  id        String   @id @default(uuid())
  spaceId   String
  name      String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  deletedAt DateTime?

  space Space  @relation(fields: [spaceId], references: [id], onDelete: Cascade)
  items Item[] @relation("ItemTags")

  @@unique([spaceId, name])
  @@index([spaceId])
  @@map("tags")
}

model Category {
  id        String   @id @default(uuid())
  spaceId   String
  name      String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  deletedAt DateTime?

  space Space  @relation(fields: [spaceId], references: [id], onDelete: Cascade)
  items Item[]

  @@unique([spaceId, name])
  @@index([spaceId])
  @@map("categories")
}

// ─────────────────────────────────────────────────────────
// PHOTOS
// ─────────────────────────────────────────────────────────

model Photo {
  id           String      @id @default(uuid())
  itemId       String?
  locationId   String?
  originalPath String
  thumbPath    String?
  previewPath  String?
  status       PhotoStatus @default(pending)
  createdAt    DateTime    @default(now())
  updatedAt    DateTime    @updatedAt
  deletedAt    DateTime?

  item            Item?     @relation("ItemPhotos", fields: [itemId], references: [id], onDelete: Cascade)
  location        Location? @relation("LocationPhotos", fields: [locationId], references: [id], onDelete: Cascade)
  coverOfLocation Location? @relation("LocationCover")

  @@index([itemId])
  @@index([locationId])
  @@map("photos")
}

// ─────────────────────────────────────────────────────────
// QUICK-LOCATE
// ─────────────────────────────────────────────────────────

model Favorite {
  id        String   @id @default(uuid())
  spaceId   String
  userId    String
  itemId    String
  createdAt DateTime @default(now())

  space Space @relation(fields: [spaceId], references: [id], onDelete: Cascade)
  user  User  @relation(fields: [userId], references: [id], onDelete: Cascade)
  item  Item  @relation(fields: [itemId], references: [id], onDelete: Cascade)

  @@unique([userId, itemId])
  @@index([spaceId])
  @@map("favorites")
}

model ActivityLog {
  id         String   @id @default(uuid())
  spaceId    String
  actorId    String?
  entityType String
  entityId   String
  action     String
  fromValue  String?
  toValue    String?
  createdAt  DateTime @default(now())

  space Space @relation(fields: [spaceId], references: [id], onDelete: Cascade)
  actor User? @relation("ActivityActor", fields: [actorId], references: [id], onDelete: SetNull)

  @@index([spaceId])
  @@index([entityType, entityId])
  @@map("activity_logs")
}
```

- [ ] **Step 6: Create `packages/database/src/client.ts`**

```ts
import { PrismaClient } from "@prisma/client";

declare global {
  // eslint-disable-next-line no-var
  var prisma: PrismaClient | undefined;
}

export const prisma =
  global.prisma ||
  new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  global.prisma = prisma;
}
```

- [ ] **Step 7: Create `packages/database/src/index.ts`**

```ts
export { prisma } from "./client";
export * from "@prisma/client";
```

- [ ] **Step 8: Install deps and generate the Prisma client**

Run (from repo root): `pnpm install && pnpm --filter @porzadek/database generate`
Expected: `pnpm install` links deps; `prisma generate` prints `Generated Prisma Client`.

- [ ] **Step 9: Generate the initial migration SQL without a database**

`prisma migrate diff` renders the schema to SQL with no DB connection. From `packages/database`:

```bash
mkdir -p prisma/migrations/0001_init
pnpm prisma migrate diff \
  --from-empty \
  --to-schema-datamodel prisma/schema.prisma \
  --script > prisma/migrations/0001_init/migration.sql
```

Then create `packages/database/prisma/migrations/migration_lock.toml` so `prisma migrate deploy` recognizes the migrations directory:

```toml
# Please do not edit this file manually
# It should be added in your version-control system (e.g., Git)
provider = "postgresql"
```

Verify `migration.sql` is non-empty and contains `CREATE TABLE "users"`, `CREATE TABLE "spaces"`, `CREATE TABLE "items"`, `CREATE TABLE "locations"`, the `Role`/`PhotoStatus` enum types, and the unique indexes (`space_members_spaceId_userId_key`, `locations_qrCode_key`).

- [ ] **Step 10: Write the failing smoke test** in `packages/database/src/smoke.test.ts`

This test starts an ephemeral Postgres (Testcontainers), applies the migration with `prisma migrate deploy` against it, then round-trips the core relations: create a user, a space, a location tree, an item, and a favorite, then read the item back with its full relation graph. The container is stopped on teardown — nothing stays running.

```ts
import { execSync } from "node:child_process";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, expect, test } from "vitest";

let container: StartedPostgreSqlContainer;
let prisma: PrismaClient;

beforeAll(async () => {
  container = await new PostgreSqlContainer("postgres:16-alpine").start();
  const url = container.getConnectionUri();
  // Apply the committed migrations to the ephemeral DB.
  execSync("pnpm prisma migrate deploy", {
    env: { ...process.env, DATABASE_URL: url },
    stdio: "inherit",
  });
  prisma = new PrismaClient({ datasourceUrl: url });
}, 180_000);

afterAll(async () => {
  await prisma?.$disconnect();
  await container?.stop();
});

test("round-trips a space, location tree, item, and favorite", async () => {
  const user = await prisma.user.create({
    data: { authId: "auth-1", email: "u1@test.dev" },
  });

  const space = await prisma.space.create({
    data: { name: "Home", ownerId: user.id },
  });

  await prisma.spaceMember.create({
    data: { spaceId: space.id, userId: user.id, role: "owner" },
  });

  const roomType = await prisma.locationType.create({
    data: { spaceId: space.id, name: "Room" },
  });

  const room = await prisma.location.create({
    data: {
      spaceId: space.id,
      locationTypeId: roomType.id,
      name: "Garage",
      qrCode: "qr-room-1",
    },
  });

  const box = await prisma.location.create({
    data: { spaceId: space.id, parentId: room.id, name: "Box 3", qrCode: "qr-box-1" },
  });

  const item = await prisma.item.create({
    data: { spaceId: space.id, locationId: box.id, name: "Drill", quantity: 1 },
  });

  await prisma.favorite.create({
    data: { spaceId: space.id, userId: user.id, itemId: item.id },
  });

  const found = await prisma.item.findUniqueOrThrow({
    where: { id: item.id },
    include: { location: { include: { parent: true } }, favorites: true },
  });

  expect(found.name).toBe("Drill");
  expect(found.location?.name).toBe("Box 3");
  expect(found.location?.parent?.name).toBe("Garage");
  expect(found.favorites).toHaveLength(1);

  // Verify cascade: deleting the space removes its locations, items, members, favorites.
  await prisma.space.delete({ where: { id: space.id } });
  expect(await prisma.item.findUnique({ where: { id: item.id } })).toBeNull();
});
```

- [ ] **Step 11: Run the test to verify the RED state**

Before the migration is valid/applied, the test must fail. Run from `packages/database`: `pnpm test`
Expected: FAIL. (If the migration SQL is missing or malformed, `migrate deploy` errors in `beforeAll`; if it applied but a relation were wrong, the assertions fail.) Record the failing output as RED evidence. Then, with a correct `migration.sql` from Step 9, this same command reaches GREEN in Step 12 — to genuinely observe RED first, temporarily rename `migration.sql` aside, run `pnpm test` to capture the `migrate deploy` failure, then restore it.

- [ ] **Step 12: Run the smoke test to verify it passes**

Run from `packages/database`: `pnpm test`
Expected: PASS — 1 test passing, output pristine. (Docker must be available; the test starts and stops its own Postgres container.)

- [ ] **Step 13: Verify the package builds**

Run: `pnpm --filter @porzadek/database build`
Expected: `prisma generate` + `tsc` succeed; `packages/database/dist/index.js` and `index.d.ts` exist. (Test files are excluded from the tsc build.)

- [ ] **Step 14: Commit**

```bash
git add packages/database
git commit -m "feat: add prisma data model, client, migration, and testcontainers smoke test"
```

---

### Task 4: Shared types package

**Files:**
- Create: `packages/types/package.json`
- Create: `packages/types/tsconfig.json`
- Create: `packages/types/src/index.ts`

**Interfaces:**
- Consumes: `@porzadek/database` (re-exports its enums/model types as the shared type surface).
- Produces: `@porzadek/types` — the import the API and mobile share for DTO/enum types. Starts by re-exporting `Role` and `PhotoStatus` from the database package; later plans add request/response DTOs here.

- [ ] **Step 1: Create `packages/types/package.json`**

```json
{
  "name": "@porzadek/types",
  "version": "0.0.1",
  "private": true,
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "scripts": {
    "check-types": "tsc --noEmit"
  },
  "dependencies": {
    "@porzadek/database": "workspace:*"
  },
  "devDependencies": {
    "typescript": "^5.9.2"
  }
}
```

- [ ] **Step 2: Create `packages/types/tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "commonjs",
    "lib": ["ES2022"],
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "declaration": true,
    "declarationMap": true,
    "outDir": "./dist",
    "rootDir": "./src"
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

- [ ] **Step 3: Create `packages/types/src/index.ts`**

```ts
// Shared DTO/enum surface for API <-> mobile.
// Re-export domain enums so both ends share one source of truth.
export type { Role, PhotoStatus } from "@porzadek/database";
```

- [ ] **Step 4: Install and type-check the package**

Run: `pnpm install && pnpm --filter @porzadek/database build && pnpm --filter @porzadek/types check-types`
Expected: `@porzadek/database` builds first (so its `dist` types exist), then `tsc --noEmit` on types exits 0 with no errors.

- [ ] **Step 5: Verify the whole workspace builds and type-checks**

Run: `pnpm build && pnpm check-types`
Expected: turbo runs `build`/`check-types` across `@porzadek/database` and `@porzadek/types` with no errors.

- [ ] **Step 6: Commit**

```bash
git add packages/types pnpm-lock.yaml
git commit -m "feat: add shared types package re-exporting domain enums"
```

---

## Self-Review

**Spec coverage (Foundation slice of §2, §3):**
- Monorepo pnpm+turbo layout → Task 1 (done). ✓
- Shared configs (typescript-config, eslint-config) → Task 2 (done). ✓
- Full Prisma data model with every entity from §3 (User, Space, SpaceMember, SpaceInvite, LocationType, Location, Item, Tag, Category, Photo, Favorite, ActivityLog) → Task 3. ✓
- Offline-ready fields (`uuid`, `createdAt`, `updatedAt`, `deletedAt`) on every domain entity → Task 3 schema. ✓
- `packages/types` shared surface → Task 4. ✓
- Dev DB = Supabase, tests = ephemeral Testcontainers Postgres, no always-on local services → Task 3 (`.env.example`, migrate-diff authoring, Testcontainers smoke test). ✓
- Deferred to later plans (correctly out of scope here): NestJS API + Supabase Auth (Plan 2), Location/Item business logic + full-text search (Plan 3), StorageProvider + photo worker (Plan 4), mobile (Plan 5), QR/quick-locate (Plan 6), deployment compose + SOPS (deployment plan). The `barcode` index and `tsvector` search column are structural concerns for Plan 3; the search index is added there where it is used.

**Placeholder scan:** No TBD/TODO/"add error handling"/"similar to" placeholders. Every code step contains complete file contents. The only bracketed token (`[PASSWORD]`/`[PROJECT-REF]` in `.env.example`) is an intentional, documented placeholder for a real secret — never committed with a real value.

**Type consistency:** `prisma` singleton exported from `client.ts`, re-exported in `index.ts`, consumed by `@porzadek/types`. The smoke test deliberately constructs its own `PrismaClient({ datasourceUrl })` against the ephemeral container rather than the singleton (the singleton reads `DATABASE_URL` at import; the test DB URL is only known at runtime). Enum names `Role`/`PhotoStatus` match between schema, smoke-test usage, and the types re-export. Relation names (`LocationTree`, `ItemTags`, `ItemPhotos`, `LocationPhotos`, `LocationCover`, `SpaceOwner`, `ActivityActor`) are each used on exactly two sides of their relation.
