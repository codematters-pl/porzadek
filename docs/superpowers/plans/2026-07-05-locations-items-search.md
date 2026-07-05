# Porządek Locations + Items + Search Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the core domain API on top of API-core: user-defined location types, a nestable location tree with QR slugs, items (basic + advanced fields, tags, categories), and full-text search that returns each item with its full location path.

**Architecture:** Extend the NestJS `apps/api` following the same patterns as the spaces module (feature folders, DTOs with `@ApiProperty`, `SpaceGuard` + `@SpaceRoles`, service-level `spaceId` scoping, soft-delete). All space-scoped resources live under `/api/v1/spaces/:spaceId/...` guarded by `SpaceGuard`. Full-text search uses a Postgres generated `tsvector` column + GIN index (added by a manual migration in `@porzadek/database`), queried via `$queryRaw` for the text match; structural filters (location subtree, tag, category) run through Prisma. Location path (breadcrumb) and subtree are computed in-memory from the space's location set (spaces are small).

**Tech Stack:** NestJS 11, Prisma 6 (Postgres tsvector/GIN), Vitest 2 + Testcontainers, class-validator, @nestjs/swagger.

## Global Constraints

- All identifiers/ENV names in **English**. Package scope `@porzadek/*`.
- Every space-scoped write is guarded by `SpaceGuard`; mutations require `@SpaceRoles("owner","editor")`, reads require membership (any role). Deletions of structural entities: `owner`+`editor` may delete (they are content, not the space).
- Soft-delete via `deletedAt` on all domain entities; every query filters `deletedAt: null`.
- Roles: `owner|editor|viewer` (`@porzadek/database` `Role`).
- DB-backed tests use ephemeral Testcontainers Postgres + `prisma migrate deploy`; pure logic uses mocked `PrismaService` (`vi.fn()`).
- Item advanced fields are optional; the API accepts them but does not require them.
- QR slug is unique per `Location.qrCode` (already `@unique` in the schema).

## File Structure

```
packages/database/
├── prisma/schema.prisma                         # + Item.searchVector Unsupported("tsvector")?
└── prisma/migrations/0002_item_search_vector/
    └── migration.sql                            # generated tsvector column + GIN index (manual)

apps/api/src/
├── common/slug/
│   ├── qr-slug.ts                               # generateQrSlug()
│   └── qr-slug.spec.ts
├── location-types/
│   ├── location-types.module.ts
│   ├── dto/{create-location-type.dto.ts,update-location-type.dto.ts,index.ts}
│   ├── location-types.service.ts (+ .spec.ts)
│   └── location-types.controller.ts
├── locations/
│   ├── locations.module.ts
│   ├── dto/{create-location.dto.ts,update-location.dto.ts,index.ts}
│   ├── locations.service.ts (+ .spec.ts)        # CRUD + getPath + getSubtreeIds
│   └── locations.controller.ts                  # incl. GET by qrCode
├── taxonomy/
│   ├── taxonomy.module.ts
│   ├── dto/{create-tag.dto.ts,create-category.dto.ts,index.ts}
│   ├── tags.service.ts (+ .spec.ts)
│   ├── tags.controller.ts
│   ├── categories.service.ts (+ .spec.ts)
│   └── categories.controller.ts
├── items/
│   ├── items.module.ts
│   ├── dto/{create-item.dto.ts,update-item.dto.ts,index.ts}
│   ├── items.service.ts (+ .spec.ts)
│   └── items.controller.ts                      # CRUD + find-by-barcode
└── search/
    ├── search.module.ts
    ├── dto/search-query.dto.ts
    ├── search.service.ts (+ .spec.ts)
    └── search.controller.ts
test/
└── domain.e2e-spec.ts                           # location tree → item → search e2e
```

All feature modules are imported into `app.module.ts`.

---

### Task 1: QR slug helper + LocationType module

**Files:**
- Create: `apps/api/src/common/slug/qr-slug.ts` (+ `qr-slug.spec.ts`)
- Create: `apps/api/src/location-types/dto/create-location-type.dto.ts`, `update-location-type.dto.ts`, `index.ts`
- Create: `apps/api/src/location-types/location-types.service.ts` (+ `.spec.ts`)
- Create: `apps/api/src/location-types/location-types.controller.ts`, `location-types.module.ts`
- Modify: `apps/api/src/app.module.ts`

**Interfaces:**
- Produces: `generateQrSlug(): string` (URL-safe, ~11 chars). `LocationTypesService.{create,list,update,remove}` scoped to a space. Routes `/api/v1/spaces/:spaceId/location-types`.

- [ ] **Step 1: Write the failing qr-slug test** `apps/api/src/common/slug/qr-slug.spec.ts`

```ts
import { generateQrSlug } from "./qr-slug";

describe("generateQrSlug", () => {
  it("produces URL-safe unique slugs", () => {
    const a = generateQrSlug();
    expect(a).toMatch(/^[A-Za-z0-9_-]{8,}$/);
    expect(generateQrSlug()).not.toBe(a);
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @porzadek/api test src/common/slug/qr-slug.spec.ts`
Expected: FAIL — cannot find `./qr-slug`.

- [ ] **Step 3: Create `apps/api/src/common/slug/qr-slug.ts`**

```ts
import { randomBytes } from "node:crypto";

/** Short URL-safe slug for a location QR code (printed on labels). */
export function generateQrSlug(): string {
  return randomBytes(8).toString("base64url");
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter @porzadek/api test src/common/slug/qr-slug.spec.ts`
Expected: PASS.

- [ ] **Step 5: Create the LocationType DTOs**

`create-location-type.dto.ts`:

```ts
import { ApiProperty } from "@nestjs/swagger";
import { IsOptional, IsString, MaxLength, MinLength } from "class-validator";

export class CreateLocationTypeDto {
  @ApiProperty({ example: "Pudełko" })
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  name: string;

  @ApiProperty({ required: false, example: "box" })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  icon?: string;
}
```

`update-location-type.dto.ts`:

```ts
import { PartialType } from "@nestjs/swagger";
import { CreateLocationTypeDto } from "./create-location-type.dto";

export class UpdateLocationTypeDto extends PartialType(CreateLocationTypeDto) {}
```

`index.ts`:

```ts
export { CreateLocationTypeDto } from "./create-location-type.dto";
export { UpdateLocationTypeDto } from "./update-location-type.dto";
```

- [ ] **Step 6: Write the failing service test** `apps/api/src/location-types/location-types.service.spec.ts`

```ts
import { NotFoundException } from "@nestjs/common";
import type { PrismaService } from "../database/prisma.service";
import { LocationTypesService } from "./location-types.service";

describe("LocationTypesService", () => {
  it("creates a location type scoped to the space", async () => {
    const prisma = {
      locationType: { create: vi.fn().mockResolvedValue({ id: "lt1", name: "Pudełko" }) },
    } as unknown as PrismaService;
    const service = new LocationTypesService(prisma);
    const result = await service.create("s1", { name: "Pudełko" });
    expect(result).toEqual({ id: "lt1", name: "Pudełko" });
    expect(prisma.locationType.create).toHaveBeenCalledWith({
      data: { spaceId: "s1", name: "Pudełko", icon: null },
    });
  });

  it("lists non-deleted types of a space ordered by name", async () => {
    const prisma = {
      locationType: { findMany: vi.fn().mockResolvedValue([{ id: "lt1" }]) },
    } as unknown as PrismaService;
    const service = new LocationTypesService(prisma);
    expect(await service.list("s1")).toEqual([{ id: "lt1" }]);
    expect(prisma.locationType.findMany).toHaveBeenCalledWith({
      where: { spaceId: "s1", deletedAt: null },
      orderBy: { name: "asc" },
    });
  });

  it("throws NotFound when updating a type from another space", async () => {
    const prisma = {
      locationType: { findFirst: vi.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    const service = new LocationTypesService(prisma);
    await expect(service.update("s1", "lt1", { name: "x" })).rejects.toBeInstanceOf(NotFoundException);
  });
});
```

- [ ] **Step 7: Run to verify it fails**

Run: `pnpm --filter @porzadek/api test src/location-types/location-types.service.spec.ts`
Expected: FAIL — cannot find `./location-types.service`.

- [ ] **Step 8: Create `apps/api/src/location-types/location-types.service.ts`**

```ts
import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";
import type { CreateLocationTypeDto, UpdateLocationTypeDto } from "./dto";

@Injectable()
export class LocationTypesService {
  constructor(private readonly prisma: PrismaService) {}

  create(spaceId: string, dto: CreateLocationTypeDto) {
    return this.prisma.locationType.create({
      data: { spaceId, name: dto.name, icon: dto.icon ?? null },
    });
  }

  list(spaceId: string) {
    return this.prisma.locationType.findMany({
      where: { spaceId, deletedAt: null },
      orderBy: { name: "asc" },
    });
  }

  private async findOwned(spaceId: string, id: string) {
    const found = await this.prisma.locationType.findFirst({
      where: { id, spaceId, deletedAt: null },
    });
    if (!found) throw new NotFoundException("Location type not found");
    return found;
  }

  async update(spaceId: string, id: string, dto: UpdateLocationTypeDto) {
    await this.findOwned(spaceId, id);
    return this.prisma.locationType.update({
      where: { id },
      data: { name: dto.name, icon: dto.icon },
    });
  }

  async remove(spaceId: string, id: string) {
    await this.findOwned(spaceId, id);
    return this.prisma.locationType.update({ where: { id }, data: { deletedAt: new Date() } });
  }
}
```

- [ ] **Step 9: Run to verify it passes**

Run: `pnpm --filter @porzadek/api test src/location-types/location-types.service.spec.ts`
Expected: PASS — 3 tests.

- [ ] **Step 10: Create `apps/api/src/location-types/location-types.controller.ts`**

```ts
import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { SpaceGuard } from "../spaces/guards/space.guard";
import { SpaceRoles } from "../spaces/decorators";
import { LocationTypesService } from "./location-types.service";
import { CreateLocationTypeDto, UpdateLocationTypeDto } from "./dto";

@ApiTags("location-types")
@ApiBearerAuth()
@UseGuards(SpaceGuard)
@Controller({ path: "spaces/:spaceId/location-types", version: "1" })
export class LocationTypesController {
  constructor(private readonly service: LocationTypesService) {}

  @Get()
  @ApiOperation({ summary: "List a space's location types" })
  list(@Param("spaceId") spaceId: string) {
    return this.service.list(spaceId);
  }

  @Post()
  @SpaceRoles("owner", "editor")
  @ApiOperation({ summary: "Create a location type" })
  create(@Param("spaceId") spaceId: string, @Body() dto: CreateLocationTypeDto) {
    return this.service.create(spaceId, dto);
  }

  @Patch(":id")
  @SpaceRoles("owner", "editor")
  @ApiOperation({ summary: "Update a location type" })
  update(@Param("spaceId") spaceId: string, @Param("id") id: string, @Body() dto: UpdateLocationTypeDto) {
    return this.service.update(spaceId, id, dto);
  }

  @Delete(":id")
  @SpaceRoles("owner", "editor")
  @ApiOperation({ summary: "Delete a location type" })
  remove(@Param("spaceId") spaceId: string, @Param("id") id: string) {
    return this.service.remove(spaceId, id);
  }
}
```

- [ ] **Step 11: Create `apps/api/src/location-types/location-types.module.ts`**

```ts
import { Module } from "@nestjs/common";
import { LocationTypesService } from "./location-types.service";
import { LocationTypesController } from "./location-types.controller";

@Module({
  controllers: [LocationTypesController],
  providers: [LocationTypesService],
  exports: [LocationTypesService],
})
export class LocationTypesModule {}
```

- [ ] **Step 12: Register `LocationTypesModule` in `app.module.ts`**

Import it and add to the `imports` array.

> `SpaceGuard` is provided by `SpacesModule`. Because guards referenced via `@UseGuards(SpaceGuard)` are instantiated by Nest per-route using the DI container, `SpaceGuard` must be resolvable. It is declared in `SpacesModule.providers` but not exported. To use it in other modules' controllers, add `SpaceGuard` to `SpacesModule`'s `exports`, and import `SpacesModule` into each feature module. Do this now: add `SpaceGuard` to `exports` in `apps/api/src/spaces/spaces.module.ts`, and `imports: [SpacesModule]` in `LocationTypesModule`.

- [ ] **Step 13: Full suite + build**

Run: `pnpm --filter @porzadek/api test && pnpm --filter @porzadek/api build`
Expected: all pass; build clean.

- [ ] **Step 14: Commit**

```bash
git add apps/api
git commit -m "feat(api): add qr-slug helper and location-types module"
```

---

### Task 2: Locations module (tree + qr + path/subtree)

**Files:**
- Create: `apps/api/src/locations/dto/create-location.dto.ts`, `update-location.dto.ts`, `index.ts`
- Create: `apps/api/src/locations/locations.service.ts` (+ `.spec.ts`)
- Create: `apps/api/src/locations/locations.controller.ts`, `locations.module.ts`
- Modify: `apps/api/src/app.module.ts`

**Interfaces:**
- Consumes: `PrismaService`, `generateQrSlug`.
- Produces:
  - `LocationsService.create/list/findOne/update/remove` (space-scoped, soft-delete). `create` assigns a unique `qrCode` via `generateQrSlug` and validates `parentId`/`locationTypeId` belong to the space.
  - `LocationsService.getSpaceLocations(spaceId)` → all non-deleted `{ id, name, parentId }`.
  - `LocationsService.getPath(spaceId, locationId)` → ordered ancestors+self `Array<{ id; name }>` (root → leaf), computed in-memory.
  - `LocationsService.getSubtreeIds(spaceId, rootId)` → `string[]` (root + all descendants), computed in-memory.
  - `LocationsService.findByQrCode(qrCode)` → location + path (for scanning).
  - Routes `/api/v1/spaces/:spaceId/locations` and `GET /api/v1/locations/by-qr/:qrCode`.

- [ ] **Step 1: Create the Location DTOs**

`create-location.dto.ts`:

```ts
import { ApiProperty } from "@nestjs/swagger";
import { IsOptional, IsString, IsUUID, MaxLength, MinLength } from "class-validator";

export class CreateLocationDto {
  @ApiProperty({ example: "Garaż" })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name: string;

  @ApiProperty({ required: false, description: "Parent location id (null for a root)" })
  @IsOptional()
  @IsUUID()
  parentId?: string;

  @ApiProperty({ required: false, description: "Location type id" })
  @IsOptional()
  @IsUUID()
  locationTypeId?: string;
}
```

`update-location.dto.ts`:

```ts
import { PartialType } from "@nestjs/swagger";
import { CreateLocationDto } from "./create-location.dto";

export class UpdateLocationDto extends PartialType(CreateLocationDto) {}
```

`index.ts`:

```ts
export { CreateLocationDto } from "./create-location.dto";
export { UpdateLocationDto } from "./update-location.dto";
```

- [ ] **Step 2: Write the failing service test** `apps/api/src/locations/locations.service.spec.ts`

```ts
import { BadRequestException, NotFoundException } from "@nestjs/common";
import type { PrismaService } from "../database/prisma.service";
import { LocationsService } from "./locations.service";

describe("LocationsService", () => {
  it("creates a root location with a generated qrCode", async () => {
    const prisma = {
      location: {
        create: vi.fn().mockResolvedValue({ id: "l1", name: "Garaż", qrCode: "abc" }),
      },
    } as unknown as PrismaService;
    const service = new LocationsService(prisma);
    const result = await service.create("s1", { name: "Garaż" });
    expect(result.name).toBe("Garaż");
    const arg = (prisma.location.create as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(arg.data.spaceId).toBe("s1");
    expect(arg.data.parentId).toBeNull();
    expect(typeof arg.data.qrCode).toBe("string");
    expect(arg.data.qrCode.length).toBeGreaterThan(0);
  });

  it("rejects a parentId that is not in the same space", async () => {
    const prisma = {
      location: { findFirst: vi.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    const service = new LocationsService(prisma);
    await expect(
      service.create("s1", { name: "Półka", parentId: "00000000-0000-0000-0000-000000000000" }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("builds a root→leaf path from an in-memory location set", () => {
    const service = new LocationsService({} as unknown as PrismaService);
    const rows = [
      { id: "a", name: "Dom", parentId: null },
      { id: "b", name: "Garaż", parentId: "a" },
      { id: "c", name: "Regał", parentId: "b" },
    ];
    expect(service.buildPath(rows, "c")).toEqual([
      { id: "a", name: "Dom" },
      { id: "b", name: "Garaż" },
      { id: "c", name: "Regał" },
    ]);
  });

  it("collects a subtree (root + descendants) from an in-memory set", () => {
    const service = new LocationsService({} as unknown as PrismaService);
    const rows = [
      { id: "a", name: "Dom", parentId: null },
      { id: "b", name: "Garaż", parentId: "a" },
      { id: "c", name: "Regał", parentId: "b" },
      { id: "d", name: "Kuchnia", parentId: "a" },
    ];
    expect(service.buildSubtreeIds(rows, "a").sort()).toEqual(["a", "b", "c", "d"]);
    expect(service.buildSubtreeIds(rows, "b").sort()).toEqual(["b", "c"]);
  });

  it("throws NotFound for an unknown qrCode", async () => {
    const prisma = {
      location: { findFirst: vi.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    const service = new LocationsService(prisma);
    await expect(service.findByQrCode("nope")).rejects.toBeInstanceOf(NotFoundException);
  });
});
```

- [ ] **Step 3: Run to verify it fails**

Run: `pnpm --filter @porzadek/api test src/locations/locations.service.spec.ts`
Expected: FAIL — cannot find `./locations.service`.

- [ ] **Step 4: Create `apps/api/src/locations/locations.service.ts`**

```ts
import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";
import { generateQrSlug } from "../common/slug/qr-slug";
import type { CreateLocationDto, UpdateLocationDto } from "./dto";

type LocationRow = { id: string; name: string; parentId: string | null };
export type PathEntry = { id: string; name: string };

@Injectable()
export class LocationsService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertInSpace(spaceId: string, id: string, message: string) {
    const found = await this.prisma.location.findFirst({ where: { id, spaceId, deletedAt: null } });
    if (!found) throw new BadRequestException(message);
    return found;
  }

  async create(spaceId: string, dto: CreateLocationDto) {
    if (dto.parentId) await this.assertInSpace(spaceId, dto.parentId, "Parent location not in this space");
    if (dto.locationTypeId) {
      const lt = await this.prisma.locationType.findFirst({
        where: { id: dto.locationTypeId, spaceId, deletedAt: null },
      });
      if (!lt) throw new BadRequestException("Location type not in this space");
    }
    return this.prisma.location.create({
      data: {
        spaceId,
        name: dto.name,
        parentId: dto.parentId ?? null,
        locationTypeId: dto.locationTypeId ?? null,
        qrCode: generateQrSlug(),
      },
    });
  }

  getSpaceLocations(spaceId: string): Promise<LocationRow[]> {
    return this.prisma.location.findMany({
      where: { spaceId, deletedAt: null },
      select: { id: true, name: true, parentId: true },
    });
  }

  async list(spaceId: string, parentId?: string) {
    return this.prisma.location.findMany({
      where: { spaceId, deletedAt: null, parentId: parentId ?? null },
      orderBy: { name: "asc" },
    });
  }

  async findOne(spaceId: string, id: string) {
    const location = await this.prisma.location.findFirst({
      where: { id, spaceId, deletedAt: null },
    });
    if (!location) throw new NotFoundException("Location not found");
    const rows = await this.getSpaceLocations(spaceId);
    return { ...location, path: this.buildPath(rows, id) };
  }

  async update(spaceId: string, id: string, dto: UpdateLocationDto) {
    await this.findOne(spaceId, id);
    if (dto.parentId) {
      if (dto.parentId === id) throw new BadRequestException("A location cannot be its own parent");
      await this.assertInSpace(spaceId, dto.parentId, "Parent location not in this space");
      const rows = await this.getSpaceLocations(spaceId);
      if (this.buildSubtreeIds(rows, id).includes(dto.parentId)) {
        throw new BadRequestException("Cannot move a location under its own descendant");
      }
    }
    return this.prisma.location.update({
      where: { id },
      data: { name: dto.name, parentId: dto.parentId, locationTypeId: dto.locationTypeId },
    });
  }

  async remove(spaceId: string, id: string) {
    await this.findOne(spaceId, id);
    return this.prisma.location.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async findByQrCode(qrCode: string) {
    const location = await this.prisma.location.findFirst({ where: { qrCode, deletedAt: null } });
    if (!location) throw new NotFoundException("Location not found");
    const rows = await this.getSpaceLocations(location.spaceId);
    return { ...location, path: this.buildPath(rows, location.id) };
  }

  async getSubtreeIds(spaceId: string, rootId: string): Promise<string[]> {
    const rows = await this.getSpaceLocations(spaceId);
    return this.buildSubtreeIds(rows, rootId);
  }

  /** root→leaf ancestors + self. */
  buildPath(rows: LocationRow[], id: string): PathEntry[] {
    const byId = new Map(rows.map((r) => [r.id, r]));
    const path: PathEntry[] = [];
    let current = byId.get(id);
    const seen = new Set<string>();
    while (current && !seen.has(current.id)) {
      seen.add(current.id);
      path.unshift({ id: current.id, name: current.name });
      current = current.parentId ? byId.get(current.parentId) : undefined;
    }
    return path;
  }

  /** root id + all descendant ids. */
  buildSubtreeIds(rows: LocationRow[], rootId: string): string[] {
    const childrenByParent = new Map<string, string[]>();
    for (const r of rows) {
      if (r.parentId) {
        const list = childrenByParent.get(r.parentId) ?? [];
        list.push(r.id);
        childrenByParent.set(r.parentId, list);
      }
    }
    const out: string[] = [];
    const stack = [rootId];
    const seen = new Set<string>();
    while (stack.length) {
      const id = stack.pop() as string;
      if (seen.has(id)) continue;
      seen.add(id);
      out.push(id);
      for (const child of childrenByParent.get(id) ?? []) stack.push(child);
    }
    return out;
  }
}
```

- [ ] **Step 5: Run to verify it passes**

Run: `pnpm --filter @porzadek/api test src/locations/locations.service.spec.ts`
Expected: PASS — 5 tests.

- [ ] **Step 6: Create `apps/api/src/locations/locations.controller.ts`**

```ts
import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from "@nestjs/swagger";
import { Public } from "../identity/decorators";
import { SpaceGuard } from "../spaces/guards/space.guard";
import { SpaceRoles } from "../spaces/decorators";
import { LocationsService } from "./locations.service";
import { CreateLocationDto, UpdateLocationDto } from "./dto";

@ApiTags("locations")
@ApiBearerAuth()
@Controller({ version: "1" })
export class LocationsController {
  constructor(private readonly service: LocationsService) {}

  @Get("spaces/:spaceId/locations")
  @UseGuards(SpaceGuard)
  @ApiQuery({ name: "parentId", required: false })
  @ApiOperation({ summary: "List locations at a level (parentId omitted = roots)" })
  list(@Param("spaceId") spaceId: string, @Query("parentId") parentId?: string) {
    return this.service.list(spaceId, parentId);
  }

  @Get("spaces/:spaceId/locations/:id")
  @UseGuards(SpaceGuard)
  @ApiOperation({ summary: "Get a location with its full path" })
  findOne(@Param("spaceId") spaceId: string, @Param("id") id: string) {
    return this.service.findOne(spaceId, id);
  }

  @Post("spaces/:spaceId/locations")
  @UseGuards(SpaceGuard)
  @SpaceRoles("owner", "editor")
  @ApiOperation({ summary: "Create a location (auto-assigns a QR slug)" })
  create(@Param("spaceId") spaceId: string, @Body() dto: CreateLocationDto) {
    return this.service.create(spaceId, dto);
  }

  @Patch("spaces/:spaceId/locations/:id")
  @UseGuards(SpaceGuard)
  @SpaceRoles("owner", "editor")
  @ApiOperation({ summary: "Update or move a location" })
  update(@Param("spaceId") spaceId: string, @Param("id") id: string, @Body() dto: UpdateLocationDto) {
    return this.service.update(spaceId, id, dto);
  }

  @Delete("spaces/:spaceId/locations/:id")
  @UseGuards(SpaceGuard)
  @SpaceRoles("owner", "editor")
  @ApiOperation({ summary: "Soft-delete a location" })
  remove(@Param("spaceId") spaceId: string, @Param("id") id: string) {
    return this.service.remove(spaceId, id);
  }

  @Get("locations/by-qr/:qrCode")
  @ApiOperation({ summary: "Resolve a scanned QR to its location + path" })
  byQr(@Param("qrCode") qrCode: string) {
    return this.service.findByQrCode(qrCode);
  }
}
```

> Note on `by-qr` auth: it is behind the global `AuthGuard` (any authenticated user). `findByQrCode` does not itself check membership — a follow-up (Plan 6, "move here"/scan flows) should verify the caller belongs to the resolved `spaceId` before exposing contents. For this task, returning the location header + path to any authenticated user is acceptable; note it as a known follow-up. Do NOT mark it `@Public()`.

- [ ] **Step 7: Create `apps/api/src/locations/locations.module.ts`**

```ts
import { Module } from "@nestjs/common";
import { SpacesModule } from "../spaces/spaces.module";
import { LocationsService } from "./locations.service";
import { LocationsController } from "./locations.controller";

@Module({
  imports: [SpacesModule],
  controllers: [LocationsController],
  providers: [LocationsService],
  exports: [LocationsService],
})
export class LocationsModule {}
```

- [ ] **Step 8: Register `LocationsModule` in `app.module.ts`** (add import + to `imports`).

- [ ] **Step 9: Full suite + build**

Run: `pnpm --filter @porzadek/api test && pnpm --filter @porzadek/api build`
Expected: all pass; build clean.

- [ ] **Step 10: Commit**

```bash
git add apps/api
git commit -m "feat(api): add locations module with tree, qr slugs, path and subtree helpers"
```

---

### Task 3: Tags & Categories (taxonomy) module

**Files:**
- Create: `apps/api/src/taxonomy/dto/create-tag.dto.ts`, `create-category.dto.ts`, `index.ts`
- Create: `apps/api/src/taxonomy/tags.service.ts` (+ `.spec.ts`), `tags.controller.ts`
- Create: `apps/api/src/taxonomy/categories.service.ts` (+ `.spec.ts`), `categories.controller.ts`
- Create: `apps/api/src/taxonomy/taxonomy.module.ts`
- Modify: `apps/api/src/app.module.ts`

**Interfaces:**
- Produces: `TagsService.{list,create,remove}` and `CategoriesService.{list,create,remove}`, both space-scoped with a unique `(spaceId, name)`. Routes `/api/v1/spaces/:spaceId/tags` and `/categories`.

- [ ] **Step 1: Create the DTOs**

`create-tag.dto.ts`:

```ts
import { ApiProperty } from "@nestjs/swagger";
import { IsString, MaxLength, MinLength } from "class-validator";

export class CreateTagDto {
  @ApiProperty({ example: "narzędzia" })
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  name: string;
}
```

`create-category.dto.ts`:

```ts
import { ApiProperty } from "@nestjs/swagger";
import { IsString, MaxLength, MinLength } from "class-validator";

export class CreateCategoryDto {
  @ApiProperty({ example: "Elektronika" })
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  name: string;
}
```

`index.ts`:

```ts
export { CreateTagDto } from "./create-tag.dto";
export { CreateCategoryDto } from "./create-category.dto";
```

- [ ] **Step 2: Write the failing tags service test** `apps/api/src/taxonomy/tags.service.spec.ts`

```ts
import { ConflictException } from "@nestjs/common";
import type { PrismaService } from "../database/prisma.service";
import { TagsService } from "./tags.service";

describe("TagsService", () => {
  it("lists non-deleted tags ordered by name", async () => {
    const prisma = {
      tag: { findMany: vi.fn().mockResolvedValue([{ id: "t1" }]) },
    } as unknown as PrismaService;
    const service = new TagsService(prisma);
    expect(await service.list("s1")).toEqual([{ id: "t1" }]);
    expect(prisma.tag.findMany).toHaveBeenCalledWith({
      where: { spaceId: "s1", deletedAt: null },
      orderBy: { name: "asc" },
    });
  });

  it("maps a unique-constraint violation to ConflictException", async () => {
    const err = Object.assign(new Error("unique"), { code: "P2002" });
    const prisma = {
      tag: { create: vi.fn().mockRejectedValue(err) },
    } as unknown as PrismaService;
    const service = new TagsService(prisma);
    await expect(service.create("s1", { name: "dup" })).rejects.toBeInstanceOf(ConflictException);
  });
});
```

- [ ] **Step 3: Run to verify it fails**

Run: `pnpm --filter @porzadek/api test src/taxonomy/tags.service.spec.ts`
Expected: FAIL — cannot find `./tags.service`.

- [ ] **Step 4: Create `apps/api/src/taxonomy/tags.service.ts`**

```ts
import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";
import type { CreateTagDto } from "./dto";

@Injectable()
export class TagsService {
  constructor(private readonly prisma: PrismaService) {}

  list(spaceId: string) {
    return this.prisma.tag.findMany({
      where: { spaceId, deletedAt: null },
      orderBy: { name: "asc" },
    });
  }

  async create(spaceId: string, dto: CreateTagDto) {
    try {
      return await this.prisma.tag.create({ data: { spaceId, name: dto.name } });
    } catch (err) {
      if ((err as { code?: string }).code === "P2002") {
        throw new ConflictException("Tag with this name already exists");
      }
      throw err;
    }
  }

  async remove(spaceId: string, id: string) {
    const found = await this.prisma.tag.findFirst({ where: { id, spaceId, deletedAt: null } });
    if (!found) throw new NotFoundException("Tag not found");
    return this.prisma.tag.update({ where: { id }, data: { deletedAt: new Date() } });
  }
}
```

- [ ] **Step 5: Run to verify it passes**

Run: `pnpm --filter @porzadek/api test src/taxonomy/tags.service.spec.ts`
Expected: PASS — 2 tests.

- [ ] **Step 6: Write the failing categories service test** `apps/api/src/taxonomy/categories.service.spec.ts`

```ts
import { ConflictException } from "@nestjs/common";
import type { PrismaService } from "../database/prisma.service";
import { CategoriesService } from "./categories.service";

describe("CategoriesService", () => {
  it("lists non-deleted categories ordered by name", async () => {
    const prisma = {
      category: { findMany: vi.fn().mockResolvedValue([{ id: "c1" }]) },
    } as unknown as PrismaService;
    const service = new CategoriesService(prisma);
    expect(await service.list("s1")).toEqual([{ id: "c1" }]);
    expect(prisma.category.findMany).toHaveBeenCalledWith({
      where: { spaceId: "s1", deletedAt: null },
      orderBy: { name: "asc" },
    });
  });

  it("maps a unique-constraint violation to ConflictException", async () => {
    const err = Object.assign(new Error("unique"), { code: "P2002" });
    const prisma = {
      category: { create: vi.fn().mockRejectedValue(err) },
    } as unknown as PrismaService;
    const service = new CategoriesService(prisma);
    await expect(service.create("s1", { name: "dup" })).rejects.toBeInstanceOf(ConflictException);
  });
});
```

- [ ] **Step 7: Run to verify it fails**

Run: `pnpm --filter @porzadek/api test src/taxonomy/categories.service.spec.ts`
Expected: FAIL — cannot find `./categories.service`.

- [ ] **Step 8: Create `apps/api/src/taxonomy/categories.service.ts`** (mirror of tags for the `category` model)

```ts
import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";
import type { CreateCategoryDto } from "./dto";

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  list(spaceId: string) {
    return this.prisma.category.findMany({
      where: { spaceId, deletedAt: null },
      orderBy: { name: "asc" },
    });
  }

  async create(spaceId: string, dto: CreateCategoryDto) {
    try {
      return await this.prisma.category.create({ data: { spaceId, name: dto.name } });
    } catch (err) {
      if ((err as { code?: string }).code === "P2002") {
        throw new ConflictException("Category with this name already exists");
      }
      throw err;
    }
  }

  async remove(spaceId: string, id: string) {
    const found = await this.prisma.category.findFirst({ where: { id, spaceId, deletedAt: null } });
    if (!found) throw new NotFoundException("Category not found");
    return this.prisma.category.update({ where: { id }, data: { deletedAt: new Date() } });
  }
}
```

- [ ] **Step 9: Run to verify it passes**

Run: `pnpm --filter @porzadek/api test src/taxonomy/categories.service.spec.ts`
Expected: PASS — 2 tests.

- [ ] **Step 10: Create the two controllers**

`apps/api/src/taxonomy/tags.controller.ts`:

```ts
import { Body, Controller, Delete, Get, Param, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { SpaceGuard } from "../spaces/guards/space.guard";
import { SpaceRoles } from "../spaces/decorators";
import { TagsService } from "./tags.service";
import { CreateTagDto } from "./dto";

@ApiTags("tags")
@ApiBearerAuth()
@UseGuards(SpaceGuard)
@Controller({ path: "spaces/:spaceId/tags", version: "1" })
export class TagsController {
  constructor(private readonly service: TagsService) {}

  @Get()
  @ApiOperation({ summary: "List tags" })
  list(@Param("spaceId") spaceId: string) {
    return this.service.list(spaceId);
  }

  @Post()
  @SpaceRoles("owner", "editor")
  @ApiOperation({ summary: "Create a tag" })
  create(@Param("spaceId") spaceId: string, @Body() dto: CreateTagDto) {
    return this.service.create(spaceId, dto);
  }

  @Delete(":id")
  @SpaceRoles("owner", "editor")
  @ApiOperation({ summary: "Delete a tag" })
  remove(@Param("spaceId") spaceId: string, @Param("id") id: string) {
    return this.service.remove(spaceId, id);
  }
}
```

`apps/api/src/taxonomy/categories.controller.ts` (same shape, `categories` path, `CreateCategoryDto`, `CategoriesService`):

```ts
import { Body, Controller, Delete, Get, Param, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { SpaceGuard } from "../spaces/guards/space.guard";
import { SpaceRoles } from "../spaces/decorators";
import { CategoriesService } from "./categories.service";
import { CreateCategoryDto } from "./dto";

@ApiTags("categories")
@ApiBearerAuth()
@UseGuards(SpaceGuard)
@Controller({ path: "spaces/:spaceId/categories", version: "1" })
export class CategoriesController {
  constructor(private readonly service: CategoriesService) {}

  @Get()
  @ApiOperation({ summary: "List categories" })
  list(@Param("spaceId") spaceId: string) {
    return this.service.list(spaceId);
  }

  @Post()
  @SpaceRoles("owner", "editor")
  @ApiOperation({ summary: "Create a category" })
  create(@Param("spaceId") spaceId: string, @Body() dto: CreateCategoryDto) {
    return this.service.create(spaceId, dto);
  }

  @Delete(":id")
  @SpaceRoles("owner", "editor")
  @ApiOperation({ summary: "Delete a category" })
  remove(@Param("spaceId") spaceId: string, @Param("id") id: string) {
    return this.service.remove(spaceId, id);
  }
}
```

- [ ] **Step 11: Create `apps/api/src/taxonomy/taxonomy.module.ts`**

```ts
import { Module } from "@nestjs/common";
import { SpacesModule } from "../spaces/spaces.module";
import { TagsService } from "./tags.service";
import { TagsController } from "./tags.controller";
import { CategoriesService } from "./categories.service";
import { CategoriesController } from "./categories.controller";

@Module({
  imports: [SpacesModule],
  controllers: [TagsController, CategoriesController],
  providers: [TagsService, CategoriesService],
  exports: [TagsService, CategoriesService],
})
export class TaxonomyModule {}
```

- [ ] **Step 12: Register `TaxonomyModule` in `app.module.ts`.**

- [ ] **Step 13: Full suite + build**

Run: `pnpm --filter @porzadek/api test && pnpm --filter @porzadek/api build`
Expected: all pass; build clean.

- [ ] **Step 14: Commit**

```bash
git add apps/api
git commit -m "feat(api): add tags and categories (taxonomy) module"
```

---

### Task 4: Items module

**Files:**
- Create: `apps/api/src/items/dto/create-item.dto.ts`, `update-item.dto.ts`, `index.ts`
- Create: `apps/api/src/items/items.service.ts` (+ `.spec.ts`)
- Create: `apps/api/src/items/items.controller.ts`, `items.module.ts`
- Modify: `apps/api/src/app.module.ts`

**Interfaces:**
- Consumes: `PrismaService`, `LocationsService` (validate location belongs to space).
- Produces:
  - `ItemsService.create/update` accept basic + advanced fields; connect `tagIds`/`categoryId`; validate `locationId` in space.
  - `ItemsService.listByLocation(spaceId, locationId, includeSubtree)`; `findOne`; `remove` (soft).
  - `ItemsService.findByBarcode(spaceId, barcode)`.
  - Routes `/api/v1/spaces/:spaceId/items` (+ `?locationId=&subtree=`), `GET .../items/by-barcode/:barcode`.

- [ ] **Step 1: Create the Item DTOs**

`create-item.dto.ts`:

```ts
import { ApiProperty } from "@nestjs/swagger";
import {
  IsArray,
  IsInt,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  MaxLength,
  MinLength,
} from "class-validator";

export class CreateItemDto {
  @ApiProperty({ example: "Wiertarka" })
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  name: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiProperty({ required: false, default: 1 })
  @IsOptional()
  @IsInt()
  @Min(0)
  quantity?: number;

  @ApiProperty({ required: false, description: "Location the item is stored in" })
  @IsOptional()
  @IsUUID()
  locationId?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiProperty({ required: false, type: [String], description: "Tag ids" })
  @IsOptional()
  @IsArray()
  @IsUUID("4", { each: true })
  tagIds?: string[];

  // advanced (optional)
  @ApiProperty({ required: false })
  @IsOptional() @IsString() @MaxLength(120)
  brand?: string;

  @ApiProperty({ required: false })
  @IsOptional() @IsString() @MaxLength(120)
  model?: string;

  @ApiProperty({ required: false })
  @IsOptional() @IsNumber()
  value?: number;

  @ApiProperty({ required: false })
  @IsOptional() @IsString() @MaxLength(120)
  barcode?: string;

  @ApiProperty({ required: false, description: "ISO date string" })
  @IsOptional() @IsISO8601()
  warrantyUntil?: string;
}
```

`update-item.dto.ts`:

```ts
import { PartialType } from "@nestjs/swagger";
import { CreateItemDto } from "./create-item.dto";

export class UpdateItemDto extends PartialType(CreateItemDto) {}
```

`index.ts`:

```ts
export { CreateItemDto } from "./create-item.dto";
export { UpdateItemDto } from "./update-item.dto";
```

- [ ] **Step 2: Write the failing service test** `apps/api/src/items/items.service.spec.ts`

```ts
import { BadRequestException, NotFoundException } from "@nestjs/common";
import type { PrismaService } from "../database/prisma.service";
import type { LocationsService } from "../locations/locations.service";
import { ItemsService } from "./items.service";

const locations = { getSubtreeIds: vi.fn() } as unknown as LocationsService;

describe("ItemsService", () => {
  it("creates an item, connecting tags and setting quantity default", async () => {
    const prisma = {
      location: { findFirst: vi.fn().mockResolvedValue({ id: "loc1" }) },
      item: { create: vi.fn().mockResolvedValue({ id: "i1", name: "Wiertarka" }) },
    } as unknown as PrismaService;
    const service = new ItemsService(prisma, locations);
    await service.create("s1", { name: "Wiertarka", locationId: "loc1", tagIds: ["t1", "t2"] });
    const arg = (prisma.item.create as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(arg.data.spaceId).toBe("s1");
    expect(arg.data.quantity).toBe(1);
    expect(arg.data.tags).toEqual({ connect: [{ id: "t1" }, { id: "t2" }] });
  });

  it("rejects a locationId that is not in the space", async () => {
    const prisma = {
      location: { findFirst: vi.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    const service = new ItemsService(prisma, locations);
    await expect(
      service.create("s1", { name: "x", locationId: "00000000-0000-0000-0000-000000000000" }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("finds an item by barcode within a space", async () => {
    const prisma = {
      item: { findFirst: vi.fn().mockResolvedValue({ id: "i1", barcode: "590123" }) },
    } as unknown as PrismaService;
    const service = new ItemsService(prisma, locations);
    const result = await service.findByBarcode("s1", "590123");
    expect(result).toEqual({ id: "i1", barcode: "590123" });
    expect(prisma.item.findFirst).toHaveBeenCalledWith({
      where: { spaceId: "s1", barcode: "590123", deletedAt: null },
      include: { location: true, tags: true, category: true },
    });
  });

  it("throws NotFound for a missing barcode", async () => {
    const prisma = {
      item: { findFirst: vi.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    const service = new ItemsService(prisma, locations);
    await expect(service.findByBarcode("s1", "nope")).rejects.toBeInstanceOf(NotFoundException);
  });
});
```

- [ ] **Step 3: Run to verify it fails**

Run: `pnpm --filter @porzadek/api test src/items/items.service.spec.ts`
Expected: FAIL — cannot find `./items.service`.

- [ ] **Step 4: Create `apps/api/src/items/items.service.ts`**

```ts
import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";
import { LocationsService } from "../locations/locations.service";
import type { CreateItemDto, UpdateItemDto } from "./dto";

const ITEM_INCLUDE = { location: true, tags: true, category: true } as const;

@Injectable()
export class ItemsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly locations: LocationsService,
  ) {}

  private async assertLocationInSpace(spaceId: string, locationId: string) {
    const loc = await this.prisma.location.findFirst({
      where: { id: locationId, spaceId, deletedAt: null },
    });
    if (!loc) throw new BadRequestException("Location not in this space");
  }

  async create(spaceId: string, dto: CreateItemDto) {
    if (dto.locationId) await this.assertLocationInSpace(spaceId, dto.locationId);
    return this.prisma.item.create({
      data: {
        spaceId,
        name: dto.name,
        description: dto.description ?? null,
        quantity: dto.quantity ?? 1,
        locationId: dto.locationId ?? null,
        categoryId: dto.categoryId ?? null,
        brand: dto.brand ?? null,
        model: dto.model ?? null,
        value: dto.value ?? null,
        barcode: dto.barcode ?? null,
        warrantyUntil: dto.warrantyUntil ? new Date(dto.warrantyUntil) : null,
        ...(dto.tagIds?.length ? { tags: { connect: dto.tagIds.map((id) => ({ id })) } } : {}),
      },
      include: ITEM_INCLUDE,
    });
  }

  async findOne(spaceId: string, id: string) {
    const item = await this.prisma.item.findFirst({
      where: { id, spaceId, deletedAt: null },
      include: ITEM_INCLUDE,
    });
    if (!item) throw new NotFoundException("Item not found");
    return item;
  }

  async listByLocation(spaceId: string, locationId: string, includeSubtree: boolean) {
    const locationIds = includeSubtree
      ? await this.locations.getSubtreeIds(spaceId, locationId)
      : [locationId];
    return this.prisma.item.findMany({
      where: { spaceId, deletedAt: null, locationId: { in: locationIds } },
      include: ITEM_INCLUDE,
      orderBy: { name: "asc" },
    });
  }

  async findByBarcode(spaceId: string, barcode: string) {
    const item = await this.prisma.item.findFirst({
      where: { spaceId, barcode, deletedAt: null },
      include: ITEM_INCLUDE,
    });
    if (!item) throw new NotFoundException("Item not found");
    return item;
  }

  async update(spaceId: string, id: string, dto: UpdateItemDto) {
    await this.findOne(spaceId, id);
    if (dto.locationId) await this.assertLocationInSpace(spaceId, dto.locationId);
    return this.prisma.item.update({
      where: { id },
      data: {
        name: dto.name,
        description: dto.description,
        quantity: dto.quantity,
        locationId: dto.locationId,
        categoryId: dto.categoryId,
        brand: dto.brand,
        model: dto.model,
        value: dto.value,
        barcode: dto.barcode,
        warrantyUntil: dto.warrantyUntil ? new Date(dto.warrantyUntil) : undefined,
        ...(dto.tagIds ? { tags: { set: dto.tagIds.map((tid) => ({ id: tid })) } } : {}),
      },
      include: ITEM_INCLUDE,
    });
  }

  async remove(spaceId: string, id: string) {
    await this.findOne(spaceId, id);
    return this.prisma.item.update({ where: { id }, data: { deletedAt: new Date() } });
  }
}
```

- [ ] **Step 5: Run to verify it passes**

Run: `pnpm --filter @porzadek/api test src/items/items.service.spec.ts`
Expected: PASS — 4 tests.

- [ ] **Step 6: Create `apps/api/src/items/items.controller.ts`**

```ts
import {
  Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from "@nestjs/swagger";
import { SpaceGuard } from "../spaces/guards/space.guard";
import { SpaceRoles } from "../spaces/decorators";
import { ItemsService } from "./items.service";
import { CreateItemDto, UpdateItemDto } from "./dto";

@ApiTags("items")
@ApiBearerAuth()
@UseGuards(SpaceGuard)
@Controller({ path: "spaces/:spaceId/items", version: "1" })
export class ItemsController {
  constructor(private readonly service: ItemsService) {}

  @Get()
  @ApiQuery({ name: "locationId", required: false })
  @ApiQuery({ name: "subtree", required: false, description: "true to include descendant locations" })
  @ApiOperation({ summary: "List items in a location (optionally its subtree)" })
  list(
    @Param("spaceId") spaceId: string,
    @Query("locationId") locationId: string,
    @Query("subtree") subtree?: string,
  ) {
    return this.service.listByLocation(spaceId, locationId, subtree === "true");
  }

  @Get("by-barcode/:barcode")
  @ApiOperation({ summary: "Find an item by barcode within the space" })
  byBarcode(@Param("spaceId") spaceId: string, @Param("barcode") barcode: string) {
    return this.service.findByBarcode(spaceId, barcode);
  }

  @Get(":id")
  @ApiOperation({ summary: "Get one item" })
  findOne(@Param("spaceId") spaceId: string, @Param("id") id: string) {
    return this.service.findOne(spaceId, id);
  }

  @Post()
  @SpaceRoles("owner", "editor")
  @ApiOperation({ summary: "Create an item" })
  create(@Param("spaceId") spaceId: string, @Body() dto: CreateItemDto) {
    return this.service.create(spaceId, dto);
  }

  @Patch(":id")
  @SpaceRoles("owner", "editor")
  @ApiOperation({ summary: "Update an item" })
  update(@Param("spaceId") spaceId: string, @Param("id") id: string, @Body() dto: UpdateItemDto) {
    return this.service.update(spaceId, id, dto);
  }

  @Delete(":id")
  @SpaceRoles("owner", "editor")
  @ApiOperation({ summary: "Soft-delete an item" })
  remove(@Param("spaceId") spaceId: string, @Param("id") id: string) {
    return this.service.remove(spaceId, id);
  }
}
```

> Route order: `by-barcode/:barcode` and the literal segment are declared before `:id` so Nest matches them first. Keep this order.

- [ ] **Step 7: Create `apps/api/src/items/items.module.ts`**

```ts
import { Module } from "@nestjs/common";
import { SpacesModule } from "../spaces/spaces.module";
import { LocationsModule } from "../locations/locations.module";
import { ItemsService } from "./items.service";
import { ItemsController } from "./items.controller";

@Module({
  imports: [SpacesModule, LocationsModule],
  controllers: [ItemsController],
  providers: [ItemsService],
  exports: [ItemsService],
})
export class ItemsModule {}
```

- [ ] **Step 8: Register `ItemsModule` in `app.module.ts`.**

- [ ] **Step 9: Full suite + build**

Run: `pnpm --filter @porzadek/api test && pnpm --filter @porzadek/api build`
Expected: all pass; build clean.

- [ ] **Step 10: Commit**

```bash
git add apps/api
git commit -m "feat(api): add items module with tags/category, location scoping, and barcode lookup"
```

---

### Task 5: Full-text search (tsvector migration + service + e2e)

**Files:**
- Modify: `packages/database/prisma/schema.prisma` (add `searchVector Unsupported("tsvector")?` to `Item`)
- Create: `packages/database/prisma/migrations/0002_item_search_vector/migration.sql`
- Create: `apps/api/src/search/dto/search-query.dto.ts`
- Create: `apps/api/src/search/search.service.ts` (+ `.spec.ts`)
- Create: `apps/api/src/search/search.controller.ts`, `search.module.ts`
- Modify: `apps/api/src/app.module.ts`
- Test (integration): `apps/api/test/domain.e2e-spec.ts`

**Interfaces:**
- Consumes: `PrismaService`, `LocationsService`.
- Produces: `SearchService.search(spaceId, dto)` → items (with `location`, `tags`, `category`) each augmented with `path: PathEntry[]`. Route `GET /api/v1/spaces/:spaceId/search`.

- [ ] **Step 1: Add the tsvector field to the Prisma schema** (`packages/database/prisma/schema.prisma`)

In `model Item`, add this line (near the other columns, before the relations):

```prisma
  searchVector Unsupported("tsvector")?
```

This makes Prisma aware of the DB column so future `migrate diff` runs will not try to drop it. Prisma cannot generate the generated-column DDL — that is authored by hand in Step 2.

- [ ] **Step 2: Create the manual migration** `packages/database/prisma/migrations/0002_item_search_vector/migration.sql`

```sql
-- Generated tsvector column for full-text item search + GIN index.
ALTER TABLE "items"
  ADD COLUMN "searchVector" tsvector
  GENERATED ALWAYS AS (
    to_tsvector(
      'simple',
      coalesce("name", '') || ' ' ||
      coalesce("description", '') || ' ' ||
      coalesce("brand", '') || ' ' ||
      coalesce("model", '')
    )
  ) STORED;

CREATE INDEX "items_search_idx" ON "items" USING GIN ("searchVector");
```

- [ ] **Step 3: Regenerate the Prisma client and verify migrations apply**

Run: `pnpm --filter @porzadek/database generate`
Then verify both migrations apply cleanly to a throwaway DB by running the database smoke test (it runs `migrate deploy` against an ephemeral Postgres):
`pnpm --filter @porzadek/database test`
Expected: PASS — the smoke test still passes and `migrate deploy` applies `0001_init` + `0002_item_search_vector` with no errors.

- [ ] **Step 4: Create `apps/api/src/search/dto/search-query.dto.ts`**

```ts
import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString, IsUUID } from "class-validator";

export class SearchQueryDto {
  @ApiPropertyOptional({ description: "Full-text query over name/description/brand/model" })
  @IsOptional()
  @IsString()
  q?: string;

  @ApiPropertyOptional({ description: "Restrict to this location and its subtree" })
  @IsOptional()
  @IsUUID()
  locationId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  tagId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  categoryId?: string;
}
```

- [ ] **Step 5: Write the failing search service test** `apps/api/src/search/search.service.spec.ts`

This unit test verifies the query-composition logic with mocks: when `q` is present it fetches matching ids via `$queryRaw`, filters through Prisma, and augments each item with a path.

```ts
import type { PrismaService } from "../database/prisma.service";
import { LocationsService } from "../locations/locations.service";
import { SearchService } from "./search.service";

describe("SearchService", () => {
  it("uses the tsvector id query when q is present and augments items with a path", async () => {
    const prisma = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: "i1" }]),
      item: {
        findMany: vi.fn().mockResolvedValue([{ id: "i1", name: "Wiertarka", locationId: "b" }]),
      },
    } as unknown as PrismaService;
    const locations = new LocationsService(prisma);
    vi.spyOn(locations, "getSpaceLocations").mockResolvedValue([
      { id: "a", name: "Dom", parentId: null },
      { id: "b", name: "Garaż", parentId: "a" },
    ]);

    const service = new SearchService(prisma, locations);
    const results = await service.search("s1", { q: "wiert" });

    expect(prisma.$queryRaw).toHaveBeenCalled();
    const where = (prisma.item.findMany as ReturnType<typeof vi.fn>).mock.calls[0][0].where;
    expect(where.spaceId).toBe("s1");
    expect(where.id).toEqual({ in: ["i1"] });
    expect(results[0].path).toEqual([
      { id: "a", name: "Dom" },
      { id: "b", name: "Garaż" },
    ]);
  });

  it("skips the tsvector query when q is empty and still filters by category", async () => {
    const prisma = {
      $queryRaw: vi.fn(),
      item: { findMany: vi.fn().mockResolvedValue([]) },
    } as unknown as PrismaService;
    const locations = new LocationsService(prisma);
    vi.spyOn(locations, "getSpaceLocations").mockResolvedValue([]);

    const service = new SearchService(prisma, locations);
    await service.search("s1", { categoryId: "c1" });

    expect(prisma.$queryRaw).not.toHaveBeenCalled();
    const where = (prisma.item.findMany as ReturnType<typeof vi.fn>).mock.calls[0][0].where;
    expect(where.categoryId).toBe("c1");
    expect(where.id).toBeUndefined();
  });
});
```

- [ ] **Step 6: Run to verify it fails**

Run: `pnpm --filter @porzadek/api test src/search/search.service.spec.ts`
Expected: FAIL — cannot find `./search.service`.

- [ ] **Step 7: Create `apps/api/src/search/search.service.ts`**

```ts
import { Injectable } from "@nestjs/common";
import { Prisma } from "@porzadek/database";
import { PrismaService } from "../database/prisma.service";
import { LocationsService, type PathEntry } from "../locations/locations.service";
import type { SearchQueryDto } from "./dto/search-query.dto";

const ITEM_INCLUDE = { location: true, tags: true, category: true } as const;

@Injectable()
export class SearchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly locations: LocationsService,
  ) {}

  async search(spaceId: string, dto: SearchQueryDto) {
    const where: Prisma.ItemWhereInput = { spaceId, deletedAt: null };

    const q = dto.q?.trim();
    if (q) {
      const rows = await this.prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT "id" FROM "items"
        WHERE "spaceId" = ${spaceId}
          AND "deletedAt" IS NULL
          AND "searchVector" @@ websearch_to_tsquery('simple', ${q})
      `);
      where.id = { in: rows.map((r) => r.id) };
    }

    if (dto.locationId) {
      const subtree = await this.locations.getSubtreeIds(spaceId, dto.locationId);
      where.locationId = { in: subtree };
    }
    if (dto.categoryId) where.categoryId = dto.categoryId;
    if (dto.tagId) where.tags = { some: { id: dto.tagId } };

    const items = await this.prisma.item.findMany({
      where,
      include: ITEM_INCLUDE,
      orderBy: { name: "asc" },
    });

    const locationRows = await this.locations.getSpaceLocations(spaceId);
    return items.map((item) => ({
      ...item,
      path: item.locationId ? this.locations.buildPath(locationRows, item.locationId) : ([] as PathEntry[]),
    }));
  }
}
```

- [ ] **Step 8: Run to verify it passes**

Run: `pnpm --filter @porzadek/api test src/search/search.service.spec.ts`
Expected: PASS — 2 tests.

- [ ] **Step 9: Create `apps/api/src/search/search.controller.ts`**

```ts
import { Controller, Get, Param, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { SpaceGuard } from "../spaces/guards/space.guard";
import { SearchService } from "./search.service";
import { SearchQueryDto } from "./dto/search-query.dto";

@ApiTags("search")
@ApiBearerAuth()
@UseGuards(SpaceGuard)
@Controller({ path: "spaces/:spaceId/search", version: "1" })
export class SearchController {
  constructor(private readonly service: SearchService) {}

  @Get()
  @ApiOperation({ summary: "Full-text item search with filters; results include the location path" })
  search(@Param("spaceId") spaceId: string, @Query() query: SearchQueryDto) {
    return this.service.search(spaceId, query);
  }
}
```

- [ ] **Step 10: Create `apps/api/src/search/search.module.ts`**

```ts
import { Module } from "@nestjs/common";
import { SpacesModule } from "../spaces/spaces.module";
import { LocationsModule } from "../locations/locations.module";
import { SearchService } from "./search.service";
import { SearchController } from "./search.controller";

@Module({
  imports: [SpacesModule, LocationsModule],
  controllers: [SearchController],
  providers: [SearchService],
})
export class SearchModule {}
```

- [ ] **Step 11: Register `SearchModule` in `app.module.ts`.**

- [ ] **Step 12: Write the domain e2e** `apps/api/test/domain.e2e-spec.ts`

Boots the real app against an ephemeral Postgres, creates a location tree + item, and asserts search returns the item with its full path. Reuse the boot/seed pattern from `spaces.e2e-spec.ts`.

```ts
import { resolve } from "node:path";
import { execSync } from "node:child_process";
import { INestApplication, ValidationPipe, VersioningType } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import request from "supertest";
import { AppModule } from "../src/app.module";

let container: StartedPostgreSqlContainer;
let app: INestApplication;
let prevNodeEnv: string | undefined;

beforeAll(async () => {
  container = await new PostgreSqlContainer("postgres:16-alpine").start();
  const url = container.getConnectionUri();
  prevNodeEnv = process.env.NODE_ENV;
  process.env.DATABASE_URL = url;
  process.env.NODE_ENV = "development";
  process.env.SUPABASE_URL = "https://stub.supabase.co";
  process.env.SUPABASE_SECRET_KEY = "stub";
  process.env.APP_PUBLIC_URL = "https://app.test";

  execSync("pnpm prisma migrate deploy", {
    cwd: resolve(__dirname, "../../../packages/database"),
    env: { ...process.env, DATABASE_URL: url },
    stdio: "inherit",
  });

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = moduleRef.createNestApplication();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.setGlobalPrefix("api");
  app.enableVersioning({ type: VersioningType.URI, prefix: "v" });
  await app.init();

  const { PrismaClient } = await import("@porzadek/database");
  const prisma = new PrismaClient({ datasourceUrl: url });
  await prisma.user.create({ data: { authId: "auth-owner", email: "owner@test.dev", name: "Owner" } });
  await prisma.$disconnect();
}, 180_000);

afterAll(async () => {
  await app?.close();
  await container?.stop();
  process.env.NODE_ENV = prevNodeEnv;
});

it("creates a location tree + item and finds it by search with a full path", async () => {
  const as = () => request(app.getHttpServer());
  const owner = { "X-Dev-User-Email": "owner@test.dev" };

  const space = (await as().post("/api/v1/spaces").set(owner).send({ name: "Dom" }).expect(201)).body;
  const garage = (
    await as().post(`/api/v1/spaces/${space.id}/locations`).set(owner).send({ name: "Garaż" }).expect(201)
  ).body;
  const box = (
    await as()
      .post(`/api/v1/spaces/${space.id}/locations`)
      .set(owner)
      .send({ name: "Pudełko 3", parentId: garage.id })
      .expect(201)
  ).body;

  await as()
    .post(`/api/v1/spaces/${space.id}/items`)
    .set(owner)
    .send({ name: "Wiertarka", description: "akumulatorowa", locationId: box.id })
    .expect(201);

  // QR resolves the box with its path.
  const byQr = (await as().get(`/api/v1/locations/by-qr/${box.qrCode}`).set(owner).expect(200)).body;
  expect(byQr.path.map((p: { name: string }) => p.name)).toEqual(["Garaż", "Pudełko 3"]);

  // Full-text search finds the item and returns its full location path.
  const results = (
    await as().get(`/api/v1/spaces/${space.id}/search`).query({ q: "wiertarka" }).set(owner).expect(200)
  ).body;
  expect(results).toHaveLength(1);
  expect(results[0].name).toBe("Wiertarka");
  expect(results[0].path.map((p: { name: string }) => p.name)).toEqual(["Garaż", "Pudełko 3"]);
});
```

- [ ] **Step 13: Run the e2e to verify it passes**

Run: `pnpm --filter @porzadek/api test test/domain.e2e-spec.ts`
Expected: PASS — the location tree, QR resolution, and search-with-path all succeed against the real DB.

- [ ] **Step 14: Full verify**

Run: `pnpm --filter @porzadek/api test && pnpm --filter @porzadek/api build && pnpm check-types && pnpm lint`
Expected: all unit + e2e tests pass; build, type-check, and lint clean workspace-wide.

- [ ] **Step 15: Commit**

```bash
git add apps/api packages/database
git commit -m "feat(api): add full-text item search (tsvector) with location-path results and domain e2e"
```

---

## Self-Review

**Spec coverage (design §3, §6, §7):**
- User-defined location types → Task 1. ✓
- Nestable location tree with QR slugs, path/breadcrumb, subtree, move-with-cycle-guard → Task 2. ✓
- Tags + categories per space → Task 3. ✓
- Items with basic + advanced fields, tag/category links, barcode lookup, list-by-location(+subtree) → Task 4. ✓
- Full-text search (Postgres tsvector + GIN) with filters (location subtree, tag, category) returning full location path → Task 5. ✓
- QR resolution endpoint (scan → location + path) → Task 2 (`GET /locations/by-qr/:qrCode`). ✓
- Deferred (correct): photo StorageProvider + worker (Plan 4), mobile (Plan 5), QR "move here" / quick-locate / favorites / recently-viewed / activity-log writes (Plan 6). The `Photo` relations already exist in the schema; item photo wiring is Plan 4.

**Known follow-ups flagged for later plans:** `GET /locations/by-qr/:qrCode` does not yet verify the caller belongs to the resolved space (Plan 6 scan-flow hardening); search text config is `'simple'` (no Polish stemming/prefix) — acceptable for MVP, upgrade to `'polish'` or add `pg_trgm` prefix matching later.

**Placeholder scan:** No TBD/TODO/"add error handling"/"similar to" placeholders; every code step has complete contents.

**Type/name consistency:** `SpaceGuard` is exported from `SpacesModule` and imported by every feature module. `LocationsService.{buildPath,buildSubtreeIds,getSubtreeIds,getSpaceLocations,findByQrCode}` and `PathEntry` are used consistently by Items and Search. `ITEM_INCLUDE` shape (`location`,`tags`,`category`) matches between Items and Search. The Prisma `Item.searchVector Unsupported("tsvector")?` field aligns with the manual `0002` migration's generated column, and `Prisma.sql`/`$queryRaw` reference the same `items`/`searchVector` names. DTO field names (`tagIds`, `locationId`, `categoryId`, `q`) are consistent across DTOs, services, controllers, and tests.
