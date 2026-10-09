import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: ["./server/db/auth-schema.ts", "./server/modules/*/schema.ts"],
  out: "./server/db/migrations",
  // Migrations take a direct connection: DDL through Neon's pooler (PgBouncer in
  // transaction mode) can fail on session-level settings drizzle-kit relies on.
  dbCredentials: { url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? "" },
});
