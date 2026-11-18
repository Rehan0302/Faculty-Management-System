import { createFileRoute } from "@tanstack/react-router";
import { ModulePending } from "@/components/app/module-pending";

export const Route = createFileRoute("/_authenticated/reports")({
  head: () => ({
    meta: [
      { title: "Reports — FacultyHub" },
      { name: "description", content: "Faculty, leave, workload and appraisal reports." },
      { property: "og:title", content: "Reports — FacultyHub" },
      { property: "og:description", content: "Faculty, leave, workload and appraisal reports." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ModulePending title="Reports" description="Faculty, leave, workload and appraisal reports." />,
});
