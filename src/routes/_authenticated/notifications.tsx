import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { Bell } from "lucide-react";
import { useMe } from "@/lib/auth";
import { markAllRead, useNotifications } from "@/components/app/notification-bell";
import { EmptyState, LoadingRows, PageHeader } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/notifications")({
  head: () => ({
    meta: [
      { title: "Notifications — FacultyHub" },
      { name: "description", content: "Your FacultyHub notifications." },
      { property: "og:title", content: "Notifications — FacultyHub" },
      { property: "og:description", content: "Your FacultyHub notifications." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: NotificationsPage,
});

function NotificationsPage() {
  const { me } = useMe();
  const qc = useQueryClient();
  const { data = [], isLoading } = useNotifications(200);
  return (
    <div>
      <PageHeader
        title="Notifications"
        description="Leave decisions, allocations and appraisal updates."
        actions={
          me ? (
            <Button
              variant="outline"
              onClick={async () => {
                await markAllRead(me.id);
                qc.invalidateQueries({ queryKey: ["notifications"] });
              }}
            >
              Mark all read
            </Button>
          ) : null
        }
      />
      <div className="surface-card">
        {isLoading ? (
          <div className="p-4"><LoadingRows /></div>
        ) : data.length === 0 ? (
          <EmptyState icon={Bell} title="No notifications yet" />
        ) : (
          data.map((n) => (
            <div key={n.id} className={cn("border-b px-5 py-4 last:border-0", !n.read && "bg-primary-soft/60")}>
              <p className="font-medium">{n.title}</p>
              {n.body ? <p className="mt-0.5 text-sm text-muted-foreground">{n.body}</p> : null}
              <p className="mt-1 text-xs text-muted-foreground">
                {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
