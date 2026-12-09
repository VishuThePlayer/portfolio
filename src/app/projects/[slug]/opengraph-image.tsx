import { getProject, getProjects, getSite } from "@/lib/content";
import { domainOf, renderShareCard, shareImageSize, shareImageType } from "@/lib/share-image";

export const alt = "Project case study";
export const size = shareImageSize;
export const contentType = shareImageType;
// Required with output: "export": rendered once at build time.
export const dynamic = "force-static";

export function generateStaticParams() {
  return getProjects().map((project) => ({ slug: project.slug }));
}

// Share card for a case study: the project's name and one-line summary.
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const project = getProject((await params).slug);
  const { profile } = getSite();
  return renderShareCard({
    eyebrow: `Project${project?.status ? ` · ${project.status}` : ""}`,
    title: project?.name ?? profile.name,
    subtitle: project?.summary,
    domain: domainOf(profile.siteUrl),
  });
}
