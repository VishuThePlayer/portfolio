import { describe, expect, it } from "vitest";
import { readMigrations } from "./test/node.mjs";

// A deploy applies new migrations first and replaces the Worker second. So every migration runs
// while the previous Worker is still answering requests, and stays applied if the deploy then
// fails. That is safe as long as a migration only adds things. Taking something away needs two
// deploys: one that stops using it, and a later one whose migration removes it.

const REMOVES = /\b(DROP\s+(TABLE|COLUMN|INDEX)|RENAME\s+(TO|COLUMN)|DELETE\s+FROM|UPDATE\s+\w+\s+SET)\b/i;
const MARKER = "-- Safe to remove:";
const withoutComments = (sql: string) => sql.replace(/--.*$/gm, "");

describe("migrations", () => {
  it.each(readMigrations())("$name only adds, or says why removing is safe", ({ sql }) => {
    if (!REMOVES.test(withoutComments(sql))) return;
    expect(sql, `This migration removes or rewrites something. If no deployed Worker still uses it, say so on a line starting "${MARKER}".`).toContain(MARKER);
  });

  it("are numbered without gaps or repeats, since they are applied in name order", () => {
    const numbers = readMigrations().map(({ name }) => Number(name.slice(0, 4)));
    expect(numbers).toEqual(numbers.map((_, index) => index + 1));
  });
});
