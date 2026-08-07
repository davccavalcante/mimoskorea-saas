"use client";

import { CaretUpDown, SignOut } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MkdMonogram, MkdWordmark } from "@/components/layout/mkd-logo";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
  SidebarRail,
} from "@/components/ui/sidebar";
import { logoutAction } from "@/lib/auth/logout-action";
import { filterNav, navConfig } from "@/lib/nav";
import type { Sector } from "@/lib/state/types";
import { cn } from "@/lib/utils";

/**
 * The official Mimos Korea Design logo (`components/layout/mkd-logo.tsx`).
 * Wordmark when the menu is expanded; monogram when collapsed (icons).
 * Inherits the theme colour via `currentColor` (black in light, white in dark).
 */
function MkdLogo() {
  return (
    <Link
      href="/dashboard"
      className="flex items-center gap-2 px-2 py-1.5 outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md text-foreground"
      aria-label="Mimos Korea Design · Início"
    >
      <MkdWordmark className="h-7 group-data-[collapsible=icon]:hidden" />
      <MkdMonogram className="hidden size-7 group-data-[collapsible=icon]:block" />
    </Link>
  );
}

export function AppSidebar({
  sector,
  isOwner = false,
}: {
  sector?: Sector | undefined;
  isOwner?: boolean;
}) {
  const pathname = usePathname();
  const groups = filterNav(navConfig, { sector, isOwner });

  const isActive = (href: string) => {
    if (href === "/dashboard") return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border">
      <SidebarHeader className="border-b border-sidebar-border">
        <div className="flex h-12 items-center">
          <MkdLogo />
        </div>
      </SidebarHeader>

      <SidebarContent className="gap-0">
        {groups.map((group, idx) => (
          <SidebarGroup key={idx}>
            {group.label ? (
              <SidebarGroupLabel className="text-[11px] uppercase tracking-wider text-muted-foreground">
                {group.label}
              </SidebarGroupLabel>
            ) : null}
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const active = isActive(item.href);
                  const Icon = item.icon;
                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        asChild
                        isActive={active}
                        tooltip={item.label}
                        className={cn(
                          "h-9 gap-2 rounded-md text-sm",
                          "data-[active=true]:bg-sidebar-accent data-[active=true]:text-sidebar-accent-foreground data-[active=true]:font-medium",
                        )}
                      >
                        <Link href={item.href}>
                          {Icon ? (
                            <Icon className="size-4 shrink-0" aria-hidden />
                          ) : null}
                          <span className="truncate">{item.label}</span>
                          {typeof item.badge === "number" ? (
                            <span className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-muted px-1.5 text-[11px] font-medium text-muted-foreground">
                              {item.badge}
                            </span>
                          ) : null}
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton
                  size="lg"
                  className="gap-2 data-[state=open]:bg-sidebar-accent"
                >
                  <Avatar className="size-7 rounded-md">
                    <AvatarFallback className="rounded-md bg-foreground text-background text-[11px] font-medium">
                      MK
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex min-w-0 flex-1 flex-col text-left leading-tight">
                    <span className="truncate text-sm font-medium">
                      Mimos Korea
                    </span>
                    <span className="truncate text-[11px] text-muted-foreground">
                      Plano interno
                    </span>
                  </div>
                  <CaretUpDown className="ml-auto size-4 shrink-0 text-muted-foreground" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                side="right"
                align="end"
                className="w-56"
                sideOffset={8}
              >
                <DropdownMenuLabel className="text-xs text-muted-foreground">
                  Conta
                </DropdownMenuLabel>
                {isOwner || sector === "administracao" ? (
                  <>
                    <DropdownMenuItem asChild>
                      <Link href="/settings">Configurações</Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/settings/integrations">Integrações</Link>
                    </DropdownMenuItem>
                  </>
                ) : null}
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <form action={logoutAction} className="w-full">
                    <button
                      type="submit"
                      className="flex w-full cursor-pointer items-center gap-2 text-destructive focus:text-destructive"
                    >
                      <SignOut className="size-4" aria-hidden />
                      Sair
                    </button>
                  </form>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
