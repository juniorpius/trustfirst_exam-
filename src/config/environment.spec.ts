import { validateEnvironment } from "./environment";

describe("Hosting environment configuration", () => {
  const required = {
    DATABASE_URL: "postgresql://test:test@localhost:5432/trustfirst_test",
    DIRECT_URL: "postgresql://test:test@localhost:5432/trustfirst_test",
    JWT_SECRET: "test-only-signing-secret-longer-than-32-characters",
  };

  it("uses the local Swagger origin during development", () => {
    expect(validateEnvironment(required).CORS_ORIGINS).toEqual([
      "http://localhost:3000",
    ]);
  });

  it("uses the deployed Render origin when no CORS override is supplied", () => {
    const config = validateEnvironment({
      ...required,
      NODE_ENV: "production",
      PORT: "10000",
      RENDER_EXTERNAL_URL: "https://trustfirst-hosting-test.onrender.com",
    });
    expect(config.PORT).toBe(10000);
    expect(config.CORS_ORIGINS).toEqual([
      "https://trustfirst-hosting-test.onrender.com",
    ]);
  });

  it("respects explicitly configured origins", () => {
    const config = validateEnvironment({
      ...required,
      RENDER_EXTERNAL_URL: "https://trustfirst-hosting-test.onrender.com",
      CORS_ORIGINS: "https://shop.example.org,https://admin.example.org",
    });
    expect(config.CORS_ORIGINS).toEqual([
      "https://shop.example.org",
      "https://admin.example.org",
    ]);
  });

  it.each(["*", "javascript:alert(1)", "https://shop.example.org/private"])(
    "rejects an unsafe or invalid CORS origin: %s",
    (origin) => {
      expect(() =>
        validateEnvironment({ ...required, CORS_ORIGINS: origin }),
      ).toThrow("CORS_ORIGINS");
    },
  );
});
