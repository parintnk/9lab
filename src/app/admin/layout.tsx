import type { Metadata } from "next";
import { Toaster } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";

export const metadata: Metadata = { title: "9Lab Admin", robots: { index: false, follow: false } };

// Admin root: shadcn look (Geist, semantic tokens). The storefront's Arial rule on <body> is overridden here.
export default function AdminRoot({ children }: LayoutProps<"/admin">) {
  return (
    <div className="min-h-svh bg-background font-sans text-foreground">
      <TooltipProvider>
        <Toaster>{children}</Toaster>
      </TooltipProvider>
    </div>
  );
}
