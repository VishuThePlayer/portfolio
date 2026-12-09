import { formatDate } from "@/components/post-list";
import { getPost, getPosts, getSite } from "@/lib/content";
import { domainOf, renderShareCard, shareImageSize, shareImageType } from "@/lib/share-image";

export const alt = "Blog post";
export const size = shareImageSize;
export const contentType = shareImageType;
// Required with output: "export": rendered once at build time.
export const dynamic = "force-static";

// Same placeholder rule as the post page: a static export needs at least one image route.
export function generateStaticParams() {
  const posts = getPosts();
  return posts.length ? posts.map((post) => ({ slug: post.slug })) : [{ slug: "__placeholder__" }];
}

// Share card for a post: its title, date and reading time.
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const post = getPost((await params).slug);
  const { profile } = getSite();
  return renderShareCard({
    eyebrow: post ? `${formatDate(post.date)} · ${post.readingMinutes} min read` : "Writing",
    title: post?.title ?? profile.name,
    subtitle: post?.summary,
    domain: domainOf(profile.siteUrl),
  });
}
