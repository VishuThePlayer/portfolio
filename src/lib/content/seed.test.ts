import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { validateFile } from "../../../shared/content/validate";

// The same check the build runs, so a mistake in a content file fails `npm test` too.
describe("content/seed", () => {
  const files = readdirSync("content/seed", { recursive: true, encoding: "utf8" })
    .map((file) => `content/seed/${file.replaceAll("\\", "/")}`)
    .filter((file) => /\.(json|md)$/.test(file));

  it("has content", () => {
    expect(files).toContain("content/seed/site.json");
  });

  it.each(files)("%s is valid", (file) => {
    expect(validateFile(file, readFileSync(file, "utf8"))).toEqual([]);
  });
});
