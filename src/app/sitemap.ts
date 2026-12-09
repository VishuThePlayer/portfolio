import type { MetadataRoute } from "next";
import { getPosts, getProjects, getSite } from "@/lib/content";
import { getNavPages } from "@/lib/navigation";

// Required with output: "export", as for the RSS route.
export const dynamic = "force-static";

// /sitemap.xml, written at build time: every page, project and published post.
export default function sitemap(): MetadataRoute.Sitemap {
  const base = getSite().profile.siteUrl;
  const url = (path: string) => `${base}${path === "/" ? "/" : `${path}/`}`;

  return [
    ...getNavPages().map((page) => ({ url: url(page.href) })),
    ...getProjects().map((project) => ({ url: url(`/projects/${project.slug}`) })),
    ...getPosts().map((post) => ({ url: url(`/blog/${post.slug}`), lastModified: post.date })),
  ];
}
