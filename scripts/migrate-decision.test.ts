import { describe, expect, test } from "vite-plus/test";
import { migrationDecision } from "./migrate-decision.ts";

const production = "ep-main.eu-central-1.aws.neon.tech";
const branch = "ep-preview.eu-central-1.aws.neon.tech";
const url = (host: string) => `postgresql://user:secret@${host}/neondb?sslmode=require`;

describe("migrationDecision", () => {
  test("production always migrates", () => {
    expect(migrationDecision({ VERCEL_ENV: "production", DATABASE_URL: url(production) })).toEqual({
      migrate: true,
    });
  });

  test("a preview on its own Neon branch migrates that branch", () => {
    expect(
      migrationDecision({
        VERCEL_ENV: "preview",
        DATABASE_URL_UNPOOLED: url(branch),
        PRODUCTION_DATABASE_HOST: production,
      }),
    ).toEqual({ migrate: true });
  });

  test("a preview handed the production database never migrates it", () => {
    const decision = migrationDecision({
      VERCEL_ENV: "preview",
      DATABASE_URL_UNPOOLED: url(production),
      PRODUCTION_DATABASE_HOST: production,
    });

    expect(decision.migrate).toBe(false);
  });

  test("a preview that cannot tell which database it has does not migrate", () => {
    expect(migrationDecision({ VERCEL_ENV: "preview", DATABASE_URL: url(branch) }).migrate).toBe(
      false,
    );
  });

  test("local builds never migrate on their own", () => {
    expect(migrationDecision({ DATABASE_URL: url(production) }).migrate).toBe(false);
    expect(migrationDecision({ VERCEL_ENV: "development" }).migrate).toBe(false);
  });
});
