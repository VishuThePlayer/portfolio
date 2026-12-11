import { useState, type ChangeEvent } from "react";
import { MAX_MEDIA_BYTES } from "../../shared/content/validate";
import { api } from "../api";
import { useContent } from "../store";

const FOLDER = "public/media/";

/** "My Diagram (2).PNG" becomes "my-diagram-2.png": the only kind of name the site accepts. */
const tidyName = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/-+\./g, ".")
    .replace(/^[-.]+/, "");

function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    // A data URL is "data:image/png;base64,<the part we want>".
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/** Images for posts and projects. They are published to /media/<name> with everything else. */
export function MediaEditor() {
  const content = useContent();
  const [issues, setIssues] = useState<string[]>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const files = content.list(FOLDER);

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > MAX_MEDIA_BYTES) return setIssues([`${file.name} is larger than 1 MB. Shrink or compress it first.`]);
    setIssues(await content.uploadImage(tidyName(file.name), await readAsBase64(file)));
  };

  const copyMarkdown = async (url: string) => {
    await navigator.clipboard.writeText(`![describe the image](${url})`);
    setCopied(url);
  };

  return (
    <>
      <label className="upload">
        Upload an image
        <input type="file" accept="image/png,image/jpeg,image/gif,image/webp,image/avif" onChange={upload} />
      </label>
      <p className="hint">PNG, JPEG, GIF, WebP or AVIF, up to 1 MB. No SVG.</p>
      {issues.length > 0 && (
        <ul className="issues" role="alert">
          {issues.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
      )}

      <ul className="media">
        {files.map((file) => {
          const url = `/${file.path.slice("public/".length)}`;
          const isDraft = file.state === "draft";
          const notOnSite = isDraft || content.baseline.pending.includes(file.path);
          return (
            <li key={file.path}>
              {file.state === "deleted" ? (
                <div className="thumb" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element -- the admin is not a Next page
                <img className="thumb" src={notOnSite ? api.unpublishedImageUrl(file.path) : url} alt="" />
              )}
              <code>{url}</code>
              {isDraft && <span className="badge">not published yet</span>}
              {file.state === "deleted" && <span className="badge">will be deleted</span>}
              <span className="media-actions">
                {file.state === "deleted" ? (
                  <button type="button" className="quiet" onClick={() => content.discard(file.path)}>
                    Keep it
                  </button>
                ) : (
                  <>
                    <button type="button" className="quiet" onClick={() => copyMarkdown(url)}>
                      {copied === url ? "Copied" : "Copy Markdown"}
                    </button>
                    <button type="button" className="quiet danger" onClick={() => content.remove(file.path)}>
                      Delete
                    </button>
                  </>
                )}
              </span>
            </li>
          );
        })}
        {files.length === 0 && <li className="hint">No images yet.</li>}
      </ul>
    </>
  );
}
