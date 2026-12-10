import { socialNames, type Site } from "../../shared/content/schema";
import { Checkbox, NumberField, Rows, Select, StringRows, TextField } from "../fields";
import { SaveBar, useFile } from "../save-bar";

// The four screens that edit content/seed/site.json, each a different part of it.

export const SITE_PATH = "content/seed/site.json";

export function ProfileEditor() {
  const [site, setSite] = useFile<Site>(SITE_PATH);
  const { profile } = site;
  const set = (change: Partial<Site["profile"]>) => setSite({ ...site, profile: { ...profile, ...change } });

  return (
    <>
      <div className="grid">
        <TextField label="Name" value={profile.name} onChange={(name) => set({ name })} />
        <TextField label="GitHub username" value={profile.handle} onChange={(handle) => set({ handle })} />
        <TextField label="Role" value={profile.role} onChange={(role) => set({ role })} />
        <TextField label="Location" value={profile.location} onChange={(location) => set({ location })} />
        <TextField label="Email" type="email" value={profile.email} onChange={(email) => set({ email })} />
        <TextField label="Site address" type="url" value={profile.siteUrl} onChange={(siteUrl) => set({ siteUrl })} />
      </div>
      <Checkbox label="Show the “Open to new roles” badge" checked={profile.available} onChange={(available) => set({ available })} />
      <TextField label="Headline" hint="Used in link previews and search results." value={profile.headline} onChange={(headline) => set({ headline })} />
      <StringRows label="“Building …” phrases" items={profile.roles} onChange={(roles) => set({ roles })} addLabel="Add phrase" />
      <StringRows label="About paragraphs" items={profile.about} onChange={(about) => set({ about })} addLabel="Add paragraph" multiline />
      <p className="hint">Wrap a word or phrase in double brackets, like [[paying customers]], to highlight it.</p>
      <div className="grid">
        <TextField label="Avatar" hint="An image address such as /media/avatar.jpg. Empty shows your initials." value={profile.avatarUrl} onChange={(avatarUrl) => set({ avatarUrl })} />
        <TextField label="Banner" hint="An image or video address. Empty shows the animated pipeline." value={profile.bannerSrc} onChange={(bannerSrc) => set({ bannerSrc })} />
        <TextField label="Resume" hint="e.g. /resume.pdf. Empty hides the resume buttons." value={profile.resumeUrl} onChange={(resumeUrl) => set({ resumeUrl })} />
      </div>
      <SaveBar path={SITE_PATH} />
    </>
  );
}

export function SocialsEditor() {
  const [site, setSite] = useFile<Site>(SITE_PATH);

  return (
    <>
      <Rows
        label="Profiles, in the order they appear"
        items={site.socials}
        onChange={(socials) => setSite({ ...site, socials })}
        blank={() => ({ name: "github" as const, label: "", href: "https://" })}
        addLabel="Add profile"
      >
        {(social, change) => (
          <div className="grid three">
            <Select label="Icon" value={social.name} options={socialNames} onChange={(name) => change({ ...social, name })} />
            <TextField label="Label" value={social.label} onChange={(label) => change({ ...social, label })} />
            <TextField label="Link" value={social.href} onChange={(href) => change({ ...social, href })} />
          </div>
        )}
      </Rows>
      <SaveBar path={SITE_PATH} />
    </>
  );
}

export function StackEditor() {
  const [site, setSite] = useFile<Site>(SITE_PATH);

  return (
    <>
      <StringRows label="Technologies in the scrolling rows" items={site.stack} onChange={(stack) => setSite({ ...site, stack })} addLabel="Add technology" />
      <p className="hint">Names the site has a logo for get it; others show a generic icon.</p>
      <SaveBar path={SITE_PATH} />
    </>
  );
}

export function SectionsEditor() {
  const [site, setSite] = useFile<Site>(SITE_PATH);

  return (
    <>
      <Rows label="Home page sections, top to bottom" items={site.sections} onChange={(sections) => setSite({ ...site, sections })}>
        {(section, change) => (
          <div className="grid section-row">
            <TextField label={`Title (${section.id})`} value={section.title} onChange={(title) => change({ ...section, title })} />
            <Checkbox label="Shown" checked={section.enabled} onChange={(enabled) => change({ ...section, enabled })} />
          </div>
        )}
      </Rows>
      <NumberField
        label="Visitors before the Insights chart shows"
        hint="The home page shows the chart once the last 7 days have this many visitors. 0 always shows it."
        value={site.insights.minVisitors}
        onChange={(minVisitors) => setSite({ ...site, insights: { minVisitors } })}
      />
      <SaveBar path={SITE_PATH} />
    </>
  );
}
