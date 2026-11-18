import { createFileRoute } from "@tanstack/react-router";
import { ModulePending } from "@/components/app/module-pending";

export const Route = createFileRoute("/_authenticated/leaves")({
  head: () => ({
    meta: [
      { title: "My leave — FacultyHub" },
      { name: "description", content: "Apply for leave and track your balances." },
      { property: "og:title", content: "My leave — FacultyHub" },
      { property: "og:description", content: "Apply for leave and track your balances." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ModulePending title="My leave" description="Apply for leave and track your balances." />,
});
