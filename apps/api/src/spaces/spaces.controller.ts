import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { AuthUser } from "../identity/decorators";
import { SpacesService } from "./spaces.service";
import { CreateSpaceDto, UpdateSpaceDto } from "./dto";
import { SpaceGuard } from "./guards/space.guard";
import { SpaceRoles } from "./decorators";

@ApiTags("spaces")
@ApiBearerAuth()
@Controller({ path: "spaces", version: "1" })
export class SpacesController {
  constructor(private readonly spaces: SpacesService) {}

  @Post()
  @ApiOperation({ summary: "Create a space (caller becomes owner)" })
  create(@AuthUser("id") userId: string, @Body() dto: CreateSpaceDto) {
    return this.spaces.create(userId, dto);
  }

  @Get()
  @ApiOperation({ summary: "List spaces the caller belongs to" })
  list(@AuthUser("id") userId: string) {
    return this.spaces.listForUser(userId);
  }

  @Get(":spaceId")
  @ApiOperation({ summary: "Get one space the caller belongs to" })
  findOne(@AuthUser("id") userId: string, @Param("spaceId") spaceId: string) {
    return this.spaces.findOneForUser(userId, spaceId);
  }

  @Patch(":spaceId")
  @UseGuards(SpaceGuard)
  @SpaceRoles("owner", "editor")
  @ApiOperation({ summary: "Rename a space" })
  update(@Param("spaceId") spaceId: string, @Body() dto: UpdateSpaceDto) {
    return this.spaces.update(spaceId, dto);
  }

  @Delete(":spaceId")
  @UseGuards(SpaceGuard)
  @SpaceRoles("owner")
  @ApiOperation({ summary: "Soft-delete a space (owner only)" })
  remove(@AuthUser("id") userId: string, @Param("spaceId") spaceId: string) {
    return this.spaces.softDelete(spaceId, userId);
  }
}
