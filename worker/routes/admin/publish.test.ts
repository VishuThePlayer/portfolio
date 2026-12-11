import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Baseline, DraftsResponse, PublishHistoryResponse, PublishPlan, PublishResponse } from "../../../shared/admin";
import type { Env } from "../../env";
import { fakeGitHub } from "../../test/fake-github";
import { createTestDb, readRepoFile } from "../../test/node.mjs";
import { ADMIN, call, testEnv, writeHeaders } from "../../test/env";

const SITE = "content/seed/site.json";
const POST = "content/seed/posts/first-post.md";
const OLD_POST = "content/seed/posts/old-post.md";
const siteJson = readRepoFile(SITE);
const post = "---\ntitle: First\nsummary: A post\ndate: 2026-12-20\n---\n\nHello.\n";
const SITE_BLOB = "a".repeat(40);
const OLD_POST_BLOB = "b".repeat(40);

let env: Env;
let github: ReturnType<typeof fakeGitHub>;

beforeEach(() => {
  env = testEnv({ ADMIN_AUTH: "dev", DB: createTestDb(), GITHUB_TOKEN: "test-token", GITHUB_REPO: "owner/site" });
  github = fakeGitHub({ [SITE]: SITE_BLOB, [OLD_POST]: OLD_POST_BLOB, "package.json": "package-blob" });
  vi.stubGlobal("fetch", github.fetch);
});
afterEach(() => vi.unstubAllGlobals());

const save = (body: unknown, on = env) => call(on, `${ADMIN}/drafts`, { method: "PUT", headers: writeHeaders, body: JSON.stringify(body) });
const publish = (query = "", on = env) => call(on, `${ADMIN}/publish${query}`, { method: "POST", headers: writeHeaders, body: "{}" });
const drafts = async (on = env) => ((await (await call(on, `${ADMIN}/drafts`)).json()) as DraftsResponse).drafts;

const PNG = btoa(String.fromCharCode(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4));
const IMAGE = "public/media/shot.png";
const MINUTE = 60_000;

/** The content snapshot a build would have written: the given files, built so long after now. */
function builtWith(files: Baseline["files"], media: Baseline["media"] = {}, builtAfterMs = -MINUTE) {
  const snapshot: Baseline = { commit: null, builtAt: new Date(Date.now() + builtAfterMs).toISOString(), files, media, pending: [] };
  const assets = { fetch: async (url: URL) => (url.pathname === "/_admin/content.json" ? Response.json(snapshot) : new Response("", { status: 404 })) };
  env.ASSETS = assets as unknown as Fetcher;
}
const oldBuild = () => builtWith({ [SITE]: { text: "old site", sha: SITE_BLOB }, [OLD_POST]: { text: "old post", sha: OLD_POST_BLOB } });
const baseline = async () => (await (await call(env, `${ADMIN}/baseline`)).json()) as Baseline;

async function saveThreeDrafts(on = env) {
  await save({ path: SITE, content: siteJson, baseSha: SITE_BLOB }, on);
  await save({ path: POST, content: post }, on);
  await save({ path: OLD_POST, content: "", deleted: true, baseSha: OLD_POST_BLOB }, on);
}

describe("publish", () => {
  it("a dry run says what would happen and changes nothing", async () => {
    await saveThreeDrafts();
    await save({ path: "content/seed/posts/unfinished.md", content: post, hold: true });

    const response = await publish("?dryRun=1");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      files: [
        { path: POST, action: "add" },
        { path: OLD_POST, action: "delete" },
        { path: SITE, action: "update" },
      ],
      held: ["content/seed/posts/unfinished.md"],
      message: `Update 3 content files\n\n- add ${POST}\n- delete ${OLD_POST}\n- update ${SITE}\n`,
    } satisfies PublishPlan);
    expect(github.calls).toEqual([]);
    expect(await drafts()).toHaveLength(4);
  });

  it("without a GitHub token only the dry run works", async () => {
    const noToken = testEnv({ ADMIN_AUTH: "dev", DB: createTestDb(), GITHUB_REPO: "owner/site" });
    await saveThreeDrafts(noToken);

    expect((await publish("?dryRun=1", noToken)).status).toBe(200);
    expect((await publish("", noToken)).status).toBe(501);
    expect(github.calls).toEqual([]);
    expect(await drafts(noToken)).toHaveLength(3);
    const history = (await (await call(noToken, `${ADMIN}/publish`)).json()) as PublishHistoryResponse;
    expect(history).toEqual({ canPublish: false, repo: "owner/site", publishes: [] });
  });

  it("commits the drafts, clears them and records the publish", async () => {
    await saveThreeDrafts();
    await save({ path: "content/seed/posts/unfinished.md", content: post, hold: true });

    const response = await publish();
    expect(response.status).toBe(200);
    const result = (await response.json()) as PublishResponse;
    expect(result.commitSha).toBe(github.head());
    expect(result.repo).toBe("owner/site");

    expect(Object.keys(github.files()).sort()).toEqual([POST, SITE, "package.json"]);
    expect(github.commits.get(result.commitSha)!.message).toMatch(/^Update 3 content files\n/);
    // No trace of how the commit was made.
    expect(github.commits.get(result.commitSha)!.message).not.toMatch(/co-authored|generated|admin/i);

    // The held draft stays; the rest are gone.
    expect((await drafts()).map((draft) => draft.path)).toEqual(["content/seed/posts/unfinished.md"]);

    const history = (await (await call(env, `${ADMIN}/publish`)).json()) as PublishHistoryResponse;
    expect(history.canPublish).toBe(true);
    expect(history.publishes).toMatchObject([{ commitSha: result.commitSha, paths: [POST, OLD_POST, SITE] }]);
    const audit = await env.DB.prepare("SELECT path FROM admin_audit WHERE action = 'publish'").first();
    expect(audit).toEqual({ path: result.commitSha });
  });

  it("answers 409 and keeps the drafts when a file changed on GitHub", async () => {
    await save({ path: SITE, content: siteJson, baseSha: "c".repeat(40) });

    const response = await publish();
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ paths: [SITE] });
    expect(github.writes()).toEqual([]);
    expect(await drafts()).toHaveLength(1);
  });

  it("answers 409 and keeps the drafts when the branch moves mid-publish", async () => {
    await save({ path: SITE, content: siteJson, baseSha: SITE_BLOB });
    github.pushDuringPublish();

    const response = await publish();
    expect(response.status).toBe(409);
    expect(github.head()).toBe("commit-by-someone-else");
    expect(await drafts()).toHaveLength(1);
    expect(((await (await call(env, `${ADMIN}/publish`)).json()) as PublishHistoryResponse).publishes).toEqual([]);
  });

  it("checks every draft again and publishes nothing if one is invalid", async () => {
    await save({ path: SITE, content: siteJson, baseSha: SITE_BLOB });
    // A draft that got into the database before a rule was added.
    await env.DB.prepare("INSERT INTO drafts (path, content, updated_at) VALUES (?, ?, ?)")
      .bind("content/seed/posts/bad.md", "---\ntitle: Bad\nsummary: S\ndate: 2026-12-20\n---\n[x](javascript:alert(1))", "2026-12-10T00:00:00.000Z")
      .run();
    // And one for a path that was never allowed.
    await env.DB.prepare("INSERT INTO drafts (path, content, updated_at) VALUES (?, ?, ?)").bind(".github/workflows/deploy.yml", "x", "2026-12-10T00:00:00.000Z").run();

    for (const query of ["", "?dryRun=1"]) {
      const response = await publish(query);
      expect(response.status).toBe(422);
      const { issues } = (await response.json()) as { issues: string[] };
      expect(issues).toHaveLength(2);
      expect(issues[0]).toMatch(/^\.github\/workflows\/deploy\.yml: /);
      expect(issues[1]).toMatch(/^content\/seed\/posts\/bad\.md: Link /);
    }
    expect(github.calls).toEqual([]);
  });

  it("has nothing to do when every draft is held or there are none", async () => {
    expect((await publish()).status).toBe(400);
    await save({ path: POST, content: post, hold: true });
    expect((await publish()).status).toBe(400);
    expect(github.calls).toEqual([]);
  });

  it("keeps a draft that was saved again while the publish was running", async () => {
    await save({ path: SITE, content: siteJson, baseSha: SITE_BLOB });
    // Change the draft at the moment GitHub is asked for the branch.
    const original = github.fetch;
    let edited = false;
    vi.stubGlobal("fetch", async (...args: Parameters<typeof fetch>) => {
      if (!edited) {
        edited = true;
        await env.DB.prepare("UPDATE drafts SET content = ?, updated_at = ? WHERE path = ?").bind(siteJson.replace("Software Engineer", "Engineer"), "2099-01-01T00:00:00.000Z", SITE).run();
      }
      return original(...args);
    });

    expect((await publish()).status).toBe(200);
    expect((await drafts())[0].content).toContain('"role": "Engineer"');
  });
});

describe("the published content between a publish and its deploy", () => {
  it("is the build's snapshot while nothing has been published since", async () => {
    oldBuild();
    expect(await baseline()).toMatchObject({ files: { [SITE]: { text: "old site", sha: SITE_BLOB } }, pending: [] });
  });

  it("goes on from what was published, before any build contains it", async () => {
    oldBuild();
    await saveThreeDrafts();
    await save({ path: IMAGE, content: PNG, encoding: "base64" });
    await publish();

    const published = github.files();
    const now = await baseline();
    expect(now.files).toEqual({ [SITE]: { text: siteJson, sha: published[SITE] }, [POST]: { text: post, sha: published[POST] } });
    expect(now.media).toEqual({ [IMAGE]: { sha: published[IMAGE] } });
    expect(now.pending.sort()).toEqual([OLD_POST, POST, SITE, IMAGE].sort());

    // The image is not on the site yet, so the admin serves it.
    const image = await call(env, `${ADMIN}/media?path=${encodeURIComponent(IMAGE)}`);
    expect(image.headers.get("Content-Type")).toBe("image/png");

    // A second edit starts from the published file, so publishing it again does not conflict.
    await save({ path: SITE, content: siteJson.replace("Software Engineer", "Engineer"), baseSha: now.files[SITE].sha });
    expect((await publish()).status).toBe(200);
  });

  it("goes back to the snapshot once a build contains the publish", async () => {
    oldBuild();
    await saveThreeDrafts();
    await publish();

    const published = github.files();
    builtWith({ [SITE]: { text: siteJson, sha: published[SITE] }, [POST]: { text: post, sha: published[POST] } });
    expect((await baseline()).pending).toEqual([]);
    expect(await env.DB.prepare("SELECT COUNT(*) AS count FROM published_files").first()).toEqual({ count: 0 });
  });

  it("trusts a later build that differs, because the file was changed outside the admin", async () => {
    await save({ path: SITE, content: siteJson, baseSha: SITE_BLOB });
    await publish();

    // Still the old build a minute later: the deploy is running.
    builtWith({ [SITE]: { text: "old site", sha: SITE_BLOB } }, {}, MINUTE);
    expect((await baseline()).pending).toEqual([SITE]);

    // A build from well after the publish, with the publish reverted.
    builtWith({ [SITE]: { text: "reverted", sha: "d".repeat(40) } }, {}, 30 * MINUTE);
    expect(await baseline()).toMatchObject({ files: { [SITE]: { text: "reverted" } }, pending: [] });
  });

  it("moves a draft saved during the publish onto the published file", async () => {
    await save({ path: SITE, content: siteJson, baseSha: SITE_BLOB });
    const original = github.fetch;
    let edited = false;
    vi.stubGlobal("fetch", async (...args: Parameters<typeof fetch>) => {
      if (!edited) {
        edited = true;
        await env.DB.prepare("UPDATE drafts SET updated_at = ? WHERE path = ?").bind("2099-01-01T00:00:00.000Z", SITE).run();
      }
      return original(...args);
    });

    await publish();
    expect((await drafts())[0].baseSha).toBe(github.files()[SITE]);
  });
});
