import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

/**
 * A missing DATABASE_URL must never take the whole app down: every caller
 * wraps its queries in try/catch and falls back to the offline catalogue /
 * on-device state, so we only need a syntactically valid URL here.
 */
const databaseUrl =
  process.env.DATABASE_URL ??
  "postgresql://postgres:postgres@127.0.0.1:5432/app_db";

if (!process.env.DATABASE_URL && process.env.NODE_ENV === "development") {
  console.warn("[auralx] DATABASE_URL is not set — using the offline fallback");
}

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

export const pool =
  globalForDb.__arenaNextJsPostgresqlPool ??
  new Pool({
    connectionString: databaseUrl,
    max: 4,
    connectionTimeoutMillis: 4000,
    idleTimeoutMillis: 10000,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.__arenaNextJsPostgresqlPool = pool;
}

export const db = drizzle(pool);
