import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { requireAdmin } from "@/lib/admin-auth";
import { sidebarCounts } from "@/lib/admin-stats";
import { AdminBreadcrumb } from "./admin-breadcrumb";
import { AppSidebar } from "./app-sidebar";

export default async function PanelLayout({ children }: LayoutProps<"/admin">) {
  const admin = await requireAdmin(); // pages and actions check again: this only guards navigation
  const counts = await sidebarCounts();
  return (
    <SidebarProvider>
      <AppSidebar email={admin.email} badges={{ "/admin/orders": counts.toShip + counts.returns }} />
      <SidebarInset>
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-2 data-vertical:h-4 data-vertical:self-center" />
          <AdminBreadcrumb />
        </header>
        <div className="flex flex-1 flex-col gap-4 p-4 md:p-6">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
