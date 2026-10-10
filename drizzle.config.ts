import { defineConfig } from "drizzle-kit";
import { databaseUrl } from "./server/db/url.ts";

export default defineConfig({
  dialect: "postgresql",
  schema: ["./server/db/auth-schema.ts", "./server/modules/*/schema.ts"],
  out: "./server/db/migrations",
  // A direct connection, and the development branch when there is one; see databaseUrl.
  dbCredentials: { url: databaseUrl(process.env, { direct: true }) ?? "" },
});
