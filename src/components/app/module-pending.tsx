import { Construction } from "lucide-react";
import { EmptyState, PageHeader } from "./page";

export function ModulePending({ title, description }: { title: string; description: string }) {
  return (
    <div>
      <PageHeader title={title} description={description} />
      <div className="surface-card">
        <EmptyState
          icon={Construction}
          title="This screen isn't finished yet"
          text="The data and security rules for this module are ready; the page itself will be added next."
        />
      </div>
    </div>
  );
}
