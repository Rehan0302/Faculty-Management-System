import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Mail, Phone, UserX } from "lucide-react";
import { profileQuery } from "@/lib/queries";
import { useMe } from "@/lib/auth";
import { FACULTY_STATUS_LABEL, ROLE_LABEL } from "@/lib/constants";
import { EmptyState, LoadingRows, PageHeader, Panel } from "@/components/app/page";
import { ProfileForm } from "@/components/app/profile-form";
import { UserAvatar } from "@/components/app/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/faculty/$id")({
  head: () => ({
    meta: [
      { title: "Faculty profile — FacultyHub" },
      { name: "description", content: "Faculty member details, contact information and employment record." },
      { property: "og:title", content: "Faculty profile — FacultyHub" },
      { property: "og:description", content: "Faculty member details, contact information and employment record." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FacultyProfilePage,
});

function FacultyProfilePage() {
  const { id } = Route.useParams();
  const { isAdmin, me } = useMe();
  const { data: p, isLoading } = useQuery(profileQuery(id));

  const back = (
    <Button variant="outline" asChild>
      <Link to="/faculty"><ArrowLeft /> Back to faculty</Link>
    </Button>
  );
  if (isLoading) return <LoadingRows rows={6} />;
  if (!p) {
    return (
      <div>
        <PageHeader title="Faculty profile" actions={back} />
        <div className="surface-card">
          <EmptyState icon={UserX} title="Profile not found" text="It may have been removed, or you don't have access to it." />
        </div>
      </div>
    );
  }
  const roles = p.user_roles.map((r) => r.role);
  const canEdit = isAdmin || me?.id === p.id;

  return (
    <div>
      <PageHeader title={p.full_name || "Unnamed"} description={[p.designation, p.department?.name].filter(Boolean).join(" · ")} actions={back} />
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <Panel>
          <div className="flex flex-col items-center text-center">
            <UserAvatar name={p.full_name} path={p.avatar_url} className="h-20 w-20 text-xl" />
            <p className="mt-3 text-lg font-semibold">{p.full_name}</p>
            <div className="mt-2 flex flex-wrap justify-center gap-1">
              {roles.map((r) => <Badge key={r} variant={r === "faculty" ? "muted" : "soft"}>{ROLE_LABEL[r]}</Badge>)}
              {!p.approved ? <Badge variant="warning">Pending approval</Badge> : <Badge variant="muted">{FACULTY_STATUS_LABEL[p.status]}</Badge>}
            </div>
          </div>
          <dl className="mt-6 space-y-3 text-sm">
            <Row label="Email" value={<span className="inline-flex items-center gap-1"><Mail className="h-3.5 w-3.5" />{p.email}</span>} />
            <Row label="Phone" value={p.phone ? <span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5" />{p.phone}</span> : null} />
            <Row label="Employee code" value={p.employee_code} />
            <Row label="Department" value={p.department?.name} />
            <Row label="Qualification" value={p.qualification} />
            <Row label="Specialisation" value={p.specialization} />
            <Row label="Joined" value={p.joining_date} />
          </dl>
          {p.bio ? <p className="mt-4 border-t pt-4 text-sm text-muted-foreground">{p.bio}</p> : null}
        </Panel>
        {canEdit ? (
          <Panel title="Edit profile" description={isAdmin ? "Administrators can update employment details and role." : "Update your personal details."}>
            <ProfileForm key={p.updated_at} profile={p} roles={roles} />
          </Panel>
        ) : null}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{value || <span className="text-muted-foreground">—</span>}</dd>
    </div>
  );
}
