// A stand-in for the part of GitHub's Git Data API that publishing uses: one branch, its files
// as blobs, and every request recorded. Installed in place of fetch by the tests.

type Call = { method: string; path: string; body: Record<string, unknown> | null; headers: Headers };

export function fakeGitHub(initialFiles: Record<string, string>) {
  /** path to blob id for the branch's head */
  let files = new Map(Object.entries(initialFiles));
  let head = "commit-0";
  const trees = new Map<string, Map<string, string>>([["tree-of-commit-0", files]]);
  const commits = new Map<string, { tree: string; parents: string[]; message: string }>([["commit-0", { tree: "tree-of-commit-0", parents: [], message: "start" }]]);
  const blobs = new Map<string, { content: string; encoding: string }>();
  const calls: Call[] = [];
  let pushBeforeRefUpdate = false;

  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

  const fetch = async (input: string | URL | Request, init: RequestInit = {}): Promise<Response> => {
    const url = new URL(String(input));
    const method = init.method ?? "GET";
    const path = url.pathname.replace("/repos/owner/site/git/", "") + url.search;
    const body = init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null;
    calls.push({ method, path, body, headers: new Headers(init.headers) });

    if (method === "GET" && path === "ref/heads/main") return json({ object: { sha: head } });
    if (method === "GET" && path.startsWith("commits/")) return json({ tree: { sha: commits.get(path.slice("commits/".length))!.tree } });
    if (method === "GET" && path.startsWith("trees/")) {
      const tree = trees.get(path.slice("trees/".length).replace("?recursive=1", ""))!;
      return json({ sha: "x", truncated: false, tree: [...tree].map(([filePath, sha]) => ({ path: filePath, type: "blob", sha })) });
    }
    if (method === "POST" && path === "blobs") {
      // Shaped like a real blob id, which the drafts API insists on.
      const sha = (blobs.size + 1).toString(16).padStart(40, "0");
      blobs.set(sha, body as { content: string; encoding: string });
      return json({ sha }, 201);
    }
    if (method === "POST" && path === "trees") {
      const next = new Map(trees.get(body!.base_tree as string));
      for (const entry of body!.tree as { path: string; sha: string | null }[]) {
        if (entry.sha === null) next.delete(entry.path);
        else next.set(entry.path, entry.sha);
      }
      const sha = `tree-${trees.size + 1}`;
      trees.set(sha, next);
      return json({ sha }, 201);
    }
    if (method === "POST" && path === "commits") {
      const sha = `commit-${commits.size}`;
      commits.set(sha, body as { tree: string; parents: string[]; message: string });
      return json({ sha }, 201);
    }
    if (method === "PATCH" && path === "refs/heads/main") {
      if (pushBeforeRefUpdate) head = "commit-by-someone-else";
      const commit = commits.get(body!.sha as string)!;
      // GitHub refuses to move a branch to a commit that isn't ahead of it, unless forced.
      if (commit.parents[0] !== head && body!.force !== true) return json({ message: "Update is not a fast forward" }, 422);
      head = body!.sha as string;
      files = trees.get(commit.tree)!;
      return json({ object: { sha: head } });
    }
    return json({ message: "Not Found" }, 404);
  };

  return {
    fetch: fetch as typeof globalThis.fetch,
    calls,
    blobs,
    commits,
    head: () => head,
    files: () => Object.fromEntries(files),
    /** Simulates another push landing while a publish is under way. */
    pushDuringPublish: () => {
      pushBeforeRefUpdate = true;
    },
    writes: () => calls.filter((call) => call.method !== "GET"),
  };
}
