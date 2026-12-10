import "server-only";

import { getPosts, getTestimonials } from "@/lib/content";
import { navPages, type NavPage } from "@/lib/nav-pages";

export type { NavPage };

// Footer, dock, sitemap.xml and the command palette all read the site's pages from here.
export const getNavPages = (): NavPage[] => navPages({ hasPosts: getPosts().length > 0, hasTestimonials: getTestimonials().length > 0 });
