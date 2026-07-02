import { Module } from "@nestjs/common";
import { SpacesService } from "./spaces.service";
import { SpacesController } from "./spaces.controller";
import { MembersService } from "./members.service";
import { MembersController } from "./members.controller";
import { SpaceGuard } from "./guards/space.guard";

@Module({
  controllers: [SpacesController, MembersController],
  providers: [SpacesService, MembersService, SpaceGuard],
  exports: [SpacesService],
})
export class SpacesModule {}
