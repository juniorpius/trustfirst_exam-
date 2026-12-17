export function validateEnvironment(env: Record<string, unknown>) {
  const value = { ...env };
  const fail = (field: string) => {
    throw new Error(`Invalid or missing configuration: ${field}`);
  };
  if (
    !["development", "test", "production"].includes(
      String(env.NODE_ENV ?? "development"),
    )
  )
    fail("NODE_ENV");
  value.NODE_ENV = env.NODE_ENV ?? "development";
  for (const field of ["DATABASE_URL", "DIRECT_URL"]) {
    try {
      const url = new URL(String(env[field]));
      if (
        !["postgresql:", "postgres:"].includes(url.protocol) ||
        !url.hostname ||
        url.pathname.length < 2
      )
        fail(field);
    } catch {
      fail(field);
    }
  }
  const secret = String(env.JWT_SECRET ?? "");
  if (secret.length < 32 || /replace|change.?me|example/i.test(secret))
    fail("JWT_SECRET (use a random secret of at least 32 characters)");
  for (const [key, fallback, min, max] of [
    ["PORT", 3000, 1, 65535],
    ["JWT_EXPIRES_IN_SECONDS", 3600, 60, 86400],
    ["BCRYPT_ROUNDS", 12, 10, 15],
    ["AUTH_RATE_LIMIT", 10, 1, 1000],
    ["AUTH_RATE_TTL_MS", 60000, 1000, 3600000],
  ] as const) {
    const n = Number(env[key] ?? fallback);
    if (!Number.isInteger(n) || n < min || n > max) fail(key);
    value[key] = n;
  }
  const origins = String(
    env.CORS_ORIGINS ?? env.RENDER_EXTERNAL_URL ?? "http://localhost:3000",
  )
    .split(",")
    .map((s) => s.trim());
  for (const origin of origins) {
    try {
      const url = new URL(origin);
      if (!["http:", "https:"].includes(url.protocol) || url.origin !== origin)
        fail("CORS_ORIGINS");
    } catch {
      fail("CORS_ORIGINS");
    }
  }
  value.CORS_ORIGINS = origins;
  return value;
}
