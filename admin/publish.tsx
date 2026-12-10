import { useEffect, useState } from "react";
import type { PublishHistoryResponse, PublishPlan, PublishResponse } from "../shared/admin";
import { api, InvalidFileError } from "./api";
import { useContent } from "./store";

/** Review what the drafts would change, publish them as one commit, and watch the site rebuild. */
export function PublishScreen() {
  const content = useContent();
  const [plan, setPlan] = useState<PublishPlan | null>(null);
  const [history, setHistory] = useState<PublishHistoryResponse | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [published, setPublished] = useState<PublishResponse | null>(null);
  const [busy, setBusy] = useState(false);

  // Changes whenever a draft is saved, held, discarded or published, so the plan is asked for again.
  const draftsVersion = Object.values(content.drafts)
    .map((draft) => `${draft.path}:${draft.updatedAt}`)
    .join("|");

  useEffect(() => {
    let cancelled = false;
    const showProblems = (error: Error) => !cancelled && setProblems(error instanceof InvalidFileError ? error.issues : [error.message]);
    api
      .publishPlan()
      .then((next) => {
        if (cancelled) return;
        setPlan(next);
        setProblems([]);
      })
      .catch(showProblems);
    api
      .publishHistory()
      .then((next) => !cancelled && setHistory(next))
      .catch(showProblems);
    return () => {
      cancelled = true;
    };
  }, [draftsVersion]);

  const publish = async () => {
    setBusy(true);
    try {
      setPublished(await api.publish());
      await content.reloadDrafts();
    } catch (error) {
      setProblems(error instanceof InvalidFileError ? error.issues : [(error as Error).message]);
    } finally {
      setBusy(false);
    }
  };

  const ready = plan?.files ?? [];
  const canPublish = history?.canPublish ?? false;

  return (
    <>
      {published && history?.repo && <Deploying repo={history.repo} commitSha={published.commitSha} />}

      {content.unsaved.length > 0 && (
        <p className="issues">
          {content.unsaved.length === 1 ? "One file has" : `${content.unsaved.length} files have`} unsaved edits, which are not drafts yet and won&apos;t be published:{" "}
          {content.unsaved.join(", ")}
        </p>
      )}

      <h2>Ready to publish</h2>
      {ready.length === 0 ? (
        <p className="hint">Nothing. Save a draft on any screen and it shows up here.</p>
      ) : (
        <ul className="files" data-testid="plan">
          {ready.map((file) => (
            <li key={file.path}>
              <span className="badge">{file.action}</span>
              <code>{file.path}</code>
              <button type="button" className="quiet" onClick={() => content.discard(file.path)}>
                Discard
              </button>
            </li>
          ))}
        </ul>
      )}

      {plan && plan.held.length > 0 && (
        <>
          <h2>Held back</h2>
          <ul className="files">
            {plan.held.map((path) => (
              <li key={path}>
                <code>{path}</code>
                <button type="button" className="quiet" onClick={() => content.setHold(path, false)}>
                  Include
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {problems.length > 0 && (
        <ul className="issues" role="alert">
          {problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      )}

      {ready.length > 0 && plan && (
        <>
          <h2>The commit</h2>
          <pre className="commit-message">{plan.message}</pre>
          <button type="button" className="primary" disabled={busy || !canPublish || problems.length > 0} onClick={publish}>
            {busy ? "Publishing…" : `Publish ${ready.length === 1 ? "1 file" : `${ready.length} files`}`}
          </button>
          {history && !canPublish && (
            <p className="hint">Publishing isn&apos;t set up yet: the GITHUB_TOKEN secret is missing. This screen can only show what would be published.</p>
          )}
        </>
      )}

      <h2>History</h2>
      {history && history.publishes.length > 0 ? (
        <ul className="files">
          {history.publishes.map((entry) => (
            <li key={entry.id}>
              <a href={`https://github.com/${history.repo}/commit/${entry.commitSha}`} target="_blank" rel="noreferrer">
                <code>{entry.commitSha.slice(0, 7)}</code>
              </a>
              <span>{new Date(entry.createdAt).toLocaleString()}</span>
              <span className="file-slug">{entry.paths.length === 1 ? entry.paths[0] : `${entry.paths.length} files`}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint">Nothing has been published from here yet.</p>
      )}
      <p className="hint">To undo a publish, revert its commit on GitHub; the site rebuilds from whatever is on the branch.</p>
    </>
  );
}

type DeployState = "waiting" | "queued" | "building" | "live" | "failed" | "unknown";

const deployText: Record<DeployState, string> = {
  waiting: "Published. Waiting for the build to start…",
  queued: "Published. The build is queued…",
  building: "Published. The site is building…",
  live: "Live. Reload this page to edit the new version.",
  failed: "The build failed, so the live site is unchanged. Open the run to see why.",
  unknown: "Published. The build's progress couldn't be read; check GitHub.",
};

const POLL_MS = 15_000;
const MAX_POLLS = 60;

type WorkflowRun = { status: string; conclusion: string | null; html_url: string };

// Follows the deploy workflow for the commit through GitHub's public API, straight from the browser.
function Deploying({ repo, commitSha }: { repo: string; commitSha: string }) {
  const [state, setState] = useState<DeployState>("waiting");
  const [runUrl, setRunUrl] = useState<string | null>(null);

  useEffect(() => {
    let polls = 0;
    let timer: ReturnType<typeof setTimeout>;

    const poll = async () => {
      polls++;
      try {
        const response = await fetch(`https://api.github.com/repos/${repo}/actions/runs?head_sha=${commitSha}&per_page=1`);
        if (!response.ok) throw new Error(String(response.status));
        const run = ((await response.json()) as { workflow_runs: WorkflowRun[] }).workflow_runs[0];
        if (run) {
          setRunUrl(run.html_url);
          if (run.status === "completed") return setState(run.conclusion === "success" ? "live" : "failed");
          setState(run.status === "in_progress" ? "building" : "queued");
        }
      } catch {
        return setState("unknown");
      }
      if (polls < MAX_POLLS) timer = setTimeout(poll, POLL_MS);
      else setState("unknown");
    };

    timer = setTimeout(poll, 3000);
    return () => clearTimeout(timer);
  }, [repo, commitSha]);

  return (
    <p className={`deploy ${state}`} role="status" data-testid="deploy">
      {deployText[state]}{" "}
      <a href={runUrl ?? `https://github.com/${repo}/commit/${commitSha}`} target="_blank" rel="noreferrer">
        {runUrl ? "Open the run" : `Commit ${commitSha.slice(0, 7)}`}
      </a>
    </p>
  );
}
