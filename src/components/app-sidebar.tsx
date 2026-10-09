import {
  CalendarDays,
  ChevronsUpDown,
  LayoutDashboard,
  LogOut,
  UserRound,
  Wallet,
} from "lucide-react";
import { NavLink, useLocation, useNavigate } from "react-router";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { signOut } from "@/lib/auth-client";

const NAVIGATION = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/month", label: "Month", icon: CalendarDays },
  { to: "/assets", label: "Assets", icon: Wallet },
] as const;

export function AppSidebar({ user }: { user: { name: string; email: string } }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();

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
        <div className="flex items-center gap-1">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <SidebarMenuButton className="h-auto min-w-0 flex-1 py-1.5">
                <span className="bg-muted flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-medium">
                  {user.name.charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1 text-left leading-tight">
                  <span className="block truncate text-sm font-medium">{user.name}</span>
                  <span className="text-muted-foreground block truncate text-xs">{user.email}</span>
                </span>
                <ChevronsUpDown className="text-muted-foreground" />
              </SidebarMenuButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="start" className="w-56">
              <DropdownMenuLabel className="truncate font-normal">{user.email}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => navigate("/account")}>
                <UserRound />
                Account
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={async () => {
                  await signOut();
                  void navigate("/sign-in", { replace: true });
                }}
              >
                <LogOut />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <ThemeToggle />
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
