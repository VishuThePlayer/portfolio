import { Rss } from "lucide-react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { PostList } from "@/components/post-list";
import { getPosts } from "@/lib/content";
import { Page } from "@/components/page";

export const metadata: Metadata = {
  title: "Writing",
  description: "Notes on backends, infrastructure and the things I build.",
  alternates: { types: { "application/rss+xml": "/blog/feed.xml" } },
};

export default function BlogPage() {
  const posts = getPosts();

  return (
    <Page>
      <PageHeader
        title="Writing"
        intro={
          <>
            Notes on backends, infrastructure and the things I build.{" "}
            <a href="/blog/feed.xml" className="inline-flex items-center gap-1 font-mono text-sm hover:text-foreground">
              <Rss className="size-3.5" aria-hidden="true" /> RSS
            </a>
          </>
        }
      />
      {posts.length ? (
        <PostList posts={posts} />
      ) : (
        <p className="rounded-2xl border border-dashed border-border p-8 text-center text-muted">
          Nothing published yet. The first post is on its way.
        </p>
      )}
    </Page>
  );
}
