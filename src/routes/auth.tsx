import { useEffect, useState } from "react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { toast } from "sonner";
import { GraduationCap, Loader2, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type AuthSearch = { redirect?: string | undefined };

function safePath(p?: string | null) {
  if (!p || !p.startsWith("/") || p.startsWith("//")) return "/dashboard";
  return p;
}

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): AuthSearch => ({
    redirect: typeof search["redirect"] === "string" ? search["redirect"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Sign in — FacultyHub" },
      { name: "description", content: "Sign in to FacultyHub to manage faculty, leave and academic workload." },
      { property: "og:title", content: "Sign in — FacultyHub" },
      { property: "og:description", content: "Secure, role-based access for administrators, HODs, faculty and principals." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const search = Route.useSearch();
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [loading, setLoading] = useState(false);

  const finish = () => {
    const stored = sessionStorage.getItem("fh-redirect");
    sessionStorage.removeItem("fh-redirect");
    router.history.push(safePath(search.redirect ?? stored));
  };

  useEffect(() => {
    if (search.redirect) sessionStorage.setItem("fh-redirect", safePath(search.redirect));
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) finish();
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) finish();
    });
    return () => data.subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSignIn = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: String(f.get("email")).trim(),
      password: String(f.get("password")),
    });
    setLoading(false);
    if (error) toast.error(error.message);
  };

  const onSignUp = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const full_name = String(f.get("full_name")).trim();
    const email = String(f.get("email")).trim();
    const password = String(f.get("password"));
    if (full_name.length < 2) { toast.error("Please enter your full name"); return; }
    if (password.length < 8) { toast.error("Password must be at least 8 characters"); return; }
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name } },
    });
    if (!error && !data.session) {
      // Email confirmation is off, so sign in straight away if signUp returned no session.
      const res = await supabase.auth.signInWithPassword({ email, password });
      setLoading(false);
      if (res.error) toast.error(res.error.message);
      return;
    }
    setLoading(false);
    if (error) { toast.error(error.message); return; }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-gradient-brand p-12 text-navy-foreground lg:flex lg:flex-col">
        <div className="grid-pattern absolute inset-0 opacity-60" />
        <Link to="/" className="relative flex items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-navy-foreground/15">
            <GraduationCap className="h-5 w-5" />
          </span>
          <span className="font-display text-xl font-semibold">FacultyHub</span>
        </Link>
        <div className="relative mt-auto max-w-md">
          <h2 className="text-4xl font-semibold leading-tight">Every faculty record, leave request and timetable — in one place.</h2>
          <p className="mt-4 text-navy-foreground/75">
            Administrators, HODs, faculty and principals each see exactly what their role allows.
          </p>
          <div className="mt-8 flex items-center gap-2 text-sm text-navy-foreground/80">
            <ShieldCheck className="h-4 w-4" /> Role-based access enforced on every record
          </div>
        </div>
      </aside>

      <main className="flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          <Link to="/" className="mb-8 flex items-center gap-2 lg:hidden">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-primary-foreground">
              <GraduationCap className="h-5 w-5" />
            </span>
            <span className="font-display text-lg font-semibold">FacultyHub</span>
          </Link>

            <div>
              <h1 className="text-3xl font-semibold">{mode === "signin" ? "Welcome back" : "Create your account"}</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                {mode === "signin" ? "Sign in to your FacultyHub account." : "New accounts start with Faculty access. An administrator assigns other roles."}
              </p>
              <Tabs value={mode} onValueChange={(v) => setMode(v as "signin" | "signup")} className="mt-6">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="signin">Sign in</TabsTrigger>
                  <TabsTrigger value="signup">Sign up</TabsTrigger>
                </TabsList>
                <TabsContent value="signin">
                  <form onSubmit={onSignIn} className="mt-4 space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input id="email" name="email" type="email" required autoComplete="email" className="h-11" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="password">Password</Label>
                      <Input id="password" name="password" type="password" required autoComplete="current-password" className="h-11" />
                    </div>
                    <Button type="submit" className="h-11 w-full" disabled={loading}>
                      {loading ? <Loader2 className="animate-spin" /> : null} Login
                    </Button>
                  </form>
                </TabsContent>
                <TabsContent value="signup">
                  <form onSubmit={onSignUp} className="mt-4 space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="full_name">Full name</Label>
                      <Input id="full_name" name="full_name" required maxLength={120} autoComplete="name" className="h-11" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="s-email">Email</Label>
                      <Input id="s-email" name="email" type="email" required autoComplete="email" className="h-11" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="s-password">Password</Label>
                      <Input id="s-password" name="password" type="password" required minLength={8} autoComplete="new-password" className="h-11" />
                      <p className="text-xs text-muted-foreground">At least 8 characters.</p>
                    </div>
                    <Button type="submit" className="h-11 w-full" disabled={loading}>
                      {loading ? <Loader2 className="animate-spin" /> : null} Create account
                    </Button>
                  </form>
                </TabsContent>
              </Tabs>
            </div>
        </div>
      </main>
    </div>
  );
}
