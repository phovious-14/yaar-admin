"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { motion } from "framer-motion"
import { 
  LayoutDashboard, 
  FileText, 
  Users, 
  Building, 
  MessageSquare, 
  ShieldAlert, 
  LogOut,
  ClipboardList,
  MoreHorizontal,
  Coins,
  GitBranch,
  Mail,
  Headphones,
  Route,
  ListChecks
} from "lucide-react"
import { api } from "@/lib/api"
import { cn } from "@/lib/utils"
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"

export default function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()
  
  const [isOpen] = useState(true)
  const [counts, setCounts] = useState({ review: 0, pendingSuppliers: 0, support: 0 })
  const [userName] = useState("Admin Operation")
  const [environment, setEnvironment] = useState<"production" | "staging">("production")

  // Load counts for notification badges
  useEffect(() => {
    if (pathname === "/login") return;
    
    async function loadCounts() {
      try {
        const [metrics, supportRequests] = await Promise.all([
          api.getDashboard(),
          api.getSupportRequests(false),
        ])
        setCounts({
          review: metrics.inquiries_needing_human_review,
          pendingSuppliers: metrics.pending_supplier_registrations,
          support: supportRequests.length,
        })
      } catch (err) {
        console.error("Failed to load sidebar badge counts", err)
      }
    }
    loadCounts()
    const interval = setInterval(loadCounts, 15000) // update every 15s
    return () => clearInterval(interval)
  }, [pathname])

  useEffect(() => {
    fetch("/api/admin-environment")
      .then((response) => response.json())
      .then((data) => setEnvironment(data.environment === "staging" ? "staging" : "production"))
      .catch(() => setEnvironment("production"))
  }, [])

  const switchEnvironment = async () => {
    const nextEnvironment = environment === "production" ? "staging" : "production"
    await fetch("/api/admin-environment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ environment: nextEnvironment }),
    })
    window.location.href = "/login"
  }

  // Exclude login page from rendering sidebar
  if (pathname === "/login") return null

  const navItems = [
    { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { name: "Inquiries", href: "/inquiries", icon: FileText },
    { 
      name: "Suppliers", 
      href: "/suppliers", 
      icon: Users,
      badge: counts.pendingSuppliers > 0 ? counts.pendingSuppliers : undefined 
    },
    { name: "Buyers", href: "/buyers", icon: Building },
    { name: "Quotes", href: "/quotes", icon: ClipboardList },
    { name: "Message Logs", href: "/messages", icon: MessageSquare },
    { name: "Support Requests", href: "/support-requests", icon: Headphones, badge: counts.support || undefined },
    { 
      name: "Human Review", 
      href: "/human-review", 
      icon: ShieldAlert,
      badge: counts.review > 0 ? counts.review : undefined,
      badgeColor: "bg-red-500 text-white animate-pulse"
    },
    { name: "Product Specs", href: "/product-specifications", icon: ListChecks },
    { name: "Credit System", href: "/credits", icon: Coins },
    ...(environment === "production"
      ? [
          { name: "Test Routing", href: "/whatsapp-routing", icon: Route },
          { name: "Email Campaigns", href: "/email-campaigns", icon: Mail },
        ]
      : []),
  ]

  const handleLogout = async () => {
    try {
      await api.logout()
      router.push("/login")
    } catch (err) {
      console.error("Logout failed", err)
      router.push("/login")
    }
  }

  // Primary mobile items
  const mobilePrimaryItems = [
    { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { name: "Inquiries", href: "/inquiries", icon: FileText },
    { name: "Suppliers", href: "/suppliers", icon: Users, badge: counts.pendingSuppliers > 0 ? counts.pendingSuppliers : undefined },
    { name: "Human Review", href: "/human-review", icon: ShieldAlert, badge: counts.review > 0 ? counts.review : undefined },
  ]

  return (
    <>
      {/* Desktop Sidebar (visible on md and above) */}
      <motion.aside
        animate={{ width: isOpen ? 260 : 80 }}
        transition={{ duration: 0.3, ease: "easeInOut" }}
        className="hidden md:flex md:sticky top-4 left-4 h-[calc(100vh-2rem)] z-45 bg-zinc-950/45 backdrop-blur-xl border border-white/5 rounded-2xl flex-col justify-between shrink-0 shadow-2xl shadow-black/40 m-4 mr-0"
      >
        <div>
          {/* Logo Brand Area */}
          <div className="h-16 flex items-center px-6 border-b border-white/5 gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center font-black text-white shadow-[0_0_15px_rgba(249,115,22,0.35)]">
              Y
            </div>
            {isOpen && (
              <motion.span 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="font-black text-sm tracking-widest text-white"
              >
                YAAR ADMIN
              </motion.span>
            )}
          </div>
 
          {/* Navigation Links */}
          <nav className="mt-6 px-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon
              const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href))
              
              let badgeVariant: "orange" | "destructive" = "orange"
              if (item.name === "Human Review") {
                badgeVariant = "destructive"
              }
 
              const linkEl = (
                <Link
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-150 group relative cursor-pointer",
                    isActive 
                      ? "bg-white/[0.06] text-white border border-white/5 shadow-inner glowing-active-bar font-bold" 
                      : "text-zinc-400 hover:text-white hover:bg-white/[0.04] border-l-2 border-transparent"
                  )}
                >
                  <Icon size={18} className={cn("transition-transform duration-200 group-hover:scale-105 group-hover:rotate-3", isActive ? "text-white" : "text-zinc-400 group-hover:text-zinc-200")} />
                  {isOpen && (
                    <motion.span 
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="text-xs tracking-wider"
                    >
                      {item.name}
                    </motion.span>
                  )}

                  {item.badge !== undefined && isOpen && (
                    <Badge 
                      variant={badgeVariant}
                      className={cn(
                        "absolute right-4 text-[9px] font-black px-1.5 py-0.5",
                        item.name === "Human Review" && "animate-pulse"
                      )}
                    >
                      {item.badge}
                    </Badge>
                  )}
                </Link>
              )

              if (isOpen) {
                return <div key={item.name}>{linkEl}</div>
              }

              return (
                <Tooltip key={item.name} delayDuration={100}>
                  <TooltipTrigger asChild>
                    {linkEl}
                  </TooltipTrigger>
                  <TooltipContent side="right">
                    {item.name}
                  </TooltipContent>
                </Tooltip>
              )
            })}
          </nav>
        </div>

        {/* User Status & Logout */}
        <div className="p-4 space-y-4">
          <Separator className="bg-white/5" />

          {isOpen && (
            <Button
              onClick={switchEnvironment}
              variant="outline"
              size="sm"
              className={cn(
                "w-full justify-between border-white/10",
                environment === "staging" ? "text-amber-300 hover:text-amber-200" : "text-emerald-300 hover:text-emerald-200"
              )}
              title="Switch backend environment"
            >
              <span className="flex items-center gap-2"><GitBranch size={13} /> {environment === "staging" ? "STAGING" : "PRODUCTION"}</span>
              <span className="text-[9px] text-zinc-500">SWITCH</span>
            </Button>
          )}
          
          {isOpen && (
            <div className="px-2">
              <p className="text-[9px] text-zinc-500 font-bold uppercase tracking-wider">Logged in as</p>
              <p className="text-xs font-black text-zinc-350 truncate mt-0.5">{userName}</p>
            </div>
          )}

          <Button
            onClick={handleLogout}
            variant="ghost"
            className="w-full flex items-center justify-center gap-2 border border-white/5 hover:border-red-500/30 hover:bg-red-500/10 text-zinc-400 hover:text-red-400 transition-all duration-200"
          >
            <LogOut size={14} />
            {isOpen && <span>Logout</span>}
          </Button>
        </div>
      </motion.aside>

      {/* Mobile Floating Bottom Nav Bar (visible on screens smaller than md) */}
      <div className="fixed bottom-4 left-4 right-4 h-16 bg-zinc-950/80 backdrop-blur-xl border border-white/5 rounded-2xl z-50 flex items-center justify-around px-2 shadow-2xl shadow-black/85 md:hidden">
        {mobilePrimaryItems.map((item) => {
          const Icon = item.icon
          const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href))
          
          return (
            <Link
              key={item.name}
              href={item.href}
              className="flex flex-col items-center justify-center relative w-12 h-12 rounded-lg cursor-pointer"
            >
              <Icon size={20} className={isActive ? "text-[#f97316]" : "text-zinc-400"} />
              {isActive && (
                <span className="absolute bottom-1 w-1 h-1 rounded-full bg-[#f97316] shadow-[0_0_8px_rgba(249,115,22,0.6)]" />
              )}
              {item.badge !== undefined && (
                <Badge 
                  variant={item.name === "Human Review" ? "destructive" : "orange"}
                  className={cn(
                    "absolute -top-1 -right-1 text-[8px] font-black px-1.5 py-0 h-4 min-w-4 flex items-center justify-center rounded-full",
                    item.name === "Human Review" && "animate-pulse"
                  )}
                >
                  {item.badge}
                </Badge>
              )}
            </Link>
          )
        })}
 
        {/* More Actions Trigger */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex flex-col items-center justify-center relative w-12 h-12 rounded-lg cursor-pointer text-zinc-400 hover:text-white outline-none">
              <MoreHorizontal size={20} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="end" sideOffset={12} className="w-48 bg-zinc-950 border border-white/5 text-foreground mb-2">
            <DropdownMenuItem onClick={() => router.push("/buyers")} className="text-zinc-300 focus:bg-zinc-900 focus:text-white gap-2">
              <Building size={14} />
              <span>Buyers CRM</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push("/quotes")} className="text-zinc-300 focus:bg-zinc-900 focus:text-white gap-2">
              <ClipboardList size={14} />
              <span>Quotes</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push("/messages")} className="text-zinc-300 focus:bg-zinc-900 focus:text-white gap-2">
              <MessageSquare size={14} />
              <span>Message Logs</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push("/support-requests")} className="text-zinc-300 focus:bg-zinc-900 focus:text-white gap-2">
              <Headphones size={14} />
              <span>Support Requests{counts.support ? ` (${counts.support})` : ""}</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push("/credits")} className="text-zinc-300 focus:bg-zinc-900 focus:text-white gap-2">
              <Coins size={14} />
              <span>Credit System</span>
            </DropdownMenuItem>
            {environment === "production" && (
              <>
                <DropdownMenuItem onClick={() => router.push("/whatsapp-routing")} className="text-zinc-300 focus:bg-zinc-900 focus:text-white gap-2">
                  <Route size={14} />
                  <span>Test Routing</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => router.push("/email-campaigns")} className="text-zinc-300 focus:bg-zinc-900 focus:text-white gap-2">
                  <Mail size={14} />
                  <span>Email Campaigns</span>
                </DropdownMenuItem>
              </>
            )}
            <DropdownMenuSeparator className="bg-white/5" />
            <DropdownMenuItem onClick={switchEnvironment} className="text-amber-300 focus:bg-amber-500/20 focus:text-amber-200 gap-2">
              <GitBranch size={14} />
              <span>Switch to {environment === "production" ? "Staging" : "Production"}</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleLogout} className="text-red-400 focus:bg-red-500/20 focus:text-red-400 gap-2">
              <LogOut size={14} />
              <span>Logout</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </>
  )
}
