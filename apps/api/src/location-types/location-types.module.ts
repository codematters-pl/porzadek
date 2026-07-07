import { Module } from "@nestjs/common";
import { SpacesModule } from "../spaces/spaces.module";
import { LocationTypesService } from "./location-types.service";
import { LocationTypesController } from "./location-types.controller";

@Module({
  imports: [SpacesModule],
  controllers: [LocationTypesController],
  providers: [LocationTypesService],
  exports: [LocationTypesService],
})
export class LocationTypesModule {}
