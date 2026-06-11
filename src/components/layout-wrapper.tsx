"use client"

import { usePathname } from "next/navigation"
import Sidebar from "@/components/sidebar"
import { cn } from "@/lib/utils"
import { TooltipProvider } from "@/components/ui/tooltip"

export default function LayoutWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const isLoginPage = pathname === "/login"

  return (
    <TooltipProvider>
      <div className="flex min-h-screen w-full relative bg-white text-zinc-900 font-sans">
        {!isLoginPage && <Sidebar />}
        <main className={cn(
          "flex-1 min-h-screen flex flex-col w-full transition-all duration-300 relative z-10",
          isLoginPage ? "p-0" : "p-4 pb-24 md:p-8 md:pl-6 md:pb-8"
        )}>
          {children}
        </main>
      </div>
    </TooltipProvider>
  )
}
