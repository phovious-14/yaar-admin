"use client"

import { usePathname } from "next/navigation"
import Sidebar from "@/components/sidebar"
import { cn } from "@/lib/utils"
import { TooltipProvider } from "@/components/ui/tooltip"

export default function LayoutWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const isLoginPage = pathname === "/login"
  const isFullScreenWorkspace = pathname.startsWith("/suppliers/new") || pathname.startsWith("/product-specifications")

  return (
    <TooltipProvider>
      <div className="flex min-h-screen w-full relative bg-background text-foreground font-sans overflow-x-hidden">
        {/* Ambient Lights & Grid Matrix Layer */}
        {!isLoginPage && (
          <div className="absolute inset-0 pointer-events-none overflow-hidden z-0">
            {/* Top Right Orange Glow */}
            <div className="absolute -top-[200px] -right-[150px] w-[600px] h-[600px] rounded-full bg-orange-500/[0.07] blur-[130px]" />
            {/* Bottom Left Purple Glow */}
            <div className="absolute -bottom-[150px] -left-[100px] w-[500px] h-[500px] rounded-full bg-purple-500/[0.06] blur-[120px]" />
            {/* Dotted Grid Background */}
            <div className="absolute inset-0 bg-dot-matrix opacity-[0.85]" />
          </div>
        )}

        {!isLoginPage && <Sidebar />}
        <main className={cn(
          "flex-1 min-h-screen flex flex-col w-full transition-all duration-300 relative z-10",
          isLoginPage ? "p-0" : isFullScreenWorkspace ? "min-w-0 p-0 pb-24 pt-16 md:pb-0 md:pt-0" : "p-4 pb-24 md:p-8 md:pl-6 md:pb-8"
        )}>
          {children}
        </main>
      </div>
    </TooltipProvider>
  )
}
