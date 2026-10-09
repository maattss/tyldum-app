import { UserButton } from "@clerk/react";
import { CalendarDays, LayoutDashboard, Wallet } from "lucide-react";
import { NavLink, useLocation } from "react-router";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

const NAVIGATION = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/month", label: "Month", icon: CalendarDays },
  { to: "/assets", label: "Assets", icon: Wallet },
] as const;

export function AppSidebar() {
  const { pathname } = useLocation();

  return (
    <Sidebar>
      <SidebarHeader>
        <NavLink to="/dashboard" className="flex items-center gap-2 px-2 py-1.5">
          <img src="/favicon.svg" alt="" className="size-6" />
          <span className="text-base font-semibold">Saldo</span>
        </NavLink>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {NAVIGATION.map(({ to, label, icon: Icon }) => (
                <SidebarMenuItem key={to}>
                  {/* Prefix match, so /assets/12 still highlights Assets. */}
                  <SidebarMenuButton asChild isActive={pathname.startsWith(to)}>
                    <NavLink to={to}>
                      <Icon />
                      <span>{label}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <div className="flex items-center justify-between px-2 py-1">
          {/* Clerk's menu also opens its account screen: profile, password, 2FA, passkeys. */}
          <UserButton />
          <ThemeToggle />
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
