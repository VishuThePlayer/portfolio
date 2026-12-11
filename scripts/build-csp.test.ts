import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { addScriptPolicy, inlineScriptHashes } from "./build-csp.mjs";

const hashOf = (code: string) => `'sha256-${createHash("sha256").update(code).digest("base64")}'`;
const page = (body: string) => `<!DOCTYPE html><html><head><meta charSet="utf-8"/><title>t</title></head><body>${body}</body></html>`;

describe("the script policy", () => {
  it("lists each inline script once, by the hash of exactly what is between its tags", () => {
    const html = page(`<script>one()</script><script id="_R_">two("é")\n</script><script type="text/javascript">one()</script>`);
    expect(inlineScriptHashes(html)).toEqual([hashOf("one()"), hashOf('two("é")\n')]);
  });

  it("leaves out scripts that load a file and blocks of data, which it doesn't apply to", () => {
    const html = page(`<script src="/a.js"></script><script async="" src="/b.js"></script><script type="application/ld+json">{"a":1}</script><script type="text/plain">x</script>`);
    expect(inlineScriptHashes(html)).toEqual([]);
    expect(addScriptPolicy(html)).toContain(`content="script-src 'self'"`);
  });

  it("goes straight after the charset, before any script", () => {
    const html = addScriptPolicy(page("<script>go()</script>"));
    expect(html).toContain(`<head><meta charSet="utf-8"/><meta http-equiv="Content-Security-Policy" content="script-src 'self' ${hashOf("go()")}"/><title>`);
  });

  it("refuses a page it could not protect", () => {
    expect(() => addScriptPolicy("<html><head></head></html>")).toThrow("charset");
    expect(() => addScriptPolicy(`<html><head><script>early()</script><meta charset="utf-8"></head></html>`)).toThrow("before the policy");
  });
});
