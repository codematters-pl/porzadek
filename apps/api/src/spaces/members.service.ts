import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import type { Role } from "@porzadek/database";
import { PrismaService } from "../database/prisma.service";

@Injectable()
export class MembersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(spaceId: string) {
    return this.prisma.spaceMember.findMany({
      where: { spaceId, deletedAt: null },
      include: { user: { select: { id: true, email: true, name: true } } },
    });
  }

  async updateRole(spaceId: string, memberId: string, role: Extract<Role, "editor" | "viewer">) {
    const member = await this.prisma.spaceMember.findFirst({
      where: { id: memberId, spaceId, deletedAt: null },
    });
    if (!member) throw new NotFoundException("Member not found");
    if (member.role === "owner") throw new ForbiddenException("Cannot change the owner's role");
    return this.prisma.spaceMember.update({ where: { id: memberId }, data: { role } });
  }

  async remove(spaceId: string, memberId: string) {
    const member = await this.prisma.spaceMember.findFirst({
      where: { id: memberId, spaceId, deletedAt: null },
    });
    if (!member) throw new NotFoundException("Member not found");
    if (member.role === "owner") throw new ForbiddenException("Cannot remove the owner");
    return this.prisma.spaceMember.update({ where: { id: memberId }, data: { deletedAt: new Date() } });
  }
}
