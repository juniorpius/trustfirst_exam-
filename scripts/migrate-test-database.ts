import "dotenv/config";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const target = process.env.TEST_DATABASE_URL;
if (!target) throw new Error("Set TEST_DATABASE_URL in your environment.");
const url = new URL(target);
if (
  !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
  !url.pathname.endsWith("_test")
)
  throw new Error(
    "Test migrations require a local database with a name ending in _test.",
  );
const result = spawnSync(
  process.execPath,
  [resolve("node_modules/prisma/build/index.js"), "migrate", "deploy"],
  {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: target, DIRECT_URL: target },
  },
);
if (result.error) {
  console.error("Could not start test database migration.");
  process.exitCode = 1;
} else process.exitCode = result.status ?? 1;
