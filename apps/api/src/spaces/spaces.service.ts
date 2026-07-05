import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";
import type { CreateSpaceDto, UpdateSpaceDto } from "./dto";

@Injectable()
export class SpacesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateSpaceDto) {
    return this.prisma.$transaction(async (tx) => {
      const space = await tx.space.create({ data: { name: dto.name, ownerId: userId } });
      await tx.spaceMember.create({ data: { spaceId: space.id, userId, role: "owner" } });
      return space;
    });
  }

  async listForUser(userId: string) {
    return this.prisma.space.findMany({
      where: { deletedAt: null, members: { some: { userId, deletedAt: null } } },
      orderBy: { createdAt: "asc" },
    });
  }

  async findOneForUser(userId: string, spaceId: string) {
    const space = await this.prisma.space.findFirst({
      where: {
        id: spaceId,
        deletedAt: null,
        members: { some: { userId, deletedAt: null } },
      },
    });
    if (!space) throw new NotFoundException("Space not found");
    return space;
  }

  async update(spaceId: string, dto: UpdateSpaceDto) {
    return this.prisma.space.update({ where: { id: spaceId }, data: { name: dto.name } });
  }

  async softDelete(spaceId: string, requesterId: string) {
    const space = await this.prisma.space.findUnique({ where: { id: spaceId } });
    if (!space || space.deletedAt) throw new NotFoundException("Space not found");
    if (space.ownerId !== requesterId) {
      throw new ForbiddenException("Only the owner can delete a space");
    }
    return this.prisma.space.update({ where: { id: spaceId }, data: { deletedAt: new Date() } });
  }
}
