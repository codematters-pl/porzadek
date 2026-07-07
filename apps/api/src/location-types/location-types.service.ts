import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";
import type { CreateLocationTypeDto, UpdateLocationTypeDto } from "./dto";

@Injectable()
export class LocationTypesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(spaceId: string, dto: CreateLocationTypeDto) {
    return this.prisma.locationType.create({
      data: { spaceId, name: dto.name, icon: dto.icon ?? null },
    });
  }

  async list(spaceId: string) {
    return this.prisma.locationType.findMany({
      where: { spaceId, deletedAt: null },
      orderBy: { name: "asc" },
    });
  }

  private async findOwned(spaceId: string, id: string) {
    const found = await this.prisma.locationType.findFirst({
      where: { id, spaceId, deletedAt: null },
    });
    if (!found) throw new NotFoundException("Location type not found");
    return found;
  }

  async update(spaceId: string, id: string, dto: UpdateLocationTypeDto) {
    await this.findOwned(spaceId, id);
    return this.prisma.locationType.update({
      where: { id },
      data: { name: dto.name, icon: dto.icon },
    });
  }

  async remove(spaceId: string, id: string) {
    await this.findOwned(spaceId, id);
    return this.prisma.locationType.update({ where: { id }, data: { deletedAt: new Date() } });
  }
}
