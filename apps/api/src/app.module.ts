import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { DatabaseModule } from "./database/database.module";
import { IdentityModule } from "./identity/identity.module";
import { HealthModule } from "./health/health.module";
import { SpacesModule } from "./spaces/spaces.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: [".env.local", ".env"] }),
    DatabaseModule,
    IdentityModule,
    HealthModule,
    SpacesModule,
  ],
})
export class AppModule {}
