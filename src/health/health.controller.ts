import { Controller, Get, Res } from "@nestjs/common";
import { ApiResponse, ApiTags } from "@nestjs/swagger";
import { Response } from "express";
import { ApiEndpoint } from "../common/decorators/api-endpoint.decorator";
import { HealthService } from "./health.service";

@ApiTags("Health")
@Controller("health")
export class HealthController {
  constructor(private readonly health: HealthService) {}
  @Get()
  @ApiEndpoint({
    summary: "Check application and database connectivity",
    description:
      "Deployment readiness check. Returns no hostnames, credentials, database names or internal errors. HTTP 503 if the database is unavailable.",
    public: true,
    example: { status: "ok", application: "up", database: "up" },
  })
  @ApiResponse({
    status: 503,
    description: "Database unavailable.",
    schema: {
      example: { status: "degraded", application: "up", database: "down" },
    },
  })
  async check(@Res({ passthrough: true }) response: Response) {
    const result = await this.health.check();
    if (result.status !== "ok") response.status(503);
    return result;
  }
}
