import { ApiProperty } from "@nestjs/swagger";
import { IsIn } from "class-validator";
import type { Role } from "@porzadek/database";

const ASSIGNABLE_ROLES = ["editor", "viewer"] as const;

export class UpdateMemberRoleDto {
  @ApiProperty({ enum: ASSIGNABLE_ROLES, example: "editor" })
  @IsIn(ASSIGNABLE_ROLES)
  role: Extract<Role, "editor" | "viewer">;
}
