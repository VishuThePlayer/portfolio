import { getSite } from "@/lib/content";
import { domainOf, renderShareCard, shareImageSize, shareImageType } from "@/lib/share-image";

export const alt = `${getSite().profile.name}, ${getSite().profile.role}`;
export const size = shareImageSize;
export const contentType = shareImageType;
// Required with output: "export": rendered once at build time.
export const dynamic = "force-static";

// The default share card for every page that doesn't have its own.
export default function Image() {
  const { profile } = getSite();
  return renderShareCard({
    eyebrow: `${profile.role} · ${profile.location}`,
    title: profile.name,
    subtitle: profile.headline,
    domain: domainOf(profile.siteUrl),
  });
}
