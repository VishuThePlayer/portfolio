import type { Encoding } from "../../shared/content/validate";

// Publishing: turning a set of drafts into one commit on the site's branch, through GitHub's Git
// Data API. The commit is built on the branch's current head and the branch is moved without
// force, so nothing that is already there can be lost.

export type Repository = { repo: string; branch: string; token: string };

export type Change = {
  path: string;
  content: string;
  encoding: Encoding;
  /** Remove the file instead of writing it. */
  deleted: boolean;
  /** The blob the edit started from, or null if the file did not exist. */
  baseSha: string | null;
};

/** A file as the commit changed it: its blob before and after, null where it did not or does not exist. */
export type CommittedFile = { path: string; before: string | null; after: string | null };

/** The branch is not as the drafts expect. Nothing was changed on GitHub. */
export class PublishConflict extends Error {
  constructor(
    message: string,
    /** The files that changed underneath their drafts; empty when the branch itself moved mid-publish. */
    public paths: string[] = [],
  ) {
    super(message);
  }
}

const NOT_FAST_FORWARD = 422;

async function github<T>({ repo, token }: Repository, method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`https://api.github.com/repos/${repo}/git/${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "portfolio-admin",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) throw new GitHubError(response.status, `GitHub answered ${response.status} to ${method} ${path}`);
  return response.json() as Promise<T>;
}

class GitHubError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

type Tree = { sha: string; truncated: boolean; tree: { path: string; type: string; sha: string }[] };

/** Makes one commit with all the changes and moves the branch to it. */
export async function commitChanges(repository: Repository, changes: Change[], message: string): Promise<{ commitSha: string; files: CommittedFile[] }> {
  const { branch } = repository;

  const head = (await github<{ object: { sha: string } }>(repository, "GET", `ref/heads/${branch}`)).object.sha;
  const headTree = (await github<{ tree: { sha: string } }>(repository, "GET", `commits/${head}`)).tree.sha;
  const tree = await github<Tree>(repository, "GET", `trees/${headTree}?recursive=1`);
  if (tree.truncated) throw new Error("The repository is too large to check for conflicts.");
  const current = new Map(tree.tree.filter((entry) => entry.type === "blob").map((entry) => [entry.path, entry.sha]));

  // A draft is only safe to publish onto the exact file it was edited from.
  const conflicts = changes.filter((change) => (current.get(change.path) ?? null) !== change.baseSha).map((change) => change.path);
  if (conflicts.length) {
    throw new PublishConflict("These files changed on GitHub after they were edited here. Nothing was published.", conflicts);
  }

  const files: CommittedFile[] = [];
  for (const change of changes) {
    const blob = change.deleted
      ? null
      : await github<{ sha: string }>(repository, "POST", "blobs", { content: change.content, encoding: change.encoding === "base64" ? "base64" : "utf-8" });
    files.push({ path: change.path, before: change.baseSha, after: blob?.sha ?? null });
  }

  const newTree = await github<{ sha: string }>(repository, "POST", "trees", {
    base_tree: headTree,
    // A null sha removes the file.
    tree: files.map((file) => ({ path: file.path, mode: "100644", type: "blob", sha: file.after })),
  });
  const commit = await github<{ sha: string }>(repository, "POST", "commits", { message, tree: newTree.sha, parents: [head] });

  try {
    await github(repository, "PATCH", `refs/heads/${branch}`, { sha: commit.sha, force: false });
  } catch (error) {
    // Someone pushed between reading the head and now. The new commit is left unreferenced and GitHub discards it.
    if (error instanceof GitHubError && error.status === NOT_FAST_FORWARD) {
      throw new PublishConflict(`The ${branch} branch changed while publishing. Nothing was published; try again.`);
    }
    throw error;
  }

  return { commitSha: commit.sha, files };
}
