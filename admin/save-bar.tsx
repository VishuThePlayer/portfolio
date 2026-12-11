import { useState } from "react";
import { useContent, type FileStatus } from "./store";

const statusText: Record<FileStatus, string> = {
  published: "Same as the live site",
  draft: "Draft saved, not published yet",
  unsaved: "Unsaved changes",
};

/** Reads a file for editing: its current value and a function that replaces it. */
export function useFile<T>(path: string): [T, (value: T) => void] {
  const content = useContent();
  return [content.value<T>(path), (value) => content.edit(path, value)];
}

/** The strip under every editor: where the file stands, what is wrong with it, and the save and discard buttons. */
export function SaveBar({ path }: { path: string }) {
  const content = useContent();
  const [issues, setIssues] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const status = content.status(path);
  const deploying = status === "published" && content.baseline.pending.includes(path);

  const run = async (action: () => Promise<string[] | void>) => {
    setBusy(true);
    try {
      setIssues((await action()) ?? []);
    } catch (error) {
      setIssues([(error as Error).message]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="save-bar">
      {issues.length > 0 && (
        <ul className="issues" role="alert">
          {issues.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
      )}
      <div className="save-actions">
        <span className={`status ${status}`} data-testid="status">
          {deploying ? "Published, live once the deploy finishes" : statusText[status]}
        </span>
        <button type="button" className="quiet" disabled={busy || status === "published"} onClick={() => run(() => content.discard(path))}>
          Discard changes
        </button>
        <button type="button" className="primary" disabled={busy || status !== "unsaved"} onClick={() => run(() => content.save(path))}>
          Save draft
        </button>
      </div>
    </div>
  );
}
