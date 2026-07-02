import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Public } from "../identity/decorators";

@ApiTags("health")
@Controller({ path: "health", version: "1" })
export class HealthController {
  @Get()
  @ApiOperation({ summary: "Liveness check" })
  @Public()
  check(): { status: "ok" } {
    return { status: "ok" };
  }
}
