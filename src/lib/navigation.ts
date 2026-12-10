import "server-only";

import { getPosts, getSponsors, getTestimonials } from "@/lib/content";
import { hasSponsorContent } from "@/components/sponsors";
import { navPages, type NavPage } from "@/lib/nav-pages";

export type { NavPage };

// Footer, dock, sitemap.xml and the command palette all read the site's pages from here.
export const getNavPages = (): NavPage[] => navPages({
    hasPosts: getPosts().length > 0,
    hasTestimonials: getTestimonials().length > 0,
    hasSponsors: hasSponsorContent(getSponsors()),
  });
