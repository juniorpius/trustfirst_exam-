import { PrismaPg } from "@prisma/adapter-pg";

export function createDatabaseAdapter(
  connectionString = process.env.DATABASE_URL,
) {
  if (!connectionString) throw new Error("DATABASE_URL is required.");
  const url = new URL(connectionString);
  // Preserve local non-TLS development; validate certificates for TLS databases.
  if (
    ["require", "verify-ca", "verify-full"].includes(
      url.searchParams.get("sslmode") ?? "",
    )
  )
    url.searchParams.set("sslmode", "verify-full");
  return new PrismaPg({
    connectionString: url.toString(),
    max: 5,
    connectionTimeoutMillis: 15000,
    idleTimeoutMillis: 30000,
    enableChannelBinding: true,
  });
}
