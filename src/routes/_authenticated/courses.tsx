import { createFileRoute } from "@tanstack/react-router";
import { ModulePending } from "@/components/app/module-pending";

export const Route = createFileRoute("/_authenticated/courses")({
  head: () => ({
    meta: [
      { title: "Courses & workload — FacultyHub" },
      { name: "description", content: "Courses and teaching allocations." },
      { property: "og:title", content: "Courses & workload — FacultyHub" },
      { property: "og:description", content: "Courses and teaching allocations." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ModulePending title="Courses & workload" description="Courses and teaching allocations." />,
});
