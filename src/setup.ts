import { INestApplication, ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import helmet from "helmet";
import { ApiExceptionFilter } from "./common/filters/api-exception.filter";

export function setupApplication(app: INestApplication) {
  const config = app.get(ConfigService);
  app.setGlobalPrefix("api/v1");
  app.use(helmet());
  app.enableCors({
    origin: config.getOrThrow<string[]>("CORS_ORIGINS"),
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new ApiExceptionFilter());
  const swagger = new DocumentBuilder()
    .setTitle("TrustFirst Lite API")
    .setDescription(
      "A RESTful API for online seller verification, transaction management and fraud reporting.\n\nVerify Before You Pay. Verification indicates a manual review, not a guarantee of honesty. Social accounts and payment references are user-declared. Complaints do not establish fraud. Use fictional demonstration data only.",
    )
    .setVersion("1.0.0")
    .addBearerAuth(
      {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
        description:
          "Log in and paste accessToken here without the word Bearer.",
      },
      "jwt",
    )
    .addTag("Authentication")
    .addTag("Sellers")
    .addTag("Social Accounts")
    .addTag("Transactions")
    .addTag("Complaints")
    .addTag("Health")
    .build();
  const document = SwaggerModule.createDocument(app, swagger);
  SwaggerModule.setup("api/docs", app, document, {
    jsonDocumentUrl: "/api/docs-json",
    swaggerOptions: {
      persistAuthorization: true,
      docExpansion: "none",
      displayRequestDuration: true,
    },
    customSiteTitle: "TrustFirst Lite — Verify Before You Pay.",
  });
  return document;
}
