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
        return "border-success/30 bg-success/10 text-success font-extrabold"

      // Active / Ready (Orange Highlight Accent)
      case "ready to route":
      case "active":
      case "sent":
        return "border-network/30 bg-network/10 text-network font-bold"

      // In Progress / Waiting (Neutral Grays)
      case "waiting for quotes":
      case "routed to suppliers":
      case "buyer reviewing":
      case "clarifying specs":
        return "border-info/30 bg-info/10 text-info"

      // Attention required (Dashed Orange Border)
      case "human review":
      case "pending":
      case "needs clarification":
      case "quote incomplete":
        return "border border-warning/40 bg-warning/10 text-warning font-semibold"

      case "failed":
        return "border border-red-500/40 bg-red-500/10 text-red-400 font-semibold"

      // Muted / Inactive (Light zinc)
      case "cancelled":
      case "expired":
      case "inactive":
      case "invalid":
      default:
        return "border-zinc-700 bg-zinc-900/60 text-zinc-400"
    }
  }

  const getDotColor = () => {
    switch (normalized) {
      case "closed":
      case "approved":
      case "replied":
      case "valid":
        return "bg-success"
      case "ready to route":
      case "active":
      case "sent":
        return "bg-network"
      case "human review":
      case "pending":
      case "needs clarification":
      case "quote incomplete":
        return "bg-warning"
      case "waiting for quotes":
      case "routed to suppliers":
      case "buyer reviewing":
      case "clarifying specs":
        return "bg-info"
      case "failed":
        return "bg-red-500"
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
