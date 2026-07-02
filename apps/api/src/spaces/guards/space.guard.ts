import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Role } from "@porzadek/database";
import { PrismaService } from "../../database/prisma.service";
import { SPACE_ROLES_KEY, type SpaceMembershipContext } from "../decorators";

@Injectable()
export class SpaceGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{
      params: { spaceId: string };
      user: { id: string };
      spaceMembership?: SpaceMembershipContext;
    }>();
    const spaceId = request.params.spaceId;
    const userId = request.user.id;

    const membership = await this.prisma.spaceMember.findFirst({
      where: { spaceId, userId, deletedAt: null, space: { deletedAt: null } },
    });
    if (!membership) throw new NotFoundException("Space not found");

    const requiredRoles = this.reflector.getAllAndOverride<Role[] | undefined>(SPACE_ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (requiredRoles?.length && !requiredRoles.includes(membership.role)) {
      throw new ForbiddenException("Insufficient role for this space");
    }

    request.spaceMembership = {
      spaceId,
      userId,
      role: membership.role,
      isOwner: membership.role === "owner",
      canEdit: membership.role === "owner" || membership.role === "editor",
    };
    return true;
  }
}
