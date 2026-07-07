import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { SpaceGuard } from "../spaces/guards/space.guard";
import { SpaceRoles } from "../spaces/decorators";
import { LocationTypesService } from "./location-types.service";
import { CreateLocationTypeDto, UpdateLocationTypeDto } from "./dto";

@ApiTags("location-types")
@ApiBearerAuth()
@UseGuards(SpaceGuard)
@Controller({ path: "spaces/:spaceId/location-types", version: "1" })
export class LocationTypesController {
  constructor(private readonly service: LocationTypesService) {}

  @Get()
  @ApiOperation({ summary: "List a space's location types" })
  list(@Param("spaceId") spaceId: string) {
    return this.service.list(spaceId);
  }

  @Post()
  @SpaceRoles("owner", "editor")
  @ApiOperation({ summary: "Create a location type" })
  create(@Param("spaceId") spaceId: string, @Body() dto: CreateLocationTypeDto) {
    return this.service.create(spaceId, dto);
  }

  @Patch(":id")
  @SpaceRoles("owner", "editor")
  @ApiOperation({ summary: "Update a location type" })
  update(@Param("spaceId") spaceId: string, @Param("id") id: string, @Body() dto: UpdateLocationTypeDto) {
    return this.service.update(spaceId, id, dto);
  }

  @Delete(":id")
  @SpaceRoles("owner", "editor")
  @ApiOperation({ summary: "Delete a location type" })
  remove(@Param("spaceId") spaceId: string, @Param("id") id: string) {
    return this.service.remove(spaceId, id);
  }
}
