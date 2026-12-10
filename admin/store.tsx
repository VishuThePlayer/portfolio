import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Baseline, DraftSummary, MeResponse } from "../shared/admin";
import { contentKind, formatJsonFile, formatMarkdownFile, parseMarkdownFile } from "../shared/content/parse";
import { validateFile } from "../shared/content/validate";
import { api, InvalidFileError } from "./api";

// Everything the admin knows about the content: what is published (the baseline, from the last
// build), which files have a saved draft, and edits typed but not saved yet. Screens read and
// change files through here, by repo path, and never talk to the API themselves.

/** A Markdown file while it is being edited. */
export type MarkdownValue = { meta: Record<string, unknown>; body: string };

export type FileStatus = "published" | "draft" | "unsaved";

type Content = {
  me: MeResponse;
  baseline: Baseline;
  drafts: Record<string, DraftSummary>;
  /** The file as last saved: its draft if there is one, otherwise the published text. Null if there is no such file. */
  text: (path: string) => string | null;
  /** The file as it is being edited: parsed JSON, or a MarkdownValue. */
  value: <T>(path: string) => T;
  edit: (path: string, value: unknown) => void;
  status: (path: string) => FileStatus;
  /** Saves the edit as a draft. Returns what is wrong with the file, or an empty list when it was saved. */
  save: (path: string) => Promise<string[]>;
  /** Throws away the unsaved edit and the draft, going back to what is published. */
  discard: (path: string) => Promise<void>;
};

const ContentContext = createContext<Content | null>(null);

export function useContent(): Content {
  const content = useContext(ContentContext);
  if (!content) throw new Error("useContent needs a ContentProvider above it");
  return content;
}

const isMarkdown = (path: string) => path.endsWith(".md");

function parse(path: string, text: string): unknown {
  if (!isMarkdown(path)) return JSON.parse(text);
  const { data, body } = parseMarkdownFile(text);
  return { meta: data, body } satisfies { meta: unknown; body: string };
}

function serialise(path: string, value: unknown): string {
  if (!isMarkdown(path)) return formatJsonFile(value);
  const { meta, body } = value as MarkdownValue;
  return formatMarkdownFile(meta, body);
}

/** True when two texts hold the same content, whatever their spacing or key formatting. */
const sameContent = (path: string, a: string, b: string) => JSON.stringify(parse(path, a)) === JSON.stringify(parse(path, b));

type Loaded = { me: MeResponse; baseline: Baseline; drafts: Record<string, DraftSummary> };

export function ContentProvider({ children }: { children: ReactNode }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [edits, setEdits] = useState<Record<string, unknown>>({});

  useEffect(() => {
    Promise.all([api.me(), api.baseline(), api.drafts()])
      .then(([me, baseline, drafts]) => setLoaded({ me, baseline, drafts: Object.fromEntries(drafts.map((draft) => [draft.path, draft])) }))
      .catch((error: Error) => setFailure(error.message));
  }, []);

  const setDraft = useCallback((path: string, draft: DraftSummary | null) => {
    setLoaded((current) => {
      if (!current) return current;
      const drafts = { ...current.drafts };
      if (draft) drafts[path] = draft;
      else delete drafts[path];
      return { ...current, drafts };
    });
  }, []);

  const dropEdit = useCallback((path: string) => {
    setEdits((current) => {
      const rest = { ...current };
      delete rest[path];
      return rest;
    });
  }, []);

  const content = useMemo<Content | null>(() => {
    if (!loaded) return null;
    const { me, baseline, drafts } = loaded;

    const text = (path: string) => {
      const draft = drafts[path];
      if (draft) return draft.deleted ? null : draft.content;
      return baseline.files[path]?.text ?? null;
    };

    const value = <T,>(path: string): T => {
      if (path in edits) return edits[path] as T;
      const saved = text(path);
      if (saved === null) throw new Error(`${path} does not exist`);
      return parse(path, saved) as T;
    };

    const discard = async (path: string) => {
      if (drafts[path]) await api.discardDraft(path);
      setDraft(path, null);
      dropEdit(path);
    };

    const save = async (path: string): Promise<string[]> => {
      const next = serialise(path, value(path));
      // Checked here first for a quick answer; the server checks again before storing anything.
      const issues = validateFile(path, next, contentKind(path) === "media" ? "base64" : "utf8");
      if (issues.length) return issues;

      const published = baseline.files[path];
      try {
        if (published && sameContent(path, published.text, next)) {
          // Edited back to what is published: there is nothing left to publish.
          await discard(path);
        } else {
          const hold = drafts[path]?.hold ?? false;
          setDraft(path, await api.saveDraft({ path, content: next, baseSha: published?.sha ?? null, hold }));
          dropEdit(path);
        }
        return [];
      } catch (error) {
        if (error instanceof InvalidFileError) return error.issues;
        return [(error as Error).message];
      }
    };

    return {
      me,
      baseline,
      drafts,
      text,
      value,
      edit: (path, next) => setEdits((current) => ({ ...current, [path]: next })),
      status: (path) => (path in edits ? "unsaved" : drafts[path] ? "draft" : "published"),
      save,
      discard,
    };
  }, [loaded, edits, setDraft, dropEdit]);

  if (failure) return <p className="notice error">The admin could not load: {failure}</p>;
  if (!content) return <p className="notice">Loading…</p>;
  return <ContentContext.Provider value={content}>{children}</ContentContext.Provider>;
}
