import { createFileRoute } from "@tanstack/react-router";
import { ModulePending } from "@/components/app/module-pending";

export const Route = createFileRoute("/_authenticated/audit")({
  head: () => ({
    meta: [
      { title: "Audit log — FacultyHub" },
      { name: "description", content: "Every change made in FacultyHub." },
      { property: "og:title", content: "Audit log — FacultyHub" },
      { property: "og:description", content: "Every change made in FacultyHub." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ModulePending title="Audit log" description="Every change made in FacultyHub." />,
});
