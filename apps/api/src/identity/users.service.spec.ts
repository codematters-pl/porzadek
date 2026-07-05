import type { PrismaService } from "../database/prisma.service";
import { UsersService } from "./users.service";

describe("UsersService.getOrCreateFromAuth", () => {
  it("returns the existing user when authId already exists (upsert returns existing row)", async () => {
    const existing = { id: "u1", authId: "auth-1", email: "a@b.com", name: "Ala" };
    const prisma = {
      user: {
        upsert: vi.fn().mockResolvedValue(existing),
      },
    } as unknown as PrismaService;
    const service = new UsersService(prisma);
    const result = await service.getOrCreateFromAuth({ authId: "auth-1", email: "a@b.com", name: "Ala" });
    expect(result).toEqual({ id: "u1", authId: "auth-1", email: "a@b.com", name: "Ala" });
    expect((prisma.user.upsert as ReturnType<typeof vi.fn>)).toHaveBeenCalledWith({
      where: { authId: "auth-1" },
      create: { authId: "auth-1", email: "a@b.com", name: "Ala" },
      update: {},
    });
  });

  it("returns the created user when authId is not found (upsert returns new row)", async () => {
    const created = { id: "u2", authId: "auth-2", email: "c@d.com", name: null };
    const prisma = {
      user: {
        upsert: vi.fn().mockResolvedValue(created),
      },
    } as unknown as PrismaService;
    const service = new UsersService(prisma);
    const result = await service.getOrCreateFromAuth({ authId: "auth-2", email: "c@d.com", name: null });
    expect(result).toEqual({ id: "u2", authId: "auth-2", email: "c@d.com", name: null });
    expect((prisma.user.upsert as ReturnType<typeof vi.fn>)).toHaveBeenCalledWith({
      where: { authId: "auth-2" },
      create: { authId: "auth-2", email: "c@d.com", name: null },
      update: {},
    });
  });
});
