import { useEffect, useState } from "react";
import type { PluggableList } from "unified";
import { renderMarkdown, SHIKI_OPTIONS } from "../../shared/markdown";
import { Page } from "@/components/page";
import { PageHeader } from "@/components/page-header";
import { api } from "../api";
import { useContent } from "../store";
import { SiteFrame } from "./site-frame";

let highlighting: Promise<PluggableList> | undefined;

// The code highlighter is large, so it is fetched the first time a preview contains a code block.
function loadHighlighting(): Promise<PluggableList> {
  highlighting ??= import("@shikijs/rehype").then(({ default: rehypeShiki }) => [[rehypeShiki, SHIKI_OPTIONS]]);
  return highlighting;
}

const TYPING_PAUSE_MS = 300;

/** The Markdown as the site will show it, re-rendered shortly after the typing stops. */
export function MarkdownPreview({ title, summary, body }: { title: string; summary: string; body: string }) {
  const { drafts, baseline } = useContent();
  const [html, setHtml] = useState("");

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      const plugins = body.includes("```") ? await loadHighlighting().catch(() => []) : [];
      // If the highlighter can't run, the text still shows, with plain code blocks.
      const rendered = await renderMarkdown(body, plugins).catch(() => renderMarkdown(body));
      if (!cancelled) setHtml(rendered.html);
    }, TYPING_PAUSE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [body]);

  // An uploaded image isn't on the site until its publish has deployed, so until then the preview loads it from the admin.
  const withUnpublishedImages = html.replace(/src="\/media\/([^"]+)"/g, (whole, name: string) => {
    const path = `public/media/${name}`;
    const notOnSite = drafts[path] ? !drafts[path].deleted : baseline.pending.includes(path);
    return notOnSite ? `src="${api.unpublishedImageUrl(path)}"` : whole;
  });

  return (
    <SiteFrame title="Preview">
      <Page>
        <PageHeader title={title || "Untitled"} intro={summary} />
        {/* The renderer drops raw HTML and unsafe links, as it does for the site. */}
        <article className="prose mt-10 pb-24" dangerouslySetInnerHTML={{ __html: withUnpublishedImages }} />
      </Page>
    </SiteFrame>
  );
}
