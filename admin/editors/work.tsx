import type { Education, Job, Uses } from "../../shared/content/schema";
import { Rows, StringRows, TextField } from "../fields";
import { SaveBar, useFile } from "../save-bar";

export const EXPERIENCE_PATH = "content/seed/experience.json";
export const EDUCATION_PATH = "content/seed/education.json";
export const USES_PATH = "content/seed/uses.json";

export function ExperienceEditor() {
  const [jobs, setJobs] = useFile<Job[]>(EXPERIENCE_PATH);

  return (
    <>
      <Rows
        label="Jobs, newest first"
        items={jobs}
        onChange={setJobs}
        blank={() => ({ company: "", role: "", period: "", place: "", points: [] })}
        addLabel="Add job"
      >
        {(job, change) => (
          <>
            <div className="grid">
              <TextField label="Company" value={job.company} onChange={(company) => change({ ...job, company })} />
              <TextField label="Role" value={job.role} onChange={(role) => change({ ...job, role })} />
              <TextField label="Period" placeholder="Aug 2026 – Present" value={job.period} onChange={(period) => change({ ...job, period })} />
              <TextField label="Place" value={job.place} onChange={(place) => change({ ...job, place })} />
            </div>
            <StringRows label="What you did" items={job.points} onChange={(points) => change({ ...job, points })} addLabel="Add point" multiline />
          </>
        )}
      </Rows>
      <SaveBar path={EXPERIENCE_PATH} />
    </>
  );
}

export function EducationEditor() {
  const [education, setEducation] = useFile<Education>(EDUCATION_PATH);
  const set = (change: Partial<Education>) => setEducation({ ...education, ...change });

  return (
    <>
      <div className="grid">
        <TextField label="School" value={education.school} onChange={(school) => set({ school })} />
        <TextField label="Degree" value={education.degree} onChange={(degree) => set({ degree })} />
        <TextField label="Period" value={education.period} onChange={(period) => set({ period })} />
        <TextField label="Note" hint="Shown after the degree, e.g. a grade." value={education.note} onChange={(note) => set({ note })} />
      </div>
      <StringRows label="Achievements" items={education.achievements} onChange={(achievements) => set({ achievements })} addLabel="Add achievement" />
      <SaveBar path={EDUCATION_PATH} />
    </>
  );
}

type UsesItem = Uses["groups"][number]["items"][number];

// An empty link is left out of the file, because the schema wants a full address or nothing.
const withLink = ({ name, note }: UsesItem, href: string): UsesItem => (href ? { name, note, href } : { name, note });

export function UsesEditor() {
  const [uses, setUses] = useFile<Uses>(USES_PATH);

  return (
    <>
      <StringRows label="Toolbox row on the home page" items={uses.toolbox} onChange={(toolbox) => setUses({ ...uses, toolbox })} addLabel="Add tool" />
      <Rows
        label="Groups on the Uses page"
        items={uses.groups}
        onChange={(groups) => setUses({ ...uses, groups })}
        blank={() => ({ title: "", items: [] })}
        addLabel="Add group"
      >
        {(group, change) => (
          <>
            <TextField label="Group title" value={group.title} onChange={(title) => change({ ...group, title })} />
            <Rows<UsesItem> label="Items" items={group.items} onChange={(items) => change({ ...group, items })} blank={() => ({ name: "", note: "" })} addLabel="Add item">
              {(item, changeItem) => (
                <div className="grid three">
                  <TextField label="Name" value={item.name} onChange={(name) => changeItem({ ...item, name })} />
                  <TextField label="Note" value={item.note} onChange={(note) => changeItem({ ...item, note })} />
                  <TextField label="Link (optional)" value={item.href ?? ""} onChange={(href) => changeItem(withLink(item, href))} />
                </div>
              )}
            </Rows>
          </>
        )}
      </Rows>
      <SaveBar path={USES_PATH} />
    </>
  );
}
