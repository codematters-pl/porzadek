import { Global, Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { SupabaseAuthProvider } from "./auth.provider";
import { UsersService } from "./users.service";
import { AuthGuard } from "./auth.guard";

@Global()
@Module({
  providers: [SupabaseAuthProvider, UsersService, { provide: APP_GUARD, useClass: AuthGuard }],
  exports: [SupabaseAuthProvider, UsersService],
})
export class IdentityModule {}
