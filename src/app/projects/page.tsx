import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { ProjectGrid } from "@/components/projects";
import { getProjects } from "@/lib/content";

export const metadata: Metadata = {
  title: "Projects",
  description: "Things I've built and shipped, with write-ups on how they work.",
};

export default function ProjectsPage() {
  return (
    <main className="mx-auto max-w-2xl px-5 pb-36">
      <PageHeader title="Projects" intro="Things I've built and shipped. Open one for how it works." />
      <ProjectGrid projects={getProjects()} />
    </main>
  );
}
