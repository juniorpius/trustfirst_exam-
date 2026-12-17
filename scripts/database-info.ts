import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { createDatabaseAdapter } from "../src/prisma/adapter";
const prisma = new PrismaClient({ adapter: createDatabaseAdapter() });
async function main() {
  try {
    const tables = await prisma.$queryRaw<
      { table_name: string }[]
    >`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name`;
    console.log(
      JSON.stringify({
        connected: true,
        publicTables: tables.map((t) => t.table_name),
      }),
    );
  } finally {
    await prisma.$disconnect();
  }
}
void main().catch((error: unknown) => {
  const detail = error as {
    name?: string;
    errorCode?: string;
    code?: string;
    message?: string;
  };
  let reason = String(detail.message ?? "Connection failed.");
  for (const key of ["DATABASE_URL", "DIRECT_URL"]) {
    const connection = process.env[key];
    if (connection) {
      reason = reason.split(connection).join("[redacted connection]");
      const password = new URL(connection).password;
      if (password) reason = reason.split(password).join("[redacted]");
    }
  }
  console.error(
    JSON.stringify({
      connected: false,
      type: detail.name,
      code: detail.errorCode ?? detail.code,
      reason,
    }),
  );
  process.exitCode = 1;
});
