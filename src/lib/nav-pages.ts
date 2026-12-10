export type NavPage = { href: string; label: string };

/** Pages that are listed only once they have something to show. */
export type OptionalPages = { hasPosts: boolean; hasTestimonials: boolean; hasSponsors: boolean };

// The site's pages, in menu order.
export function navPages({ hasPosts, hasTestimonials, hasSponsors }: OptionalPages): NavPage[] {
  return [
    { href: "/", label: "Home" },
    { href: "/projects", label: "Projects" },
    ...(hasPosts ? [{ href: "/blog", label: "Writing" }] : []),
    { href: "/work", label: "Work" },
    { href: "/uses", label: "Uses" },
    ...(hasTestimonials ? [{ href: "/testimonials", label: "Testimonials" }] : []),
    ...(hasSponsors ? [{ href: "/sponsor", label: "Sponsor" }] : []),
    { href: "/insights", label: "Insights" },
  ];
}
