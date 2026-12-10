import { useEffect, useState, type ReactNode } from "react";
import { api } from "./api";
import { PostsEditor, ProjectsEditor } from "./editors/markdown";
import { MediaEditor } from "./editors/media";
import { SponsorsEditor, TestimonialsEditor } from "./editors/people";
import { ProfileEditor, SectionsEditor, SocialsEditor, StackEditor } from "./editors/site";
import { EducationEditor, ExperienceEditor, UsesEditor } from "./editors/work";
import { countUnread, Inbox } from "./inbox";
import { HomePreview } from "./preview/home";
import { PublishScreen } from "./publish";
import { ContentProvider, useContent } from "./store";

type ScreenTools = { setUnread: (unread: number) => void };
type Screen = {
  id: string;
  title: string;
  intro: string;
  render: (tools: ScreenTools) => ReactNode;
  /** Uses the full width, for screens with a preview. */
  wide?: boolean;
};

const screens: Screen[] = [
  { id: "profile", title: "Profile", intro: "Your name, the hero text and the links to your files.", render: () => <ProfileEditor /> },
  { id: "socials", title: "Socials", intro: "The profile links in the hero, the footer and the dock.", render: () => <SocialsEditor /> },
  { id: "stack", title: "Stack", intro: "The technologies in the scrolling rows.", render: () => <StackEditor /> },
  { id: "sections", title: "Sections", intro: "Which home page sections show, their titles and their order.", render: () => <SectionsEditor /> },
  { id: "experience", title: "Experience", intro: "Where you have worked.", render: () => <ExperienceEditor /> },
  { id: "education", title: "Education", intro: "School and achievements.", render: () => <EducationEditor /> },
  { id: "uses", title: "Uses", intro: "The toolbox row and the Uses page.", render: () => <UsesEditor /> },
  {
    id: "testimonials",
    title: "Testimonials",
    intro: "What people have said about working with you. The section and its page stay hidden while this is empty.",
    render: () => <TestimonialsEditor />,
  },
  {
    id: "sponsors",
    title: "Sponsors",
    intro: "Ways to support your work, and who has. The section and its page stay hidden while there are no tiers and no backers.",
    render: () => <SponsorsEditor />,
  },
  { id: "projects", title: "Projects", intro: "Project cards and their case studies.", render: () => <ProjectsEditor />, wide: true },
  { id: "posts", title: "Posts", intro: "Blog posts. A post is live once it is published and not held back.", render: () => <PostsEditor />, wide: true },
  { id: "media", title: "Media", intro: "Images for posts and projects.", render: () => <MediaEditor /> },
  { id: "preview", title: "Preview", intro: "The home page with your changes.", render: () => <HomePreview />, wide: true },
  { id: "publish", title: "Publish", intro: "Send your drafts to the live site as one commit.", render: () => <PublishScreen /> },
  {
    id: "inbox",
    title: "Inbox",
    intro: "Messages from the contact form. They are deleted after 180 days.",
    render: ({ setUnread }) => <Inbox onUnreadChange={setUnread} />,
  },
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
  const [unread, setUnread] = useState(0);

  // Asked once, so the menu can say there is mail without the inbox being opened.
  useEffect(() => {
    api
      .messages()
      .then((messages) => setUnread(countUnread(messages)))
      .catch(() => undefined);
  }, []);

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
                {item.id === "inbox" && unread > 0 && ` (${unread})`}
              </button>
            </li>
          ))}
        </ul>
        <div className="sidebar-foot">
          <p data-testid="draft-count">{draftCount === 0 ? "No drafts" : draftCount === 1 ? "1 draft" : `${draftCount} drafts`}</p>
          {draftCount > 0 && screen.id !== "publish" && (
            <button type="button" className="publish-link" onClick={() => setScreenId("publish")}>
              Review and publish
            </button>
          )}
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

      <main className={screen.wide ? "screen wide" : "screen"}>
        <header>
          <h1>{screen.title}</h1>
          <p>{screen.intro}</p>
        </header>
        {/* Keyed, so switching between two screens of the same kind starts each one fresh. */}
        <div key={screen.id}>{screen.render({ setUnread })}</div>
      </main>
    </div>
  );
}
