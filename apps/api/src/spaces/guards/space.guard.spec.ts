import { ForbiddenException, NotFoundException } from "@nestjs/common";
import type { ExecutionContext } from "@nestjs/common";
import type { Reflector } from "@nestjs/core";
import type { PrismaService } from "../../database/prisma.service";
import { SpaceGuard } from "./space.guard";

function ctx(spaceId: string, user = { id: "u1" }): ExecutionContext {
  const request: { params: { spaceId: string }; user: { id: string }; spaceMembership?: unknown } = {
    params: { spaceId },
    user,
  };
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => undefined,
    getClass: () => undefined,
  } as unknown as ExecutionContext;
}

function makeGuard(opts: { membership: unknown; requiredRoles?: string[] }) {
  const reflector = {
    getAllAndOverride: vi.fn().mockReturnValue(opts.requiredRoles),
  } as unknown as Reflector;
  const prisma = {
    spaceMember: { findFirst: vi.fn().mockResolvedValue(opts.membership) },
  } as unknown as PrismaService;
  return new SpaceGuard(reflector, prisma);
}

describe("SpaceGuard", () => {
  it("throws NotFound when the caller has no membership", async () => {
    const guard = makeGuard({ membership: null });
    await expect(guard.canActivate(ctx("s1"))).rejects.toBeInstanceOf(NotFoundException);
  });

  it("attaches membership context and allows when no roles are required", async () => {
    const guard = makeGuard({ membership: { spaceId: "s1", userId: "u1", role: "editor" } });
    const c = ctx("s1");
    await expect(guard.canActivate(c)).resolves.toBe(true);
    expect(c.switchToHttp().getRequest().spaceMembership).toEqual({
      spaceId: "s1",
      userId: "u1",
      role: "editor",
      isOwner: false,
      canEdit: true,
    });
  });

  it("forbids when the caller's role is not in the required set", async () => {
    const guard = makeGuard({
      membership: { spaceId: "s1", userId: "u1", role: "viewer" },
      requiredRoles: ["owner"],
    });
    await expect(guard.canActivate(ctx("s1"))).rejects.toBeInstanceOf(ForbiddenException);
  });
});
