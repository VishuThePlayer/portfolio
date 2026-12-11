import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeGitHub } from "../test/fake-github";
import { commitChanges, PublishConflict, type Change } from "./github";

const repository = { repo: "owner/site", branch: "main", token: "test-token" };
const SITE = "content/seed/site.json";
const POST = "content/seed/posts/old-post.md";
// The ids the fake gives the first and second new blob.
const [BLOB_1, BLOB_2] = [1, 2].map((count) => count.toString(16).padStart(40, "0"));

const change = (overrides: Partial<Change> & Pick<Change, "path">): Change => ({ content: "new text", encoding: "utf8", deleted: false, baseSha: null, ...overrides });

function setUp(files: Record<string, string> = { [SITE]: "site-blob", [POST]: "post-blob", "package.json": "package-blob" }) {
  const github = fakeGitHub(files);
  vi.stubGlobal("fetch", github.fetch);
  return github;
}

afterEach(() => vi.unstubAllGlobals());

describe("commitChanges", () => {
  it("makes one commit on the current head with updates, additions and deletions", async () => {
    const github = setUp();
    const result = await commitChanges(
      repository,
      [
        change({ path: SITE, baseSha: "site-blob", content: "{}" }),
        change({ path: "public/media/shot.png", encoding: "base64", content: "iVBORw==" }),
        change({ path: POST, baseSha: "post-blob", deleted: true, content: "" }),
      ],
      "Update 3 content files",
    );

    expect(github.head()).toBe(result.commitSha);
    expect(github.commits.get(result.commitSha)).toMatchObject({ parents: ["commit-0"], message: "Update 3 content files" });
    // Everything else in the repository is untouched.
    expect(github.files()).toEqual({ [SITE]: BLOB_1, "public/media/shot.png": BLOB_2, "package.json": "package-blob" });
    expect([...github.blobs.values()]).toEqual([
      { content: "{}", encoding: "utf-8" },
      { content: "iVBORw==", encoding: "base64" },
    ]);
    expect(result.files).toEqual([
      { path: SITE, before: "site-blob", after: BLOB_1 },
      { path: "public/media/shot.png", before: null, after: BLOB_2 },
      { path: POST, before: "post-blob", after: null },
    ]);
  });

  it("never forces the branch, and sends the token only to GitHub's API", async () => {
    const github = setUp();
    await commitChanges(repository, [change({ path: SITE, baseSha: "site-blob" })], "Update site.json");

    const refUpdate = github.calls.find((call) => call.method === "PATCH")!;
    expect(refUpdate.body).toEqual({ sha: github.head(), force: false });
    expect(github.calls.every((call) => call.headers.get("Authorization") === "Bearer test-token")).toBe(true);
  });

  it("refuses when a file changed on GitHub after it was edited, and writes nothing", async () => {
    const github = setUp();
    const attempt = commitChanges(
      repository,
      [change({ path: SITE, baseSha: "an-older-site-blob" }), change({ path: "public/media/new.png", encoding: "base64" })],
      "Update 2 content files",
    );

    await expect(attempt).rejects.toBeInstanceOf(PublishConflict);
    await expect(attempt).rejects.toMatchObject({ paths: [SITE] });
    expect(github.writes()).toEqual([]);
    expect(github.head()).toBe("commit-0");
  });

  it("refuses to add a file that now exists, or to change one that is gone", async () => {
    const github = setUp();
    await expect(commitChanges(repository, [change({ path: SITE, baseSha: null })], "x")).rejects.toMatchObject({ paths: [SITE] });
    await expect(commitChanges(repository, [change({ path: "content/seed/posts/gone.md", baseSha: "old-blob" })], "x")).rejects.toMatchObject({
      paths: ["content/seed/posts/gone.md"],
    });
    expect(github.writes()).toEqual([]);
  });

  it("refuses when the branch moves during the publish, leaving it where the other push put it", async () => {
    const github = setUp();
    github.pushDuringPublish();

    const attempt = commitChanges(repository, [change({ path: SITE, baseSha: "site-blob" })], "Update site.json");
    await expect(attempt).rejects.toBeInstanceOf(PublishConflict);
    await expect(attempt).rejects.toMatchObject({ paths: [] });
    expect(github.head()).toBe("commit-by-someone-else");
  });

  it("passes on any other GitHub failure, such as a bad token", async () => {
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ message: "Bad credentials" }), { status: 401 }));
    await expect(commitChanges(repository, [change({ path: SITE })], "x")).rejects.toThrow("GitHub answered 401");
  });
});
