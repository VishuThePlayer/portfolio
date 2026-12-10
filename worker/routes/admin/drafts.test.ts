import { beforeEach, describe, expect, it } from "vitest";
import type { DraftResponse, DraftsResponse, InvalidResponse } from "../../../shared/admin";
import type { Env } from "../../env";
import { createTestDb, readRepoFile } from "../../test/node.mjs";
import { call, testEnv, writeHeaders } from "../../test/env";

const SITE = "content/seed/site.json";
const siteJson = readRepoFile(SITE);
const BLOB = "a".repeat(40);
const PNG = btoa(String.fromCharCode(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0));

let env: Env;
beforeEach(() => {
  env = testEnv({ ADMIN_AUTH: "dev", DB: createTestDb() });
});

const put = (body: unknown) => call(env, "/api/admin/drafts", { method: "PUT", headers: writeHeaders, body: JSON.stringify(body) });
const list = async () => ((await (await call(env, "/api/admin/drafts")).json()) as DraftsResponse).drafts;
const pathQuery = (path: string) => `/api/admin/drafts?path=${encodeURIComponent(path)}`;

describe("drafts", () => {
  it("starts empty", async () => {
    expect(await list()).toEqual([]);
  });

  it("saves a valid file and returns it", async () => {
    const response = await put({ path: SITE, content: siteJson, baseSha: BLOB });
    expect(response.status).toBe(200);
    const { draft } = (await response.json()) as DraftResponse;
    expect(draft).toMatchObject({ path: SITE, content: siteJson, encoding: "utf8", deleted: false, baseSha: BLOB, hold: false });

    expect(await list()).toHaveLength(1);
    const single = (await (await call(env, pathQuery(SITE))).json()) as DraftResponse;
    expect(single.draft.content).toBe(siteJson);
  });

  it("replaces an earlier draft of the same file", async () => {
    await put({ path: SITE, content: siteJson, baseSha: BLOB });
    await put({ path: SITE, content: siteJson.replace("Software Engineer", "Engineer"), baseSha: BLOB, hold: true });
    const drafts = await list();
    expect(drafts).toHaveLength(1);
    expect(drafts[0].content).toContain('"role": "Engineer"');
    expect(drafts[0].hold).toBe(true);
  });

  it("refuses an invalid file and says why", async () => {
    const response = await put({ path: SITE, content: siteJson.replace('"email": "', '"email": "not an email '), baseSha: BLOB });
    expect(response.status).toBe(422);
    const { issues } = (await response.json()) as InvalidResponse;
    expect(issues[0]).toMatch(/^profile\.email: /);
    expect(await list()).toEqual([]);
  });

  it.each(["package.json", ".github/workflows/deploy.yml", "worker/index.ts", "content/seed/../../wrangler.jsonc", "public/_headers", "public/media/x.svg"])(
    "refuses to write %s",
    async (path) => {
      expect((await put({ path, content: "{}" })).status).toBe(422);
      expect((await put({ path, content: "", deleted: true, baseSha: BLOB })).status).toBe(422);
      expect(await list()).toEqual([]);
    },
  );

  it("refuses a body of the wrong shape", async () => {
    expect((await put({ path: SITE })).status).toBe(400);
    expect((await put({ path: SITE, content: siteJson, baseSha: "main" })).status).toBe(400);
    expect((await call(env, "/api/admin/drafts", { method: "PUT", headers: writeHeaders, body: "not json" })).status).toBe(400);
  });

  it("stores an image as base64 and leaves its bytes out of the list", async () => {
    expect((await put({ path: "public/media/shot.png", content: PNG, encoding: "base64" })).status).toBe(200);
    expect((await list())[0]).toMatchObject({ path: "public/media/shot.png", content: null, encoding: "base64" });
    const single = (await (await call(env, pathQuery("public/media/shot.png"))).json()) as DraftResponse;
    expect(single.draft.content).toBe(PNG);
  });

  it("marks a published post for deletion, but not a singleton file or an unpublished one", async () => {
    const post = "content/seed/posts/old-post.md";
    expect((await put({ path: post, content: "", deleted: true, baseSha: BLOB })).status).toBe(200);
    expect((await list())[0]).toMatchObject({ path: post, deleted: true, content: "" });

    expect((await put({ path: SITE, content: "", deleted: true, baseSha: BLOB })).status).toBe(422);
    expect((await put({ path: "content/seed/posts/new-post.md", content: "", deleted: true })).status).toBe(422);
  });

  it("discards a draft", async () => {
    await put({ path: SITE, content: siteJson, baseSha: BLOB });
    const discard = () => call(env, pathQuery(SITE), { method: "DELETE", headers: writeHeaders });
    expect((await discard()).status).toBe(200);
    expect(await list()).toEqual([]);
    expect((await discard()).status).toBe(404);
    expect((await call(env, pathQuery(SITE))).status).toBe(404);
  });

  it("keeps a record of what was done", async () => {
    await put({ path: SITE, content: siteJson, baseSha: BLOB });
    await call(env, pathQuery(SITE), { method: "DELETE", headers: writeHeaders });
    const { results } = await env.DB.prepare("SELECT action, path FROM admin_audit ORDER BY rowid").all();
    expect(results).toEqual([
      { action: "draft.save", path: SITE },
      { action: "draft.discard", path: SITE },
    ]);
  });
});
