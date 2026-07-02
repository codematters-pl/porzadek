import type { PrismaService } from "../database/prisma.service";
import { UsersService } from "./users.service";

describe("UsersService.getOrCreateFromAuth", () => {
  it("returns the existing user when authId already exists", async () => {
    const existing = { id: "u1", authId: "auth-1", email: "a@b.com", name: "Ala" };
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue(existing),
        create: vi.fn(),
      },
    } as unknown as PrismaService;
    const service = new UsersService(prisma);
    const result = await service.getOrCreateFromAuth({ authId: "auth-1", email: "a@b.com", name: "Ala" });
    expect(result).toEqual({ id: "u1", authId: "auth-1", email: "a@b.com", name: "Ala" });
    expect((prisma.user.create as ReturnType<typeof vi.fn>)).not.toHaveBeenCalled();
  });

  it("creates a new user when authId is not found", async () => {
    const created = { id: "u2", authId: "auth-2", email: "c@d.com", name: null };
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue(created),
      },
    } as unknown as PrismaService;
    const service = new UsersService(prisma);
    const result = await service.getOrCreateFromAuth({ authId: "auth-2", email: "c@d.com", name: null });
    expect(result.id).toBe("u2");
    expect((prisma.user.create as ReturnType<typeof vi.fn>)).toHaveBeenCalledWith({
      data: { authId: "auth-2", email: "c@d.com", name: null },
    });
  });
});
