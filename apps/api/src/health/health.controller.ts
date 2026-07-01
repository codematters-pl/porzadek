import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";

@ApiTags("health")
@Controller({ path: "health", version: "1" })
export class HealthController {
  @Get()
  @ApiOperation({ summary: "Liveness check" })
  check(): { status: "ok" } {
    return { status: "ok" };
  }
}
