import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarCheck,
  CalendarClock,
  GraduationCap,
  ScrollText,
  ShieldCheck,
  Star,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "FacultyHub — Faculty Management System for colleges" },
      {
        name: "description",
        content:
          "FacultyHub brings faculty profiles, leave approvals, workload, timetables, appraisals and reports together with secure role-based access.",
      },
      { property: "og:title", content: "FacultyHub — Faculty Management System" },
      {
        property: "og:description",
        content: "Profiles, leave, workload, timetables and appraisals for Administrators, HODs, Faculty and Principals.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const MODULES = [
  { icon: Users, title: "Faculty profiles", text: "Qualifications, designations, departments and status in one directory." },
  { icon: CalendarCheck, title: "Leave & approvals", text: "Apply online, HODs approve or reject, balances update automatically." },
  { icon: BookOpen, title: "Workload allocation", text: "Assign courses and sections and see teaching hours per person." },
  { icon: CalendarClock, title: "Timetable", text: "Weekly schedules with automatic clash checks for faculty and rooms." },
  { icon: Star, title: "Appraisals", text: "Weighted teaching, research and service scores with self-assessment." },
  { icon: BarChart3, title: "Reports & export", text: "Download faculty, leave, workload and appraisal reports as CSV." },
];

const ROLES = [
  { name: "Administrator", text: "Manages accounts, roles, departments and every record." },
  { name: "Principal", text: "Institution-wide view, reviews appraisals and HOD leave." },
  { name: "HOD", text: "Approves leave and allocates workload for their department." },
  { name: "Faculty", text: "Applies for leave, views timetable, submits self-assessment." },
];

function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <section className="relative overflow-hidden bg-gradient-brand text-navy-foreground">
        <div className="grid-pattern absolute inset-0 opacity-70" />
        <header className="relative mx-auto flex max-w-6xl items-center justify-between px-5 py-6">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-navy-foreground/15">
              <GraduationCap className="h-5 w-5" />
            </span>
            <span className="font-display text-xl font-semibold">FacultyHub</span>
          </Link>
          <Button asChild variant="hero-outline">
            <Link to="/auth">Sign in</Link>
          </Button>
        </header>

        <div className="relative mx-auto grid max-w-6xl gap-12 px-5 pb-24 pt-12 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:pt-20">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-navy-foreground/10 px-3 py-1 text-xs font-semibold">
              <ShieldCheck className="h-3.5 w-3.5" /> Role-based by design
            </span>
            <h1 className="mt-6 text-4xl font-semibold leading-[1.08] sm:text-5xl lg:text-6xl">
              Run your faculty office without the paperwork.
            </h1>
            <p className="mt-6 max-w-xl text-lg text-navy-foreground/75">
              Profiles, leave, workload, timetables and appraisals — one secure workspace for your whole institution.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" variant="secondary" className="h-12">
                <Link to="/auth">
                  Get started <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="hero-outline" className="h-12">
                <Link to="/dashboard">Open dashboard</Link>
              </Button>
            </div>
          </div>

          <div className="relative">
            <div className="surface-card p-5 text-foreground shadow-elevated">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">Department overview</p>
                <span className="rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-semibold text-success">Live</span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3">
                {[
                  ["Faculty", "48"],
                  ["Pending leave", "6"],
                  ["Avg. score", "82.4"],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-muted p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{k}</p>
                    <p className="mt-1 font-display text-2xl font-semibold tabular">{v}</p>
                  </div>
                ))}
              </div>
              <div className="mt-5 flex h-28 items-end gap-2">
                {[40, 65, 52, 80, 58, 92, 70, 84].map((h, i) => (
                  <div key={i} className="flex-1 rounded-t-md bg-primary/80" style={{ height: `${h}%` }} />
                ))}
              </div>
              <div className="mt-5 space-y-2">
                {[
                  ["Dr. A. Mehta", "Casual · 2 days", "Pending"],
                  ["Prof. R. Iyer", "Duty · 1 day", "Approved"],
                ].map(([n, d, s]) => (
                  <div key={n} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
                    <div>
                      <p className="font-medium">{n}</p>
                      <p className="text-xs text-muted-foreground">{d}</p>
                    </div>
                    <span
                      className={
                        s === "Pending"
                          ? "rounded-full bg-warning-soft px-2.5 py-0.5 text-xs font-semibold text-warning-foreground"
                          : "rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-semibold text-success"
                      }
                    >
                      {s}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20">
        <h2 className="text-3xl font-semibold">Everything the faculty office handles</h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">Every module reads and writes real records, protected by row-level security.</p>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES.map((m) => (
            <div key={m.title} className="surface-card p-6">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary-soft text-primary">
                <m.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-lg font-semibold">{m.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{m.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-y bg-card">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <h2 className="text-3xl font-semibold">Four roles. Clear boundaries.</h2>
            <p className="mt-3 text-muted-foreground">
              Roles are stored separately and checked by the database on every request — never taken from the browser.
            </p>
            <div className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
              <ScrollText className="h-4 w-4 text-primary" /> Every change is written to the audit log.
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {ROLES.map((r) => (
              <div key={r.name} className="rounded-xl border bg-background p-5">
                <p className="font-display font-semibold">{r.name}</p>
                <p className="mt-1 text-sm text-muted-foreground">{r.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 py-10 text-sm text-muted-foreground sm:flex-row">
        <p>© {new Date().getFullYear()} FacultyHub</p>
        <Link to="/auth" className="font-medium text-primary hover:underline">
          Sign in to your workspace →
        </Link>
      </footer>
    </div>
  );
}
