import { UnauthorizedException } from "@nestjs/common";
import type { Reflector } from "@nestjs/core";
import type { ExecutionContext } from "@nestjs/common";
import { AuthGuard } from "./auth.guard";

function ctxWith(headers: Record<string, string>): ExecutionContext {
  const req: { headers: Record<string, string>; user?: unknown } = { headers };
  return {
    switchToHttp: () => ({ getRequest: () => req }),
    getHandler: () => undefined,
    getClass: () => undefined,
  } as unknown as ExecutionContext;
}

const authUser = { id: "u1", authId: "auth-1", email: "a@b.com", name: "Ala" };

function makeGuard(opts: {
  isPublic?: boolean;
  validate?: ReturnType<typeof vi.fn>;
  findByEmail?: ReturnType<typeof vi.fn>;
}) {
  const reflector = { getAllAndOverride: vi.fn().mockReturnValue(opts.isPublic ?? false) } as unknown as Reflector;
  const provider = { validateToken: opts.validate ?? vi.fn() };
  const users = {
    getOrCreateFromAuth: vi.fn().mockResolvedValue(authUser),
    findByEmail: opts.findByEmail ?? vi.fn(),
  };
  return new AuthGuard(reflector, provider as never, users as never);
}

describe("AuthGuard", () => {
  const original = process.env.NODE_ENV;
  afterEach(() => {
    process.env.NODE_ENV = original;
  });

  it("allows public routes without a token", async () => {
    const guard = makeGuard({ isPublic: true });
    await expect(guard.canActivate(ctxWith({}))).resolves.toBe(true);
  });

  it("rejects when no Authorization header is present", async () => {
    process.env.NODE_ENV = "production";
    const guard = makeGuard({});
    await expect(guard.canActivate(ctxWith({}))).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it("attaches the user for a valid bearer token", async () => {
    const validate = vi.fn().mockResolvedValue({ authId: "auth-1", email: "a@b.com", name: "Ala" });
    const guard = makeGuard({ validate });
    const ctx = ctxWith({ authorization: "Bearer good-token" });
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(validate).toHaveBeenCalledWith("good-token");
    expect(ctx.switchToHttp().getRequest().user).toEqual(authUser);
  });

  it("honors X-Dev-User-Email bypass outside production", async () => {
    process.env.NODE_ENV = "development";
    const findByEmail = vi.fn().mockResolvedValue(authUser);
    const guard = makeGuard({ findByEmail });
    const ctx = ctxWith({ "x-dev-user-email": "a@b.com" });
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(findByEmail).toHaveBeenCalledWith("a@b.com");
    expect(ctx.switchToHttp().getRequest().user).toEqual(authUser);
  });
});
