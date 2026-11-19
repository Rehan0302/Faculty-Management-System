import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";
import { profileQuery } from "@/lib/queries";
import { errorMessage } from "@/lib/constants";
import { LoadingRows, PageHeader, Panel } from "@/components/app/page";
import { ProfileForm } from "@/components/app/profile-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Settings — FacultyHub" },
      { name: "description", content: "Update your profile details and change your password." },
      { property: "og:title", content: "Settings — FacultyHub" },
      { property: "og:description", content: "Update your profile details and change your password." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { me } = useMe();
  const { data: p, isLoading } = useQuery({ ...profileQuery(me?.id ?? ""), enabled: !!me?.id });
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");

  const changePw = useMutation({
    mutationFn: async () => {
      if (pw.length < 8) throw new Error("Password must be at least 8 characters");
      if (pw !== pw2) throw new Error("Passwords do not match");
      const { error } = await supabase.auth.updateUser({ password: pw });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Password updated");
      setPw("");
      setPw2("");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <div>
      <PageHeader title="Settings" description="Your profile and password." />
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <Panel title="Profile">
          {isLoading || !p ? <LoadingRows /> : <ProfileForm key={p.updated_at} profile={p} roles={p.user_roles.map((r) => r.role)} />}
        </Panel>
        <Panel title="Change password">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              changePw.mutate();
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="pw">New password</Label>
              <Input id="pw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} minLength={8} maxLength={72} autoComplete="new-password" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pw2">Confirm password</Label>
              <Input id="pw2" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} minLength={8} maxLength={72} autoComplete="new-password" required />
            </div>
            <Button type="submit" disabled={changePw.isPending} className="w-full">
              {changePw.isPending ? <Loader2 className="animate-spin" /> : null} Update password
            </Button>
          </form>
        </Panel>
      </div>
    </div>
  );
}
