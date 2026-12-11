import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

// Test helpers that need Node. Plain JavaScript, because the Worker's TypeScript settings have no Node types.

/** An in-memory SQLite database with the real migrations applied, behind the part of the D1 interface the Worker uses. */
export function createTestDb() {
  const db = new DatabaseSync(":memory:");
  for (const { sql } of readMigrations()) db.exec(sql);

  const statement = (sql, values = []) => ({
    reads: /^\s*SELECT/i.test(sql),
    bind: (...bound) => statement(sql, bound),
    first: async () => db.prepare(sql).get(...values) ?? null,
    all: async () => ({ success: true, results: db.prepare(sql).all(...values), meta: {} }),
    run: async () => ({ success: true, results: [], meta: { changes: Number(db.prepare(sql).run(...values).changes) } }),
  });

  return {
    prepare: (sql) => statement(sql),
    batch: async (statements) => {
      const results = [];
      // As D1 does, a batch answers each query with its rows and each write with its change count.
      for (const each of statements) results.push(await (each.reads ? each.all() : each.run()));
      return results;
    },
  };
}

/** Every migration, in the order it is applied. */
export const readMigrations = () =>
  readdirSync("worker/migrations")
    .sort()
    .map((name) => ({ name, sql: readFileSync(`worker/migrations/${name}`, "utf8") }));

/** Reads a file from the repository, e.g. a seed file to use as a valid example. */
export const readRepoFile = (path) => readFileSync(path, "utf8");
