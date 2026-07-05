import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { SupabaseAuthProvider } from "./auth.provider";
import { UsersService } from "./users.service";
import type { AuthUser } from "./decorators/auth-user.decorator";
import { IS_PUBLIC_KEY } from "./decorators/public.decorator";

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authProvider: SupabaseAuthProvider,
    private readonly users: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<{
      headers: Record<string, string>;
      user?: AuthUser;
    }>();

    // Dev-only bypass: resolve a user by email header (no Supabase token needed).
    if (process.env.NODE_ENV !== "production") {
      const devEmail = request.headers["x-dev-user-email"];
      if (devEmail) {
        const devUser = await this.users.findByEmail(devEmail);
        if (!devUser) throw new UnauthorizedException("Dev user not found");
        request.user = devUser;
        return true;
      }
    }

    const header = request.headers["authorization"];
    if (!header?.startsWith("Bearer ")) {
      throw new UnauthorizedException("Missing bearer token");
    }
    const token = header.slice("Bearer ".length);
    const providerUser = await this.authProvider.validateToken(token);
    request.user = await this.users.getOrCreateFromAuth(providerUser);
    return true;
  }
}
