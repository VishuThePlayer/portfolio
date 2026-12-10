import { ArrowUpRight } from "lucide-react";
import type { Testimonial } from "@/lib/content/schema";

// Quotes from people the owner has worked with, each with who said it.
export function TestimonialList({ testimonials }: { testimonials: Testimonial[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {testimonials.map((testimonial) => (
        <li key={`${testimonial.name}: ${testimonial.quote}`}>
          <figure className="flex h-full flex-col justify-between gap-5 rounded-2xl border border-border bg-subtle p-6">
            <blockquote className="font-serif text-lg leading-relaxed italic">“{testimonial.quote}”</blockquote>
            <figcaption className="text-sm">
              {testimonial.href ? (
                <a href={testimonial.href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium hover:text-accent">
                  {testimonial.name} <ArrowUpRight className="size-3.5 text-muted" aria-hidden="true" />
                </a>
              ) : (
                <span className="font-medium">{testimonial.name}</span>
              )}
              {testimonial.role && <span className="block text-muted">{testimonial.role}</span>}
            </figcaption>
          </figure>
        </li>
      ))}
    </ul>
  );
}
