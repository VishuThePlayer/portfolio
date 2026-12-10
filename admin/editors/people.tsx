import type { Testimonial } from "../../shared/content/schema";
import { Rows, TextArea, TextField } from "../fields";
import { SaveBar, useFile } from "../save-bar";

export const TESTIMONIALS_PATH = "content/seed/testimonials.json";

// An empty link is left out of the file, because the schema wants a full address or nothing.
const withLink = ({ name, role, quote }: Testimonial, href: string): Testimonial => (href ? { name, role, quote, href } : { name, role, quote });

export function TestimonialsEditor() {
  const [testimonials, setTestimonials] = useFile<Testimonial[]>(TESTIMONIALS_PATH);

  return (
    <>
      <p className="hint">Only add words a person really said, and that they have agreed to see quoted here.</p>
      <Rows<Testimonial>
        label="Testimonials, in the order they appear"
        items={testimonials}
        onChange={setTestimonials}
        blank={() => ({ name: "", role: "", quote: "" })}
        addLabel="Add testimonial"
      >
        {(testimonial, change) => (
          <>
            <div className="grid three">
              <TextField label="Name" value={testimonial.name} onChange={(name) => change({ ...testimonial, name })} />
              <TextField label="Who they are" placeholder="Engineering Manager, Acme" value={testimonial.role} onChange={(role) => change({ ...testimonial, role })} />
              <TextField label="Link (optional)" value={testimonial.href ?? ""} onChange={(href) => change(withLink(testimonial, href))} />
            </div>
            <TextArea label="What they said" value={testimonial.quote} onChange={(quote) => change({ ...testimonial, quote })} />
          </>
        )}
      </Rows>
      <SaveBar path={TESTIMONIALS_PATH} />
    </>
  );
}
