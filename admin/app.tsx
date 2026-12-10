import { useState, type ReactNode } from "react";
import { api } from "./api";
import { ProfileEditor, SectionsEditor, SocialsEditor, StackEditor } from "./editors/site";
import { EducationEditor, ExperienceEditor, UsesEditor } from "./editors/work";
import { ContentProvider, useContent } from "./store";

type Screen = { id: string; title: string; intro: string; render: () => ReactNode };

const screens: Screen[] = [
  { id: "profile", title: "Profile", intro: "Your name, the hero text and the links to your files.", render: () => <ProfileEditor /> },
  { id: "socials", title: "Socials", intro: "The profile links in the hero, the footer and the dock.", render: () => <SocialsEditor /> },
  { id: "stack", title: "Stack", intro: "The technologies in the scrolling rows.", render: () => <StackEditor /> },
  { id: "sections", title: "Sections", intro: "Which home page sections show, their titles and their order.", render: () => <SectionsEditor /> },
  { id: "experience", title: "Experience", intro: "Where you have worked.", render: () => <ExperienceEditor /> },
  { id: "education", title: "Education", intro: "School and achievements.", render: () => <EducationEditor /> },
  { id: "uses", title: "Uses", intro: "The toolbox row and the Uses page.", render: () => <UsesEditor /> },
];

export function App() {
  return (
    <ContentProvider>
      <Shell />
    </ContentProvider>
  );
}

function Shell() {
  const { me, drafts } = useContent();
  const [screenId, setScreenId] = useState(screens[0].id);
  const screen = screens.find((item) => item.id === screenId) ?? screens[0];
  const draftCount = Object.keys(drafts).length;

  const signOut = async () => {
    await api.signOut();
    location.reload();
  };

  return (
    <div className="shell">
      <nav className="sidebar" aria-label="Admin">
        <p className="brand">Admin</p>
        <ul>
          {screens.map((item) => (
            <li key={item.id}>
              <button type="button" className={item.id === screen.id ? "current" : undefined} onClick={() => setScreenId(item.id)}>
                {item.title}
              </button>
            </li>
          ))}
        </ul>
        <div className="sidebar-foot">
          <p data-testid="draft-count">{draftCount === 0 ? "No drafts" : draftCount === 1 ? "1 draft" : `${draftCount} drafts`}</p>
          <a href="/" target="_blank" rel="noreferrer">
            Open the site
          </a>
          {/* Dev mode has no session to end. */}
          {me.mode !== "dev" && (
            <button type="button" onClick={signOut}>
              Sign out
            </button>
          )}
        </div>
      </nav>

      <main className="screen">
        <header>
          <h1>{screen.title}</h1>
          <p>{screen.intro}</p>
        </header>
        {screen.render()}
      </main>
    </div>
  );
}
