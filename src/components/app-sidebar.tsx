import { useQueryClient } from "@tanstack/react-query";
import { ChevronsUpDown, Home, LogOut, UserRound } from "lucide-react";
import { NavLink, useLocation, useNavigate } from "react-router";
import { Avatar } from "@/components/avatar";
import { LanguageToggle } from "@/components/language-toggle";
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
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { signOut } from "@/lib/auth-client";
import { useLocale, useMessages } from "@/lib/i18n/context";
import { shellMessages } from "@/lib/i18n/shell";
import { isCurrent, prefetchPage, useVisibleModules } from "@/modules";

export function AppSidebar({ user }: { user: { name: string; email: string } }) {
  const client = useQueryClient();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { locale } = useLocale();
  const t = useMessages(shellMessages);
  const modules = useVisibleModules();

  return (
    <Sidebar>
      <SidebarHeader>
        <NavLink to="/" className="flex items-center gap-2 px-2 py-1.5">
          <img src="/favicon.svg" alt="" className="size-6" />
          <span className="text-base font-semibold">{t.appName}</span>
        </NavLink>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={pathname === "/"}>
                  <NavLink to="/">
                    <Home />
                    <span>{t.home}</span>
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {modules.map((module) => (
          <SidebarGroup key={module.id}>
            <SidebarGroupLabel>{module.name[locale]}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {module.nav.map(({ path, label, icon: Icon }) => {
                  const to = module.path + path;

                  return (
                    <SidebarMenuItem key={to}>
                      <SidebarMenuButton asChild isActive={isCurrent(pathname, to, path === "")}>
                        <NavLink
                          to={to}
                          end={path === ""}
                          // The page's data on its way as the pointer comes to the link.
                          onPointerEnter={() => prefetchPage(client, to)}
                        >
                          <Icon />
                          <span>{label[locale]}</span>
                        </NavLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter>
        <div className="flex items-center gap-1">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <SidebarMenuButton className="h-auto min-w-0 flex-1 py-1.5">
                <Avatar className="size-8" />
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
                {t.account}
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={async () => {
                  await signOut();
                  void navigate("/sign-in", { replace: true });
                }}
              >
                <LogOut />
                {t.signOut}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <LanguageToggle />
          <ThemeToggle />
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
