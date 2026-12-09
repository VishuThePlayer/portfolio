import "server-only";

import { getPosts } from "@/lib/content";

export type NavPage = { href: string; label: string };

// The site's pages, in menu order. Writing only appears once a post is published.
// Footer, dock, sitemap.xml and the command palette all read from here.
export function getNavPages(): NavPage[] {
  return [
    { href: "/", label: "Home" },
    { href: "/projects", label: "Projects" },
    ...(getPosts().length ? [{ href: "/blog", label: "Writing" }] : []),
    { href: "/work", label: "Work" },
    { href: "/uses", label: "Uses" },
    { href: "/insights", label: "Insights" },
  ];
}
