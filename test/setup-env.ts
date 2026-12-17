import { config } from "dotenv";
config({ quiet: true });
const connection = process.env.TEST_DATABASE_URL;
if (!connection)
  throw new Error(
    "Set TEST_DATABASE_URL to a separate local PostgreSQL database ending in _test. See .env.test.example.",
  );
const url = new URL(connection);
if (
  !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
  !url.pathname.endsWith("_test")
)
  throw new Error(
    "Tests refuse nonlocal databases or database names not ending in _test. Neon/development data is never a test target.",
  );
process.env.DATABASE_URL = connection;
process.env.DIRECT_URL = connection;
process.env.NODE_ENV = "test";
process.env.JWT_SECRET =
  "local-tests-only-secret-which-is-longer-than-32-characters";
process.env.BCRYPT_ROUNDS = "10";
process.env.AUTH_RATE_LIMIT = "4";
process.env.AUTH_RATE_TTL_MS = "60000";
