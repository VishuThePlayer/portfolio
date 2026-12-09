import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { ProjectGrid } from "@/components/projects";
import { getProjects } from "@/lib/content";
import { Page } from "@/components/page";

export const metadata: Metadata = {
  title: "Projects",
  description: "Things I've built and shipped, with write-ups on how they work.",
};

export default function ProjectsPage() {
  return (
    <Page>
      <PageHeader title="Projects" intro="Things I've built and shipped. Open one for how it works." />
      <ProjectGrid projects={getProjects()} />
    </Page>
  );
}
