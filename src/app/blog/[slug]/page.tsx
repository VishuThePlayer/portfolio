import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { formatDate } from "@/components/post-list";
import { PrevNext } from "@/components/prev-next";
import { ReadingProgress } from "@/components/reading-progress";
import { getPost, getPosts } from "@/lib/content";
import { renderMarkdown, type Heading } from "@/lib/markdown";
import { Page } from "@/components/page";

// Static export: every post is built ahead of time, and unknown slugs are a 404.
export const dynamicParams = false;

// A static export needs at least one page per dynamic route. Until the first post is published,
// a placeholder slug is built; getPost() finds nothing for it, so it renders the 404 page.
const NO_POSTS_YET = "__placeholder__";

export function generateStaticParams() {
  const posts = getPosts();
  return posts.length ? posts.map((post) => ({ slug: post.slug })) : [{ slug: NO_POSTS_YET }];
}

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const post = getPost((await params).slug);
  if (!post) return {};
  return {
    title: post.title,
    description: post.summary,
    openGraph: { type: "article", title: post.title, description: post.summary, publishedTime: post.date.toISOString() },
  };
}

export default async function PostPage({ params }: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();

  const { html, headings } = await renderMarkdown(post.body);
  // Posts are newest first, so "previous" (older) is the next item in the list.
  const posts = getPosts();
  const index = posts.findIndex((item) => item.slug === slug);
  const neighbour = (offset: number) => {
    const item = posts[index + offset];
    return item && { href: `/blog/${item.slug}`, title: item.title };
  };

  return (
    <Page>
      <ReadingProgress />
      <PageHeader
        title={post.title}
        intro={post.summary}
        back={{ href: "/blog", label: "All writing" }}
        eyebrow={
          <>
            <time dateTime={post.date.toISOString()}>{formatDate(post.date)}</time> · {post.readingMinutes} min read
            {post.tags.length > 0 && <> · {post.tags.join(", ")}</>}
          </>
        }
      />

      {headings.length >= 3 && <TableOfContents headings={headings} />}

      {/* Built from the post's Markdown at build time; raw HTML in the source is stripped. */}
      <article className="prose" dangerouslySetInnerHTML={{ __html: html }} />

      <PrevNext previous={neighbour(1)} next={neighbour(-1)} />
    </Page>
  );
}

function TableOfContents({ headings }: { headings: Heading[] }) {
  return (
    <details className="mb-10 rounded-xl border border-border px-4 py-3 text-sm" open>
      <summary className="cursor-pointer font-mono text-xs text-muted">On this page</summary>
      <ol className="mt-3 space-y-1.5">
        {headings.map((heading) => (
          <li key={heading.id} className={heading.level === 3 ? "pl-4" : undefined}>
            <a href={`#${heading.id}`} className="text-muted transition-colors hover:text-foreground">
              {heading.text}
            </a>
          </li>
        ))}
      </ol>
    </details>
  );
}
