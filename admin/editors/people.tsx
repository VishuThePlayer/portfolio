import type { Sponsors, Testimonial } from "../../shared/content/schema";
import { Rows, TextArea, TextField } from "../fields";
import { SaveBar, useFile } from "../save-bar";

export const TESTIMONIALS_PATH = "content/seed/testimonials.json";
export const SPONSORS_PATH = "content/seed/sponsors.json";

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

type Backer = Sponsors["backers"][number];

export function SponsorsEditor() {
  const [sponsors, setSponsors] = useFile<Sponsors>(SPONSORS_PATH);

  return (
    <>
      <TextArea label="Introduction" hint="A line or two above the tiers on the Sponsor page." value={sponsors.intro} onChange={(intro) => setSponsors({ ...sponsors, intro })} />
      <Rows
        label="Tiers"
        items={sponsors.tiers}
        onChange={(tiers) => setSponsors({ ...sponsors, tiers })}
        blank={() => ({ name: "", price: "", description: "", href: "https://" })}
        addLabel="Add tier"
      >
        {(tier, change) => (
          <>
            <div className="grid three">
              <TextField label="Name" value={tier.name} onChange={(name) => change({ ...tier, name })} />
              <TextField label="Price" placeholder="₹500 a month" value={tier.price} onChange={(price) => change({ ...tier, price })} />
              <TextField label="Payment page" hint="The tier's page on the payment service." value={tier.href} onChange={(href) => change({ ...tier, href })} />
            </div>
            <TextField label="What it's for" value={tier.description} onChange={(description) => change({ ...tier, description })} />
          </>
        )}
      </Rows>
      <Rows<Backer>
        label="Backers"
        items={sponsors.backers}
        onChange={(backers) => setSponsors({ ...sponsors, backers })}
        blank={() => ({ name: "" })}
        addLabel="Add backer"
      >
        {(backer, change) => (
          <div className="grid">
            <TextField label="Name" value={backer.name} onChange={(name) => change({ ...backer, name })} />
            <TextField label="Link (optional)" value={backer.href ?? ""} onChange={(href) => change(href ? { name: backer.name, href } : { name: backer.name })} />
          </div>
        )}
      </Rows>
      <p className="hint">Backers are entered by hand: add a name only after the payment service shows their payment, and only if they want to be listed.</p>
      <SaveBar path={SPONSORS_PATH} />
    </>
  );
}
