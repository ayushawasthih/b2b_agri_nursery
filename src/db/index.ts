import { drizzle, type MySql2Database } from "drizzle-orm/mysql2";
import mysql, { type Pool } from "mysql2/promise";
import * as schema from "./schema";

export type NurseryDatabase = MySql2Database<typeof schema>;

declare global {
  // eslint-disable-next-line no-var
  var __nurseryMysqlPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __nurseryDrizzleDb: NurseryDatabase | undefined;
}

const isBuildPhase = process.env.NEXT_PHASE === "phase-production-build";

const POOL_OPTIONS = {
  connectionLimit: 3, // Hostinger Web Premium (80 NPROC) safety cap
  maxIdle: isBuildPhase ? 0 : 3,
  idleTimeout: isBuildPhase ? 1_000 : 15_000,
  connectTimeout: 5_000,
  waitForConnections: true,
  queueLimit: 0,
  enableKeepAlive: !isBuildPhase,
  keepAliveInitialDelay: 10_000,
} as const;

export function hasDiscreteDbConfig(): boolean {
  const hasUserAndDb = Boolean(
    process.env.DB_USER?.trim() && process.env.DB_NAME?.trim()
  );
  const hasHostOnly = Boolean(
    process.env.DB_HOST?.trim() && !process.env.DATABASE_URL?.trim()
  );
  return hasUserAndDb || hasHostOnly;
}

export function isDatabaseConfigured(): boolean {
  return (
    hasDiscreteDbConfig() ||
    Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0)
  );
}

function createPool(): Pool {
  // Prefer discrete object credentials so special characters (@, #, %) in passwords never break URI parsing.
  if (hasDiscreteDbConfig()) {
    const parsedPort = Number(process.env.DB_PORT ?? "3306");
    return mysql.createPool({
      host: process.env.DB_HOST?.trim() || "127.0.0.1",
      port: Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 3306,
      user: process.env.DB_USER?.trim() || "root",
      password: process.env.DB_PASSWORD ?? "",
      database: process.env.DB_NAME?.trim() || "hi_tech_nursery",
      charset: "utf8mb4",
      ...POOL_OPTIONS,
    });
  }

  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (databaseUrl) {
    return mysql.createPool({
      uri: databaseUrl,
      ...POOL_OPTIONS,
    });
  }

  return mysql.createPool({
    host: "127.0.0.1",
    port: 3306,
    user: "root",
    password: "",
    database: "hi_tech_nursery",
    charset: "utf8mb4",
    ...POOL_OPTIONS,
  });
}

export function getPool(): Pool {
  if (!globalThis.__nurseryMysqlPool) {
    globalThis.__nurseryMysqlPool = createPool();
  }
  return globalThis.__nurseryMysqlPool;
}

export function getDb(): NurseryDatabase {
  if (!globalThis.__nurseryDrizzleDb) {
    globalThis.__nurseryDrizzleDb = drizzle(getPool(), {
      schema,
      mode: "default",
    });
  }
  return globalThis.__nurseryDrizzleDb;
}

// Lazy singleton proxy so importing `db` during static builds never opens sockets prematurely.
export const db: NurseryDatabase = new Proxy({} as NurseryDatabase, {
  get(_target, prop, receiver) {
    const instance = getDb();
    const value = Reflect.get(instance, prop, receiver);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});

export * from "./schema";
