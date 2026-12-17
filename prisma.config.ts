import "dotenv/config";
import { defineConfig, env } from "prisma/config";

// The CLI uses the direct connection; PrismaService uses the runtime pool.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
  datasource: { url: env("DIRECT_URL") },
});
