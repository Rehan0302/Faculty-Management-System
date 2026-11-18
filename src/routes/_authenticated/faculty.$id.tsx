import { createFileRoute } from "@tanstack/react-router";
import { ModulePending } from "@/components/app/module-pending";

export const Route = createFileRoute("/_authenticated/faculty/$id")({
  head: () => ({
    meta: [
      { title: "Faculty profile — FacultyHub" },
      { name: "description", content: "Faculty member details." },
      { property: "og:title", content: "Faculty profile — FacultyHub" },
      { property: "og:description", content: "Faculty member details." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ModulePending title="Faculty profile" description="Faculty member details." />,
});
