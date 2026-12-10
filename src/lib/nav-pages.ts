export type NavPage = { href: string; label: string };

// The site's pages, in menu order. Writing only appears once a post is published.
export function navPages(hasPosts: boolean): NavPage[] {
  return [
    { href: "/", label: "Home" },
    { href: "/projects", label: "Projects" },
    ...(hasPosts ? [{ href: "/blog", label: "Writing" }] : []),
    { href: "/work", label: "Work" },
    { href: "/uses", label: "Uses" },
    { href: "/insights", label: "Insights" },
  ];
}
