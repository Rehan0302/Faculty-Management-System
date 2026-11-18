import { createFileRoute } from "@tanstack/react-router";
import { ModulePending } from "@/components/app/module-pending";

export const Route = createFileRoute("/_authenticated/approvals")({
  head: () => ({
    meta: [
      { title: "Leave approvals — FacultyHub" },
      { name: "description", content: "Review leave requests from your department." },
      { property: "og:title", content: "Leave approvals — FacultyHub" },
      { property: "og:description", content: "Review leave requests from your department." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ModulePending title="Leave approvals" description="Review leave requests from your department." />,
});
