import { Body, Controller, Param, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { AuthUser } from "../identity/decorators";
import { SpaceGuard } from "./guards/space.guard";
import { SpaceRoles } from "./decorators";
import { InvitesService } from "./invites.service";
import { AcceptInviteDto, InviteMemberDto } from "./dto";

@ApiTags("invites")
@ApiBearerAuth()
@Controller({ version: "1" })
export class InvitesController {
  constructor(private readonly invites: InvitesService) {}

  @Post("spaces/:spaceId/invites")
  @UseGuards(SpaceGuard)
  @SpaceRoles("owner")
  @ApiOperation({ summary: "Create an invite link for a space (owner only)" })
  create(@Param("spaceId") spaceId: string, @Body() dto: InviteMemberDto) {
    return this.invites.create(spaceId, dto);
  }

  @Post("invites/accept")
  @ApiOperation({ summary: "Accept an invite with its plaintext token" })
  accept(@AuthUser("id") userId: string, @Body() dto: AcceptInviteDto) {
    return this.invites.accept(userId, dto.token);
  }
}
