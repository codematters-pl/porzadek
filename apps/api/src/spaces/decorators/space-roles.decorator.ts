import { createParamDecorator, type ExecutionContext, SetMetadata } from "@nestjs/common";
import type { Role } from "@porzadek/database";

export const SPACE_ROLES_KEY = "space:roles";
export const SpaceRoles = (...roles: Role[]) => SetMetadata(SPACE_ROLES_KEY, roles);

export interface SpaceMembershipContext {
  spaceId: string;
  userId: string;
  role: Role;
  isOwner: boolean;
  canEdit: boolean; // owner or editor
}

export const SpaceMembership = createParamDecorator(
  (
    data: keyof SpaceMembershipContext | undefined,
    ctx: ExecutionContext,
  ): SpaceMembershipContext | SpaceMembershipContext[keyof SpaceMembershipContext] => {
    const request = ctx.switchToHttp().getRequest<{ spaceMembership: SpaceMembershipContext }>();
    return data ? request.spaceMembership[data] : request.spaceMembership;
  },
);
