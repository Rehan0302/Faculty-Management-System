import type { ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  ScrollText,
  Settings,
  Star,
  Users,
  type LucideIcon,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { primaryRole, useMe } from "@/lib/auth";
import { ROLE_LABEL, type AppRole } from "@/lib/constants";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { NotificationBell } from "./notification-bell";
import { UserAvatar } from "./user-avatar";

type NavPath =
  | "/dashboard"
  | "/notifications"
  | "/faculty"
  | "/departments"
  | "/leaves"
  | "/approvals"
  | "/courses"
  | "/timetable"
  | "/appraisals"
  | "/reports"
  | "/audit"
  | "/settings";
type NavItem = { to: NavPath; label: string; icon: LucideIcon; roles?: AppRole[] };

const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: "Overview",
    items: [
      { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { to: "/notifications", label: "Notifications", icon: Bell },
    ],
  },
  {
    group: "People",
    items: [
      { to: "/faculty", label: "Faculty", icon: Users },
      { to: "/departments", label: "Departments", icon: Building2 },
    ],
  },
  {
    group: "Leave",
    items: [
      { to: "/leaves", label: "My leave", icon: CalendarDays },
      { to: "/approvals", label: "Approvals", icon: CalendarCheck, roles: ["hod", "admin", "principal"] },
    ],
  },
  {
    group: "Academics",
    items: [
      { to: "/courses", label: "Courses & workload", icon: BookOpen },
      { to: "/timetable", label: "Timetable", icon: CalendarClock },
      { to: "/appraisals", label: "Appraisals", icon: Star },
    ],
  },
  {
    group: "Administration",
    items: [
      { to: "/reports", label: "Reports", icon: BarChart3, roles: ["admin", "principal", "hod"] },
      { to: "/audit", label: "Audit log", icon: ScrollText, roles: ["admin", "principal"] },
      { to: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

function useSignOut() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };
}

function AppSidebar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { hasAny } = useMe();
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="px-3 py-4">
        <Link to="/dashboard" className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground">
            <GraduationCap className="h-5 w-5" />
          </span>
          <span className="font-display text-lg font-semibold text-sidebar-accent-foreground group-data-[collapsible=icon]:hidden">
            FacultyHub
          </span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        {NAV.map((g) => {
          const items = g.items.filter((i) => !i.roles || hasAny(i.roles));
          if (!items.length) return null;
          return (
            <SidebarGroup key={g.group}>
              <SidebarGroupLabel className="text-sidebar-foreground/50">{g.group}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {items.map((item) => {
                    const active = pathname === item.to || pathname.startsWith(item.to + "/");
                    return (
                      <SidebarMenuItem key={item.to}>
                        <SidebarMenuButton asChild isActive={active} tooltip={item.label}>
                          <Link to={item.to}>
                            <item.icon />
                            <span>{item.label}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          );
        })}
      </SidebarContent>
      <SidebarFooter className="p-3 group-data-[collapsible=icon]:hidden">
        <div className="rounded-xl bg-sidebar-accent p-3 text-xs text-sidebar-foreground">
          <p className="font-semibold text-sidebar-accent-foreground">Academic year</p>
          <p className="mt-0.5">Role-based access is enforced on every record.</p>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}

function UserMenu() {
  const { me, roles } = useMe();
  const signOut = useSignOut();
  const name = me?.profile?.full_name || me?.email || "";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center gap-2.5 rounded-xl px-1.5 py-1 transition-colors hover:bg-muted">
        <UserAvatar name={name} path={me?.profile?.avatar_url} className="h-8 w-8" />
        <span className="hidden text-left leading-tight md:block">
          <span className="block max-w-40 truncate text-sm font-semibold">{name}</span>
          <span className="block text-xs text-muted-foreground">{ROLE_LABEL[primaryRole(roles)]}</span>
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel>
          <p className="truncate text-sm">{name}</p>
          <p className="truncate text-xs font-normal text-muted-foreground">{me?.email}</p>
          <div className="mt-2 flex flex-wrap gap-1">
            {roles.map((r) => (
              <Badge key={r} variant="soft">
                {ROLE_LABEL[r]}
              </Badge>
            ))}
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/settings">
            <Settings className="mr-2 h-4 w-4" /> Profile & settings
          </Link>
        </DropdownMenuItem>
        {me ? (
          <DropdownMenuItem asChild>
            <Link to="/faculty/$id" params={{ id: me.id }}>
              <ClipboardCheck className="mr-2 h-4 w-4" /> My faculty record
            </Link>
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={signOut} className="text-destructive focus:text-destructive">
          <LogOut className="mr-2 h-4 w-4" /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="min-w-0 bg-background">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-card/85 px-4 backdrop-blur md:px-6">
          <SidebarTrigger />
          <div className="hidden text-sm text-muted-foreground sm:block">Faculty Management System</div>
          <div className="ml-auto flex items-center gap-1.5">
            <NotificationBell />
            <UserMenu />
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:px-6 md:py-8">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
