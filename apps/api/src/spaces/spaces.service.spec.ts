import { ForbiddenException } from "@nestjs/common";
import type { PrismaService } from "../database/prisma.service";
import { SpacesService } from "./spaces.service";

describe("SpacesService", () => {
  it("creates a space and an owner membership in a transaction", async () => {
    const createdSpace = { id: "s1", name: "Dom", ownerId: "u1" };
    const tx = {
      space: { create: vi.fn().mockResolvedValue(createdSpace) },
      spaceMember: { create: vi.fn().mockResolvedValue({ id: "m1" }) },
    };
    const prisma = {
      $transaction: vi.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
    } as unknown as PrismaService;

    const service = new SpacesService(prisma);
    const result = await service.create("u1", { name: "Dom" });

    expect(result).toEqual(createdSpace);
    expect(tx.space.create).toHaveBeenCalledWith({ data: { name: "Dom", ownerId: "u1" } });
    expect(tx.spaceMember.create).toHaveBeenCalledWith({
      data: { spaceId: "s1", userId: "u1", role: "owner" },
    });
  });

  it("throws ForbiddenException when softDelete is called by a non-owner", async () => {
    const prisma = {
      space: { findUnique: vi.fn().mockResolvedValue({ id: "s1", ownerId: "other", deletedAt: null }) },
    } as unknown as PrismaService;
    const service = new SpacesService(prisma);
    await expect(service.softDelete("s1", "u1")).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("lists only spaces where the user is a non-deleted member", async () => {
    const prisma = {
      space: { findMany: vi.fn().mockResolvedValue([{ id: "s1" }]) },
    } as unknown as PrismaService;
    const service = new SpacesService(prisma);
    const result = await service.listForUser("u1");
    expect(result).toEqual([{ id: "s1" }]);
    expect(prisma.space.findMany).toHaveBeenCalledWith({
      where: {
        deletedAt: null,
        members: { some: { userId: "u1", deletedAt: null } },
      },
      orderBy: { createdAt: "asc" },
    });
  });
});
