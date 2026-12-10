import type { Metadata } from "next";
import { Page } from "@/components/page";
import { PageHeader } from "@/components/page-header";
import { TestimonialList } from "@/components/testimonials";
import { getTestimonials } from "@/lib/content";

const testimonials = getTestimonials();

export const metadata: Metadata = {
  title: "Testimonials",
  description: "What people I've worked with have said.",
  // While there is nothing to read, the page is in no menu or sitemap, and search engines are asked to skip it.
  robots: testimonials.length ? undefined : { index: false },
};

export default function TestimonialsPage() {
  return (
    <Page>
      <PageHeader title="Testimonials" intro="What people I've worked with have said." />
      {testimonials.length ? <TestimonialList testimonials={testimonials} /> : <p className="py-6 text-muted">Nothing here yet.</p>}
    </Page>
  );
}
