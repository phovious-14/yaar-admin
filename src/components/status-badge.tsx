"use client"

import { cn } from "@/lib/utils"

interface StatusBadgeProps {
  status: string
  className?: string
}

export default function StatusBadge({ status, className }: StatusBadgeProps) {
  const normalized = (status || "").toLowerCase().replace(/_/g, " ")

  const getStyle = () => {
    switch (normalized) {
      // Completed / Approved (Pure High-Contrast Solid Black)
      case "closed":
      case "approved":
      case "replied":
      case "valid":
        return "bg-black text-white border-black font-extrabold"

      // Active / Ready (Orange Highlight Accent)
      case "ready to route":
      case "active":
      case "sent":
        return "bg-orange-50 text-[#ea580c] border-[#f97316]/30 font-bold"

      // In Progress / Waiting (Neutral Grays)
      case "waiting for quotes":
      case "routed to suppliers":
      case "buyer reviewing":
      case "clarifying specs":
        return "bg-zinc-100 text-zinc-700 border-zinc-200"

      // Attention required (Dashed Orange Border)
      case "human review":
      case "pending":
      case "failed":
      case "needs clarification":
      case "quote incomplete":
        return "bg-orange-50/20 text-[#ea580c] border border-dashed border-[#f97316] font-semibold"

      // Muted / Inactive (Light zinc)
      case "cancelled":
      case "expired":
      case "inactive":
      case "invalid":
      default:
        return "bg-zinc-50 text-zinc-400 border-zinc-200"
    }
  }

  const getDotColor = () => {
    switch (normalized) {
      case "closed":
      case "approved":
      case "replied":
      case "valid":
        return "bg-white"
      case "ready to route":
      case "active":
      case "sent":
      case "human review":
      case "pending":
      case "failed":
      case "needs clarification":
      case "quote incomplete":
        return "bg-[#f97316]"
      default:
        return "bg-zinc-400"
    }
  }

  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 rounded text-[10px] uppercase font-semibold border tracking-wider whitespace-nowrap",
        getStyle(),
        className
      )}
    >
      <span className={cn(
        "w-1 h-1 rounded-full mr-1.5 shrink-0 animate-pulse",
        getDotColor()
      )} />
      {normalized}
    </span>
  )
}
