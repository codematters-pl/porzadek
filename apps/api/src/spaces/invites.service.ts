import { BadRequestException, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Role } from "@porzadek/database";
import { PrismaService } from "../database/prisma.service";
import { generateUrlToken, hashUrlToken } from "../common/crypto/hash-token";
import type { InviteMemberDto } from "./dto";

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

@Injectable()
export class InvitesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async create(spaceId: string, dto: InviteMemberDto): Promise<{ inviteUrl: string }> {
    const token = generateUrlToken();
    await this.prisma.spaceInvite.create({
      data: {
        spaceId,
        role: dto.role,
        email: dto.email ?? null,
        tokenHash: hashUrlToken(token),
        expiresAt: new Date(Date.now() + INVITE_TTL_MS),
      },
    });
    const base = this.config.getOrThrow<string>("APP_PUBLIC_URL");
    return { inviteUrl: `${base}/invite?token=${encodeURIComponent(token)}` };
  }

  async accept(userId: string, plaintextToken: string) {
    const invite = await this.prisma.spaceInvite.findFirst({
      where: {
        tokenHash: hashUrlToken(plaintextToken),
        acceptedAt: null,
        deletedAt: null,
        expiresAt: { gt: new Date() },
      },
    });
    if (!invite) throw new BadRequestException("Invalid or expired invite");

    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.spaceInvite.updateMany({
        where: { id: invite.id, acceptedAt: null },
        data: { acceptedAt: new Date() },
      });
      if (count === 0) throw new BadRequestException("Invalid or expired invite");
      const membership = await tx.spaceMember.upsert({
        where: { spaceId_userId: { spaceId: invite.spaceId, userId } },
        create: { spaceId: invite.spaceId, userId, role: invite.role as Role },
        update: { role: invite.role as Role, deletedAt: null },
      });
      return membership;
    });
  }
}
