import { Injectable } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";
import type { AuthUser } from "./decorators/auth-user.decorator";
import type { ProviderAuthUser } from "./auth.provider";

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getOrCreateFromAuth(providerUser: ProviderAuthUser): Promise<AuthUser> {
    const existing = await this.prisma.user.findUnique({ where: { authId: providerUser.authId } });
    const user =
      existing ??
      (await this.prisma.user.create({
        data: {
          authId: providerUser.authId,
          email: providerUser.email,
          name: providerUser.name,
        },
      }));
    return { id: user.id, authId: user.authId, email: user.email, name: user.name };
  }
}
