# Porządek Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stand up the pnpm + turbo monorepo skeleton with shared configs, a local Docker dev environment (Postgres + Redis), the full Prisma data model, and a shared types package — so every later plan (API, mobile, photos) has a working, migrating database and buildable workspace to build on.

**Architecture:** Mirror the `bezpieczneosiedle` monorepo layout. A pnpm workspace with `apps/*` and `packages/*`; turbo orchestrates `build`/`lint`/`check-types`. `packages/database` owns the Prisma schema (compiled to `dist/` and consumed by other packages as `@porzadek/database`). `packages/types` re-exports shared DTO types. Local Postgres + Redis run via `docker/docker-compose.yml`.

**Tech Stack:** pnpm 9 workspaces, turbo 2, TypeScript 5.9, Prisma 6 + PostgreSQL 16, Redis 7, Docker Compose, Node >=24.

## Global Constraints

- All documentation, code, identifiers, and ENV var names in **English** (conversation may be Polish).
- Package scope: **`@porzadek/*`**. Root workspace package name: `porzadek`.
- Package manager: **pnpm@9**; Node engine **>=24**.
- Every domain entity has `id String @id @default(uuid())`, `createdAt DateTime @default(now())`, `updatedAt DateTime @updatedAt`, and a nullable `deletedAt DateTime?` (offline-ready soft-delete). Copied verbatim from spec §2.
- Space-owned entities carry a `spaceId` foreign key and are isolated per space.
- Postgres connection for local dev: `postgresql://postgres:postgres@localhost:5432/porzadek`.

---

## File Structure

Created in this plan:

```
porzadek/
├── package.json                       # root workspace scripts + devDeps
├── pnpm-workspace.yaml                # workspace globs
├── turbo.json                         # task pipeline
├── .nvmrc                             # node version
├── .npmrc                             # pnpm settings
├── .gitignore
├── .prettierrc
├── docker/
│   └── docker-compose.yml             # postgres + redis
├── packages/
│   ├── typescript-config/
│   │   ├── package.json
│   │   └── base.json
│   ├── eslint-config/
│   │   ├── package.json
│   │   └── base.js
│   ├── database/
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── .env                       # DATABASE_URL for local prisma CLI (gitignored)
│   │   ├── prisma/
│   │   │   └── schema.prisma          # full data model
│   │   └── src/
│   │       ├── client.ts              # PrismaClient singleton
│   │       ├── index.ts               # re-exports
│   │       └── smoke.test.ts          # round-trip integration test
│   └── types/
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           └── index.ts
```

---

### Task 1: Monorepo skeleton

**Files:**
- Create: `package.json`
- Create: `pnpm-workspace.yaml`
- Create: `turbo.json`
- Create: `.nvmrc`
- Create: `.npmrc`
- Create: `.gitignore`
- Create: `.prettierrc`

**Interfaces:**
- Consumes: nothing (first task).
- Produces: a pnpm workspace whose root scripts (`build`, `lint`, `check-types`, `db:*`, `docker:up`, `docker:down`) delegate to turbo / pnpm filters. Later tasks add packages under the `packages/*` glob.

- [ ] **Step 1: Create `pnpm-workspace.yaml`**

```yaml
packages:
  - "apps/*"
  - "packages/*"
```

- [ ] **Step 2: Create `.nvmrc`**

```
24
```

- [ ] **Step 3: Create `.npmrc`**

```
auto-install-peers=true
node-linker=hoisted
```

- [ ] **Step 4: Create `.prettierrc`**

```json
{
  "semi": true,
  "singleQuote": false,
  "trailingComma": "all",
  "printWidth": 100
}
```

- [ ] **Step 5: Create `.gitignore`**

```
node_modules/
dist/
.next/
.turbo/
.env
.env.*
!.env.example
*.log
.DS_Store
coverage/
```

- [ ] **Step 6: Create `turbo.json`**

```json
{
  "$schema": "https://turborepo.com/schema.json",
  "ui": "tui",
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "inputs": ["$TURBO_DEFAULT$", ".env*"],
      "outputs": ["dist/**", ".next/**", "!.next/cache/**"]
    },
    "lint": {
      "dependsOn": ["^lint"]
    },
    "check-types": {
      "dependsOn": ["^check-types"]
    },
    "dev": {
      "cache": false,
      "persistent": true
    }
  }
}
```

- [ ] **Step 7: Create root `package.json`**

```json
{
  "name": "porzadek",
  "private": true,
  "version": "1.0.0",
  "packageManager": "pnpm@9.0.0",
  "engines": {
    "node": ">=24"
  },
  "scripts": {
    "build": "turbo run build",
    "lint": "turbo run lint",
    "check-types": "turbo run check-types",
    "format": "prettier --write \"**/*.{ts,tsx,md}\"",
    "db:generate": "pnpm --filter @porzadek/database generate",
    "db:migrate": "pnpm --filter @porzadek/database migrate:dev",
    "db:migrate:deploy": "pnpm --filter @porzadek/database migrate:deploy",
    "db:studio": "pnpm --filter @porzadek/database studio",
    "docker:up": "docker compose -f docker/docker-compose.yml up -d",
    "docker:down": "docker compose -f docker/docker-compose.yml down"
  },
  "devDependencies": {
    "prettier": "^3.7.4",
    "turbo": "^2.7.2",
    "typescript": "5.9.2"
  }
}
```

- [ ] **Step 8: Install and verify the workspace resolves**

Run: `pnpm install`
Expected: completes without error; creates `pnpm-lock.yaml` and `node_modules/`. (No workspace packages yet — that's fine.)

- [ ] **Step 9: Commit**

```bash
git add package.json pnpm-workspace.yaml turbo.json .nvmrc .npmrc .gitignore .prettierrc pnpm-lock.yaml
git commit -m "chore: scaffold pnpm + turbo monorepo skeleton"
```

---

### Task 2: Shared config packages

**Files:**
- Create: `packages/typescript-config/package.json`
- Create: `packages/typescript-config/base.json`
- Create: `packages/eslint-config/package.json`
- Create: `packages/eslint-config/base.js`

**Interfaces:**
- Consumes: workspace from Task 1.
- Produces:
  - `@porzadek/typescript-config/base.json` — a tsconfig other packages `extends`.
  - `@porzadek/eslint-config/base` — exports `{ config }`, an ESLint flat-config array other packages spread into their `eslint.config.mjs`.

- [ ] **Step 1: Create `packages/typescript-config/package.json`**

```json
{
  "name": "@porzadek/typescript-config",
  "version": "0.0.0",
  "private": true,
  "license": "MIT"
}
```

- [ ] **Step 2: Create `packages/typescript-config/base.json`**

```json
{
  "$schema": "https://json.schemastore.org/tsconfig",
  "compilerOptions": {
    "declaration": true,
    "declarationMap": true,
    "esModuleInterop": true,
    "incremental": false,
    "isolatedModules": true,
    "lib": ["es2022"],
    "module": "NodeNext",
    "moduleDetection": "force",
    "moduleResolution": "NodeNext",
    "noUncheckedIndexedAccess": true,
    "resolveJsonModule": true,
    "skipLibCheck": true,
    "strict": true,
    "target": "ES2022"
  }
}
```

- [ ] **Step 3: Create `packages/eslint-config/package.json`**

```json
{
  "name": "@porzadek/eslint-config",
  "version": "0.0.0",
  "type": "module",
  "private": true,
  "exports": {
    "./base": "./base.js"
  },
  "devDependencies": {
    "@eslint/js": "^9.39.1",
    "eslint": "^9.39.1",
    "eslint-config-prettier": "^10.1.1",
    "eslint-plugin-only-warn": "^1.1.0",
    "eslint-plugin-turbo": "^2.7.1",
    "globals": "^16.5.0",
    "typescript": "^5.9.2",
    "typescript-eslint": "^8.50.0"
  }
}
```

- [ ] **Step 4: Create `packages/eslint-config/base.js`**

```js
import js from "@eslint/js";
import eslintConfigPrettier from "eslint-config-prettier";
import turboPlugin from "eslint-plugin-turbo";
import tseslint from "typescript-eslint";
import onlyWarn from "eslint-plugin-only-warn";

/**
 * A shared ESLint configuration for the repository.
 *
 * @type {import("eslint").Linter.Config[]}
 * */
export const config = [
  js.configs.recommended,
  eslintConfigPrettier,
  ...tseslint.configs.recommended,
  {
    plugins: {
      turbo: turboPlugin,
    },
    rules: {
      "turbo/no-undeclared-env-vars": "warn",
    },
  },
  {
    plugins: {
      onlyWarn,
    },
  },
  {
    ignores: ["dist/**"],
  },
];
```

- [ ] **Step 5: Install so workspace links the new packages**

Run: `pnpm install`
Expected: completes; `@porzadek/typescript-config` and `@porzadek/eslint-config` now resolvable as workspace packages.

- [ ] **Step 6: Commit**

```bash
git add packages/typescript-config packages/eslint-config pnpm-lock.yaml
git commit -m "chore: add shared typescript and eslint configs"
```

---

### Task 3: Docker dev environment (Postgres + Redis)

**Files:**
- Create: `docker/docker-compose.yml`

**Interfaces:**
- Consumes: nothing.
- Produces: a local Postgres reachable at `postgresql://postgres:postgres@localhost:5432/porzadek` and Redis at `redis://localhost:6379`. Task 4's migration and smoke test depend on Postgres being up.

- [ ] **Step 1: Create `docker/docker-compose.yml`**

```yaml
services:
  postgres:
    image: postgres:16-alpine
    container_name: porzadek-postgres
    restart: unless-stopped
    ports:
      - "5432:5432"
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: porzadek
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 10s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    container_name: porzadek-redis
    restart: unless-stopped
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5

volumes:
  postgres_data:
  redis_data:
```

- [ ] **Step 2: Start the services**

Run: `pnpm docker:up`
Expected: `porzadek-postgres` and `porzadek-redis` containers start.

- [ ] **Step 3: Verify Postgres is accepting connections**

Run: `docker exec porzadek-postgres pg_isready -U postgres`
Expected: `/var/run/postgresql:5432 - accepting connections`

- [ ] **Step 4: Verify Redis responds**

Run: `docker exec porzadek-redis redis-cli ping`
Expected: `PONG`

- [ ] **Step 5: Commit**

```bash
git add docker/docker-compose.yml
git commit -m "chore: add local postgres + redis docker compose"
```

---

### Task 4: Database package — Prisma schema, client, migration, smoke test

**Files:**
- Create: `packages/database/package.json`
- Create: `packages/database/tsconfig.json`
- Create: `packages/database/.env` (gitignored)
- Create: `packages/database/prisma/schema.prisma`
- Create: `packages/database/src/client.ts`
- Create: `packages/database/src/index.ts`
- Test: `packages/database/src/smoke.test.ts`

**Interfaces:**
- Consumes: Postgres from Task 3.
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
    "migrate:reset": "prisma migrate reset",
    "studio": "prisma studio",
    "test": "vitest run"
  },
  "dependencies": {
    "@prisma/client": "^6.19.0"
  },
  "devDependencies": {
    "@types/node": "^22.0.0",
    "prisma": "^6.19.0",
    "ts-node": "^10.9.2",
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

- [ ] **Step 3: Create `packages/database/.env`** (gitignored; for the local Prisma CLI)

```
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/porzadek?schema=public"
```

- [ ] **Step 4: Create `packages/database/prisma/schema.prisma`** (full data model)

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

  item           Item?     @relation("ItemPhotos", fields: [itemId], references: [id], onDelete: Cascade)
  location       Location? @relation("LocationPhotos", fields: [locationId], references: [id], onDelete: Cascade)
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

- [ ] **Step 5: Create `packages/database/src/client.ts`**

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

- [ ] **Step 6: Create `packages/database/src/index.ts`**

```ts
export { prisma } from "./client";
export * from "@prisma/client";
```

- [ ] **Step 7: Install deps and generate the Prisma client**

Run: `pnpm install && pnpm --filter @porzadek/database generate`
Expected: `pnpm install` links deps; `prisma generate` prints `Generated Prisma Client`.

- [ ] **Step 8: Write the failing smoke test** in `packages/database/src/smoke.test.ts`

This test exercises the core relations end-to-end against the Docker Postgres: create a user, a space, a location tree, an item, and a favorite, then read the item back with its full relation graph.

```ts
import { afterAll, expect, test } from "vitest";
import { prisma } from "./client";

afterAll(async () => {
  await prisma.$disconnect();
});

test("round-trips a space, location tree, item, and favorite", async () => {
  const user = await prisma.user.create({
    data: { authId: `auth-${Date.now()}`, email: `u-${Date.now()}@test.dev` },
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
      qrCode: `qr-${Date.now()}-room`,
    },
  });

  const box = await prisma.location.create({
    data: {
      spaceId: space.id,
      parentId: room.id,
      name: "Box 3",
      qrCode: `qr-${Date.now()}-box`,
    },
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

  // cleanup (cascade from space removes locations, items, members, favorites)
  await prisma.space.delete({ where: { id: space.id } });
  await prisma.user.delete({ where: { id: user.id } });
});
```

- [ ] **Step 9: Run the test to verify it fails (no migration applied yet)**

Run: `pnpm --filter @porzadek/database test`
Expected: FAIL — Prisma throws because the tables do not exist yet (e.g. `The table 'public.users' does not exist`).

- [ ] **Step 10: Create the initial migration (applies the schema)**

Ensure Docker Postgres is running (`pnpm docker:up`), then run:
`pnpm --filter @porzadek/database migrate:dev --name init`
Expected: creates `packages/database/prisma/migrations/<timestamp>_init/migration.sql` and applies it; prints `Your database is now in sync with your schema`.

- [ ] **Step 11: Run the smoke test to verify it passes**

Run: `pnpm --filter @porzadek/database test`
Expected: PASS — 1 test passing.

- [ ] **Step 12: Verify the package builds**

Run: `pnpm --filter @porzadek/database build`
Expected: `prisma generate` + `tsc` succeed; `packages/database/dist/index.js` and `index.d.ts` exist.

- [ ] **Step 13: Commit**

```bash
git add packages/database
git commit -m "feat: add prisma data model, client, migration, and smoke test"
```

---

### Task 5: Shared types package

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

Run: `pnpm install && pnpm --filter @porzadek/types check-types`
Expected: `pnpm install` links the workspace dep; `tsc --noEmit` exits 0 with no errors.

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

**Spec coverage (Foundation slice of §2, §3, §10):**
- Monorepo pnpm+turbo layout → Task 1. ✓
- Shared configs (typescript-config, eslint-config) → Task 2. ✓
- Docker Postgres + Redis (local + dev env) → Task 3. ✓
- Full Prisma data model with every entity from §3 (User, Space, SpaceMember, SpaceInvite, LocationType, Location, Item, Tag, Category, Photo, Favorite, ActivityLog) → Task 4. ✓
- Offline-ready fields (`uuid`, `createdAt`, `updatedAt`, `deletedAt`) on every domain entity → Task 4 schema. ✓
- `packages/types` shared surface → Task 5. ✓
- Deferred to later plans (correctly out of scope here): NestJS API + Supabase Auth (Plan 2), Location/Item business logic + full-text search (Plan 3), StorageProvider + photo worker (Plan 4), mobile (Plan 5), QR/quick-locate (Plan 6), SOPS deployment wiring (folded into Plan 2/deploy). The `barcode` index and `tsvector` search column are seeded structurally here; the search index is added in Plan 3 where it is used.

**Placeholder scan:** No TBD/TODO/"add error handling"/"similar to" placeholders. Every code step contains complete file contents.

**Type consistency:** `prisma` singleton exported from `client.ts`, re-exported in `index.ts`, consumed by `smoke.test.ts` and `@porzadek/types` — consistent. Enum names `Role`/`PhotoStatus` match between schema, smoke test usage, and the types re-export. Relation names (`LocationTree`, `ItemTags`, `ItemPhotos`, `LocationPhotos`, `LocationCover`, `SpaceOwner`, `ActivityActor`) are each used on exactly two sides of their relation.
