import { describe, expect, it } from "vitest";
import {
  getValidatedDatabaseUrl,
  validateSecurityEnvironment,
} from "./env";

describe("environment validation", () => {
  it("accepts valid postgres database URLs", () => {
    const url = getValidatedDatabaseUrl({
      DATABASE_URL: "postgres://user:pass@localhost:5432/app",
    });
    expect(url).toBe("postgres://user:pass@localhost:5432/app");
  });

  it("rejects missing database URL", () => {
    expect(() => getValidatedDatabaseUrl({ DATABASE_URL: undefined })).toThrow(
      /DATABASE_URL/i,
    );
  });

  it("rejects non-postgres database URL protocols", () => {
    expect(() =>
      getValidatedDatabaseUrl({
        DATABASE_URL: "https://example.com/not-a-db",
      }),
    ).toThrow(/postgres/i);
  });

  it("requires a strong session secret in production", () => {
    expect(() =>
      validateSecurityEnvironment({
        DATABASE_URL: "postgres://user:pass@localhost:5432/app",
        NODE_ENV: "production",
        SESSION_SECRET: "too-short",
      }),
    ).toThrow(/SESSION_SECRET/i);
  });

  it("allows short or missing session secret in development", () => {
    const validated = validateSecurityEnvironment({
      DATABASE_URL: "postgres://user:pass@localhost:5432/app",
      NODE_ENV: "development",
      SESSION_SECRET: "short",
    });
    expect(validated.hasValidSessionSecret).toBe(false);
    expect(validated.isProductionEnv).toBe(false);
  });
});
