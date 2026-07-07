import { Module } from "@nestjs/common";
import { SpacesService } from "./spaces.service";
import { SpacesController } from "./spaces.controller";
import { MembersService } from "./members.service";
import { MembersController } from "./members.controller";
import { SpaceGuard } from "./guards/space.guard";
import { InvitesService } from "./invites.service";
import { InvitesController } from "./invites.controller";

@Module({
  controllers: [SpacesController, MembersController, InvitesController],
  providers: [SpacesService, MembersService, SpaceGuard, InvitesService],
  exports: [SpacesService, SpaceGuard],
})
export class SpacesModule {}
