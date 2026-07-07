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
