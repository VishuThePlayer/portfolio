import Link from "next/link";
import type { Post } from "@/lib/content/schema";

export function formatDate(date: Date) {
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

// Posts as rows: serif title, one-line summary, then date and reading time. The whole row is the link.
export function PostList({ posts }: { posts: Post[] }) {
  return (
    <ul className="-mx-3 space-y-1">
      {posts.map((post) => (
        <li key={post.slug}>
          <Link href={`/blog/${post.slug}`} data-cursor-label="Read" className="block rounded-xl px-3 py-3 transition-colors hover:bg-subtle">
            <h3 className="font-serif text-xl">
              {post.title}
              {post.draft && <span className="ml-2 align-middle font-mono text-[11px] text-amber-500 not-italic">draft</span>}
            </h3>
            <p className="mt-1 text-[15px] text-muted">{post.summary}</p>
            <p className="mt-2 font-mono text-xs text-muted">
              <time dateTime={post.date.toISOString()}>{formatDate(post.date)}</time> · {post.readingMinutes} min read
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
