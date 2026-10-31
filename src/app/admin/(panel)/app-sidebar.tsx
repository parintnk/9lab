"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronsUpDownIcon, KeyRoundIcon, LayoutDashboardIcon, FileTextIcon, HouseIcon, LogOutIcon, MegaphoneIcon, PackageIcon, StarIcon, TagIcon, BellIcon, SettingsIcon, ShoppingBagIcon, TagsIcon, TicketPercentIcon, UsersIcon, type LucideIcon } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu,
  SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, SidebarRail,
} from "@/components/ui/sidebar";
import { logoutAction } from "./actions";

// Each milestone adds its entries here (Orders, Products, Categories, Coupons, Content, Settings).
const NAV: { group: string; items: { href: string; label: string; icon: LucideIcon }[] }[] = [
  { group: "Overview", items: [{ href: "/admin", label: "Dashboard", icon: LayoutDashboardIcon }] },
  { group: "Sales", items: [{ href: "/admin/orders", label: "Orders", icon: ShoppingBagIcon }, { href: "/admin/members", label: "Members", icon: UsersIcon }, { href: "/admin/coupons", label: "Coupons", icon: TicketPercentIcon }, { href: "/admin/addons", label: "Add-on deals", icon: TagIcon }] },
  { group: "Catalog", items: [{ href: "/admin/products", label: "Products", icon: PackageIcon }, { href: "/admin/categories", label: "Categories", icon: TagsIcon }, { href: "/admin/reviews", label: "Reviews", icon: StarIcon }, { href: "/admin/notify", label: "Notify me", icon: BellIcon }] },
  { group: "Content", items: [{ href: "/admin/home", label: "Home page", icon: HouseIcon }, { href: "/admin/content", label: "Announcement & menus", icon: MegaphoneIcon }, { href: "/admin/pages", label: "Pages", icon: FileTextIcon }] },
  { group: "Store", items: [{ href: "/admin/settings", label: "Settings", icon: SettingsIcon }] },
];

/** `badges`: number shown next to a menu item (e.g. orders waiting to ship); hidden at 0. */
export function AppSidebar({ email, badges = {} }: { email: string; badges?: Record<string, number> }) {
  const path = usePathname();
  const active = (href: string) => (href === "/admin" ? path === href : path.startsWith(href));
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link href="/admin" />}>
              <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sm font-bold text-sidebar-primary-foreground">9L</div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold">9Lab</span>
                <span className="truncate text-xs text-muted-foreground">Admin</span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {NAV.map((g) => (
          <SidebarGroup key={g.group}>
            <SidebarGroupLabel>{g.group}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {g.items.map((i) => (
                  <SidebarMenuItem key={i.href}>
                    <SidebarMenuButton isActive={active(i.href)} tooltip={i.label} render={<Link href={i.href} />}>
                      <i.icon />
                      <span>{i.label}</span>
                    </SidebarMenuButton>
                    {!!badges[i.href] && <SidebarMenuBadge>{badges[i.href]}</SidebarMenuBadge>}
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger render={<SidebarMenuButton size="lg" />}>
                <Avatar className="size-8 rounded-lg">
                  <AvatarFallback className="rounded-lg">{email.slice(0, 2).toUpperCase()}</AvatarFallback>
                </Avatar>
                <span className="flex-1 truncate text-left text-sm">{email}</span>
                <ChevronsUpDownIcon className="ml-auto" />
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="start" className="min-w-56">
                <DropdownMenuGroup>
                  <DropdownMenuItem render={<Link href="/admin/account" />}>
                    <KeyRoundIcon />
                    Change password
                  </DropdownMenuItem>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuItem onClick={() => logoutAction()}>
                    <LogOutIcon />
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
