import { createFileRoute } from "@tanstack/react-router";
import { ModulePending } from "@/components/app/module-pending";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Settings — FacultyHub" },
      { name: "description", content: "Your profile and password." },
      { property: "og:title", content: "Settings — FacultyHub" },
      { property: "og:description", content: "Your profile and password." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ModulePending title="Settings" description="Your profile and password." />,
});
