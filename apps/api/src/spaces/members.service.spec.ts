import { ForbiddenException } from "@nestjs/common";
import type { PrismaService } from "../database/prisma.service";
import { MembersService } from "./members.service";

describe("MembersService", () => {
  it("lists non-deleted members of a space", async () => {
    const prisma = {
      spaceMember: { findMany: vi.fn().mockResolvedValue([{ id: "m1" }]) },
    } as unknown as PrismaService;
    const service = new MembersService(prisma);
    const result = await service.list("s1");
    expect(result).toEqual([{ id: "m1" }]);
    expect(prisma.spaceMember.findMany).toHaveBeenCalledWith({
      where: { spaceId: "s1", deletedAt: null },
      include: { user: { select: { id: true, email: true, name: true } } },
    });
  });

  it("refuses to change an owner's role", async () => {
    const prisma = {
      spaceMember: { findFirst: vi.fn().mockResolvedValue({ id: "m1", role: "owner" }) },
    } as unknown as PrismaService;
    const service = new MembersService(prisma);
    await expect(service.updateRole("s1", "m1", "editor")).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("refuses to remove the owner member", async () => {
    const prisma = {
      spaceMember: { findFirst: vi.fn().mockResolvedValue({ id: "m1", role: "owner" }) },
    } as unknown as PrismaService;
    const service = new MembersService(prisma);
    await expect(service.remove("s1", "m1")).rejects.toBeInstanceOf(ForbiddenException);
  });
});
