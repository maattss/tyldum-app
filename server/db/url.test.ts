import { describe, expect, test } from "vite-plus/test";
import { databaseUrl } from "./url.js";

const production = {
  DATABASE_URL: "postgresql://u:p@ep-main-pooler.eu-central-1.aws.neon.tech/db",
  DATABASE_URL_UNPOOLED: "postgresql://u:p@ep-main.eu-central-1.aws.neon.tech/db",
};
const development = "postgresql://u:p@ep-dev-pooler.eu-central-1.aws.neon.tech/db?sslmode=require";

describe("databaseUrl", () => {
  test("uses the shared database when there is no development branch", () => {
    expect(databaseUrl(production)).toBe(production.DATABASE_URL);
    expect(databaseUrl(production, { direct: true })).toBe(production.DATABASE_URL_UNPOOLED);
  });

  test("prefers the development branch over the shared database", () => {
    const env = { ...production, DEVELOPMENT_DATABASE_URL: development };

    expect(databaseUrl(env)).toBe(development);
    expect(databaseUrl(env, { direct: true })).toBe(
      "postgresql://u:p@ep-dev.eu-central-1.aws.neon.tech/db?sslmode=require",
    );
  });

  test("falls back to the pooled URL for migrations when there is no direct one", () => {
    expect(databaseUrl({ DATABASE_URL: production.DATABASE_URL }, { direct: true })).toBe(
      production.DATABASE_URL,
    );
  });

  test("is undefined when nothing is configured", () => {
    expect(databaseUrl({})).toBeUndefined();
  });
});
