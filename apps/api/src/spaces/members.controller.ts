import { Body, Controller, Delete, Get, Param, Patch, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { SpaceGuard } from "./guards/space.guard";
import { SpaceRoles } from "./decorators";
import { MembersService } from "./members.service";
import { UpdateMemberRoleDto } from "./dto";

@ApiTags("members")
@ApiBearerAuth()
@UseGuards(SpaceGuard)
@Controller({ path: "spaces/:spaceId/members", version: "1" })
export class MembersController {
  constructor(private readonly members: MembersService) {}

  @Get()
  @ApiOperation({ summary: "List members of a space" })
  list(@Param("spaceId") spaceId: string) {
    return this.members.list(spaceId);
  }

  @Patch(":memberId")
  @SpaceRoles("owner")
  @ApiOperation({ summary: "Change a member's role (owner only)" })
  updateRole(
    @Param("spaceId") spaceId: string,
    @Param("memberId") memberId: string,
    @Body() dto: UpdateMemberRoleDto,
  ) {
    return this.members.updateRole(spaceId, memberId, dto.role);
  }

  @Delete(":memberId")
  @SpaceRoles("owner")
  @ApiOperation({ summary: "Remove a member (owner only)" })
  remove(@Param("spaceId") spaceId: string, @Param("memberId") memberId: string) {
    return this.members.remove(spaceId, memberId);
  }
}
