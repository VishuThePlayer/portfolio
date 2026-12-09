import type { MetadataRoute } from "next";
import { getSite } from "@/lib/content";

// Required with output: "export", as for the RSS route.
export const dynamic = "force-static";

// /robots.txt: everything is public, and search engines are pointed at the sitemap.
export default function robots(): MetadataRoute.Robots {
  const base = getSite().profile.siteUrl;
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${base}/sitemap.xml`,
  };
}
