// One database interface, two engines: PostgreSQL (DATABASE_URL) or PGlite (embedded, demo/dev).
// Both run the same SQL migrations in /db/migrations.
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { env } from "./env";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;

export interface Queryable {
  query<T extends Row = Row>(text: string, params?: unknown[]): Promise<{ rows: T[]; rowCount: number }>;
  exec(text: string): Promise<void>;
}
export interface Db extends Queryable {
  tx<T>(fn: (q: Queryable) => Promise<T>): Promise<T>;
}
interface ClosableDb extends Db {
  close(): Promise<void>;
}

const int8 = (v: string) => Number(v); // kobo fits safely in a double (< 9e15)

async function createPg(url: string): Promise<ClosableDb> {
  const { Pool, types } = await import("pg");
  types.setTypeParser(20, int8);
  types.setTypeParser(1700, int8); // numeric: sum(bigint) yields numeric; all values are whole kobo
  const local = /localhost|127\.0\.0\.1/.test(url);
  const ca = env.databaseCa;
  const pool = new Pool({
    connectionString: url,
    max: env.isProd ? 5 : 10,
    idleTimeoutMillis: 10_000,
    ssl: local ? false : ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: env.databaseSslVerify },
  });
  const wrap = (c: { query: (t: string, p?: unknown[]) => Promise<{ rows: Row[]; rowCount: number | null }> }): Queryable => ({
    async query<T extends Row>(text: string, params?: unknown[]) {
      const r = await c.query(text, params);
      return { rows: r.rows as T[], rowCount: r.rowCount ?? 0 };
    },
    async exec(text: string) {
      await c.query(text);
    },
  });
  return {
    ...wrap(pool),
    close: () => pool.end(),
    async tx(fn) {
      const client = await pool.connect();
      try {
        await client.query("begin");
        const out = await fn(wrap(client));
        await client.query("commit");
        return out;
      } catch (e) {
        await client.query("rollback").catch(() => {});
        throw e;
      } finally {
        client.release();
      }
    },
  };
}

async function createPglite(memory: boolean): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  if (!memory) mkdirSync(env.pgliteDir, { recursive: true }); // PGlite won't create parent folders
  // 20 = int8 (bigint), 1700 = numeric (what sum(bigint) returns): all our values are whole kobo.
  const pg = new PGlite(memory ? undefined : env.pgliteDir, { parsers: { 20: int8, 1700: int8 } });
  await pg.waitReady;
  const wrap = (c: {
    query: (t: string, p?: unknown[]) => Promise<{ rows: Row[]; affectedRows?: number; fields: { name: string; dataTypeID: number }[] }>;
    exec: (t: string) => Promise<unknown>;
  }): Queryable => ({
    async query<T extends Row>(text: string, params?: unknown[]) {
      const r = await c.query(text, params);
      // PGlite ignores custom parsers for numeric; sum(bigint) is numeric, so convert here.
      const numeric = r.fields.filter((f) => f.dataTypeID === 1700).map((f) => f.name);
      if (numeric.length) for (const row of r.rows) for (const n of numeric) if (typeof row[n] === "string") row[n] = Number(row[n]);
      // PGlite reports affectedRows = 0 for SELECTs, so prefer the row count when there are rows.
      return { rows: r.rows as T[], rowCount: r.rows.length > 0 ? r.rows.length : (r.affectedRows ?? 0) };
    },
    async exec(text: string) {
      await c.exec(text);
    },
  });
  return {
    ...wrap(pg),
    tx: (fn) => pg.transaction((t) => fn(wrap(t))),
  };
}

export async function migrate(db: Db): Promise<void> {
  await db.exec(
    "create table if not exists schema_migrations (id text primary key, applied_at timestamptz not null default now())",
  );
  const dir = path.join(process.cwd(), "db", "migrations");
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  for (const f of files) {
    await db.tx(async (q) => {
      await q.query("select pg_advisory_xact_lock(727272)");
      const done = await q.query("select 1 from schema_migrations where id = $1", [f]);
      if (done.rowCount) return;
      await q.exec(readFileSync(path.join(dir, f), "utf8"));
      await q.query("insert into schema_migrations (id) values ($1)", [f]);
    });
  }
}

/** A fresh in-memory migrated database (tests). */
export async function createTestDb(): Promise<Db> {
  const db = await createPglite(true);
  await migrate(db);
  return db;
}

/** Test helper: wipe all data (keeps schema and settings, re-creates the platform wallet). */
export async function resetTestDb(db: Db): Promise<void> {
  await db.exec(`
    truncate profiles, wallets, virtual_accounts, payees, payments, transactions, wallet_ledger,
      trips, charges, settlements, problem_reports, webhook_events, audit_log, rate_limits, mock_novac, feedback
      restart identity cascade;
    alter sequence merchant_code_seq restart with 1;
    alter sequence receipt_seq restart with 100001;
    insert into wallets (owner_kind) values ('platform');
  `);
}

declare global {
  var __oaupassDb: Promise<Db> | undefined;
}

async function boot(): Promise<Db> {
  let db: Db;
  if (env.databaseUrl) {
    db = await createPg(env.databaseUrl);
    if (env.databaseUrlUnpooled && env.databaseUrlUnpooled !== env.databaseUrl) {
      const migrationDb = await createPg(env.databaseUrlUnpooled);
      try {
        await migrate(migrationDb);
      } finally {
        await migrationDb.close();
      }
    } else {
      await migrate(db);
    }
  } else {
    if (env.isProd && !env.demoMode) {
      throw new Error("DATABASE_URL is required in production (or set DEMO_MODE=true for a demo deploy).");
    }
    db = await createPglite(false);
    await migrate(db);
  }
  if (env.demoMode) {
    const { seedDemo } = await import("./seed");
    await seedDemo(db);
  }
  return db;
}

/** Singleton, migrated database handle. */
export function getDb(): Promise<Db> {
  if (!globalThis.__oaupassDb) {
    globalThis.__oaupassDb = boot().catch((e) => {
      globalThis.__oaupassDb = undefined; // allow a retry on the next request
      throw e;
    });
  }
  return globalThis.__oaupassDb;
}
