import { ArrowLeft } from "lucide-react";
import { useState, type ReactNode } from "react";
import { slugOf } from "../../shared/content/parse";
import { coverNames } from "../../shared/content/schema";
import { Checkbox, NumberField, Select, StringRows, TextArea, TextField } from "../fields";
import { MarkdownPreview } from "../preview/markdown";
import { SaveBar } from "../save-bar";
import { useContent, type FileEntry, type MarkdownValue } from "../store";

// Projects and posts: one Markdown file each, with a form for the frontmatter, a text box for the
// body and a preview beside it.

type Meta = Record<string, unknown>;
type SetMeta = (change: Meta) => void;

const text = (value: unknown): string => (typeof value === "string" ? value : value instanceof Date ? value.toISOString().slice(0, 10) : "");
const list = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : []);
/** For optional fields: an empty box removes the field from the file instead of writing an empty value. */
const orNothing = (value: string) => value || undefined;

type Kind = {
  folder: string;
  noun: string;
  /** Which frontmatter field names the file in lists and in the preview. */
  titleField: string;
  blank: (slug: string) => MarkdownValue;
  fields: (meta: Meta, set: SetMeta) => ReactNode;
};

const today = () => new Date().toISOString().slice(0, 10);

const posts: Kind = {
  folder: "content/seed/posts/",
  noun: "post",
  titleField: "title",
  blank: () => ({ meta: { title: "", summary: "", date: today(), tags: [] }, body: "" }),
  fields: (meta, set) => (
    <>
      <TextField label="Title" value={text(meta.title)} onChange={(title) => set({ title })} />
      <TextField label="Summary" hint="One line for the post list, RSS and link previews." value={text(meta.summary)} onChange={(summary) => set({ summary })} />
      <TextField label="Date" type="date" value={text(meta.date)} onChange={(date) => set({ date })} />
      <StringRows label="Tags" items={list(meta.tags)} onChange={(tags) => set({ tags })} addLabel="Add tag" />
    </>
  ),
};

const projects: Kind = {
  folder: "content/seed/projects/",
  noun: "project",
  titleField: "name",
  blank: () => ({ meta: { name: "", order: 99, cover: coverNames[0], summary: "", tags: [] }, body: "" }),
  fields: (meta, set) => (
    <>
      <TextField label="Name" value={text(meta.name)} onChange={(name) => set({ name })} />
      <TextField label="Summary" value={text(meta.summary)} onChange={(summary) => set({ summary })} />
      <div className="grid three">
        <NumberField label="Order" hint="Lowest first." value={typeof meta.order === "number" ? meta.order : 0} onChange={(order) => set({ order })} />
        <Select label="Cover drawing" value={text(meta.cover) as (typeof coverNames)[number]} options={coverNames} onChange={(cover) => set({ cover })} />
        <TextField label="Status (optional)" placeholder="Live" value={text(meta.status)} onChange={(status) => set({ status: orNothing(status) })} />
      </div>
      <div className="grid">
        <TextField label="Live link (optional)" value={text(meta.live)} onChange={(live) => set({ live: orNothing(live) })} />
        <TextField label="Source link (optional)" value={text(meta.source)} onChange={(source) => set({ source: orNothing(source) })} />
      </div>
      <StringRows label="Tags" items={list(meta.tags)} onChange={(tags) => set({ tags })} addLabel="Add tag" />
    </>
  ),
};

export const PostsEditor = () => <MarkdownFiles kind={posts} />;
export const ProjectsEditor = () => <MarkdownFiles kind={projects} />;

function MarkdownFiles({ kind }: { kind: Kind }) {
  const [open, setOpen] = useState<string | null>(null);
  return open ? <FileEditor kind={kind} path={open} onClose={() => setOpen(null)} /> : <FileList kind={kind} onOpen={setOpen} />;
}

const stateLabels: Record<FileEntry["state"], string> = {
  published: "",
  draft: "draft",
  unsaved: "unsaved",
  deleted: "will be deleted",
};

function FileList({ kind, onOpen }: { kind: Kind; onOpen: (path: string) => void }) {
  const content = useContent();
  const files = content.list(kind.folder);
  const [slug, setSlug] = useState("");
  const [problem, setProblem] = useState("");

  const create = () => {
    const path = `${kind.folder}${slug}.md`;
    if (!/^[a-z0-9-]+$/.test(slug)) return setProblem("Use lowercase letters, digits and dashes only. It becomes the page's address.");
    if (files.some((file) => file.path === path)) return setProblem(`There is already a ${kind.noun} with that address.`);
    content.edit(path, kind.blank(slug));
    onOpen(path);
  };

  return (
    <>
      <ul className="files">
        {files.map((file) => (
          <li key={file.path}>
            {file.state === "deleted" ? (
              <>
                <span className="file-name gone">{slugOf(file.path)}</span>
                <span className="badge">{stateLabels.deleted}</span>
                <button type="button" className="quiet" onClick={() => content.discard(file.path)}>
                  Keep it
                </button>
              </>
            ) : (
              <>
                <button type="button" className="file-name" onClick={() => onOpen(file.path)}>
                  {text(content.value<MarkdownValue>(file.path).meta[kind.titleField]) || slugOf(file.path)}
                </button>
                <span className="file-slug">{slugOf(file.path)}</span>
                {stateLabels[file.state] && <span className="badge">{stateLabels[file.state]}</span>}
                {file.hold && <span className="badge held">held back</span>}
              </>
            )}
          </li>
        ))}
        {files.length === 0 && <li className="hint">Nothing here yet.</li>}
      </ul>

      <form
        className="new-file"
        onSubmit={(event) => {
          event.preventDefault();
          create();
        }}
      >
        <TextField label={`New ${kind.noun}: its address`} placeholder="kafka-alerts" value={slug} onChange={setSlug} />
        <button type="submit" className="primary">
          Create
        </button>
      </form>
      {problem && <p className="issues">{problem}</p>}
    </>
  );
}

function FileEditor({ kind, path, onClose }: { kind: Kind; path: string; onClose: () => void }) {
  const content = useContent();
  const value = content.value<MarkdownValue>(path);
  const draft = content.drafts[path];
  const published = path in content.baseline.files;

  // Undefined values are dropped, so an emptied optional field leaves the file.
  const setMeta: SetMeta = (change) => {
    const meta = Object.fromEntries(Object.entries({ ...value.meta, ...change }).filter(([, field]) => field !== undefined));
    content.edit(path, { ...value, meta });
  };

  const remove = async () => {
    const warning = published ? `Delete this ${kind.noun}? It is removed from the site at the next publish.` : `Delete this unpublished ${kind.noun}?`;
    if (!confirm(warning)) return;
    await content.remove(path);
    onClose();
  };

  return (
    <>
      <button type="button" className="back" onClick={onClose}>
        <ArrowLeft size={14} /> All {kind.noun}s
      </button>
      <p className="hint">
        Address: /{kind.noun === "post" ? "blog" : "projects"}/{slugOf(path)}
      </p>

      <div className="split">
        <div>
          {kind.fields(value.meta, setMeta)}
          <TextArea
            label="Body (Markdown)"
            hint="Headings (## and ###), **bold**, links, lists, tables, images and fenced code blocks. Raw HTML is removed."
            rows={24}
            mono
            value={value.body}
            onChange={(body) => content.edit(path, { ...value, body })}
          />
          <Checkbox
            label={draft ? "Hold back: leave this out of the next publish" : "Hold back (save a draft first)"}
            checked={draft?.hold ?? false}
            onChange={(hold) => content.setHold(path, hold)}
          />
          <button type="button" className="quiet danger" onClick={remove}>
            Delete this {kind.noun}
          </button>
        </div>
        <MarkdownPreview title={text(value.meta[kind.titleField])} summary={text(value.meta.summary)} body={value.body} />
      </div>
      <SaveBar path={path} />
    </>
  );
}
