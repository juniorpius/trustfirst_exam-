require("reflect-metadata");
const { NestFactory } = require("@nestjs/core");
const { writeFile, mkdir } = require("node:fs/promises");
// Use compiled Nest classes so constructor decorator metadata is preserved.
const { AppModule } = require("../dist/app.module");
const { setupApplication } = require("../dist/setup");

async function main() {
  const app = await NestFactory.create(AppModule, {
    logger: false,
    abortOnError: false,
  });
  try {
    const document = setupApplication(app);
    await mkdir("docs", { recursive: true });
    await writeFile(
      "docs/openapi.json",
      JSON.stringify(document, null, 2) + "\n",
    );
    console.log("Exported docs/openapi.json");
  } finally {
    await app.close();
  }
}
void main().catch(() => {
  console.error("OpenAPI export failed. Check configuration and build output.");
  process.exitCode = 1;
});
