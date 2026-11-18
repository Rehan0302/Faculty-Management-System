import { createFileRoute } from "@tanstack/react-router";
import { ModulePending } from "@/components/app/module-pending";

export const Route = createFileRoute("/_authenticated/appraisals")({
  head: () => ({
    meta: [
      { title: "Appraisals — FacultyHub" },
      { name: "description", content: "Faculty appraisal records." },
      { property: "og:title", content: "Appraisals — FacultyHub" },
      { property: "og:description", content: "Faculty appraisal records." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ModulePending title="Appraisals" description="Faculty appraisal records." />,
});
