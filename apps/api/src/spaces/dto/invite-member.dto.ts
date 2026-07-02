import { ApiProperty } from "@nestjs/swagger";
import { IsEmail, IsIn, IsOptional } from "class-validator";
import type { Role } from "@porzadek/database";

const INVITE_ROLES = ["editor", "viewer"] as const;

export class InviteMemberDto {
  @ApiProperty({ enum: INVITE_ROLES, example: "editor" })
  @IsIn(INVITE_ROLES)
  role: Extract<Role, "editor" | "viewer">;

  @ApiProperty({ required: false, example: "friend@example.com" })
  @IsOptional()
  @IsEmail()
  email?: string;
}
