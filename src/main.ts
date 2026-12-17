import "reflect-metadata";
import { Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { setupApplication } from "./setup";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  setupApplication(app);
  app.enableShutdownHooks();
  const port = app.get(ConfigService).getOrThrow<number>("PORT");
  await app.listen(port, "0.0.0.0");
  const publicUrl =
    app.get(ConfigService).get<string>("RENDER_EXTERNAL_URL") ??
    `http://localhost:${port}`;
  Logger.log(
    `TrustFirst Lite ready. Swagger: ${publicUrl}/api/docs`,
    "Bootstrap",
  );
}
void bootstrap().catch(() => {
  // Never print raw startup errors containing connection credentials.
  Logger.error(
    "Startup failed. Check environment configuration and database connectivity.",
    undefined,
    "Bootstrap",
  );
  process.exitCode = 1;
});
