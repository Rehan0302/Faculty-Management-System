import { createFileRoute } from "@tanstack/react-router";
import { ModulePending } from "@/components/app/module-pending";

export const Route = createFileRoute("/_authenticated/timetable")({
  head: () => ({
    meta: [
      { title: "Timetable — FacultyHub" },
      { name: "description", content: "Weekly class schedule." },
      { property: "og:title", content: "Timetable — FacultyHub" },
      { property: "og:description", content: "Weekly class schedule." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ModulePending title="Timetable" description="Weekly class schedule." />,
});
