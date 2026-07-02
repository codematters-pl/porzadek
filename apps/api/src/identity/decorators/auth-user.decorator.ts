import { createParamDecorator, type ExecutionContext } from "@nestjs/common";

export interface AuthUser {
  id: string; // local DB user id (uuid)
  authId: string; // Supabase auth user id
  email: string;
  name: string | null;
}

export const AuthUser = createParamDecorator(
  (data: keyof AuthUser | undefined, ctx: ExecutionContext): AuthUser | AuthUser[keyof AuthUser] => {
    const request = ctx.switchToHttp().getRequest<{ user: AuthUser }>();
    return data ? request.user[data] : request.user;
  },
);
