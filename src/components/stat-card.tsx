"use client"

import { motion } from "framer-motion"
import { LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { Card } from "@/components/ui/card"

interface StatCardProps {
  title: string
  value: string | number
  icon: LucideIcon
  description?: string
  trend?: {
    value: string | number
    label: string
    isPositive: boolean
  }
  highlight?: boolean
  onClick?: () => void
  className?: string
  tone?: "neutral" | "info" | "network" | "success" | "warning" | "danger"
}

const toneStyles = {
  neutral: { icon: "bg-zinc-900/50 border-white/5 text-zinc-400", activeIcon: "bg-zinc-700 border-zinc-600 text-white", hover: "hover:border-zinc-600/60", highlight: "border-zinc-600/40 bg-zinc-800/20" },
  info: { icon: "bg-info/10 border-info/20 text-info", activeIcon: "bg-info border-info text-white", hover: "hover:border-info/35 hover:shadow-[0_4px_25px_hsl(var(--info)/0.08)]", highlight: "border-info/30 bg-info/10" },
  network: { icon: "bg-network/10 border-network/20 text-network", activeIcon: "bg-network border-network text-white", hover: "hover:border-network/35 hover:shadow-[0_4px_25px_hsl(var(--network)/0.08)]", highlight: "border-network/30 bg-network/10" },
  success: { icon: "bg-success/10 border-success/20 text-success", activeIcon: "bg-success border-success text-white", hover: "hover:border-success/35 hover:shadow-[0_4px_25px_hsl(var(--success)/0.08)]", highlight: "border-success/30 bg-success/10" },
  warning: { icon: "bg-warning/10 border-warning/20 text-warning", activeIcon: "bg-warning border-warning text-zinc-950", hover: "hover:border-warning/35 hover:shadow-[0_4px_25px_hsl(var(--warning)/0.08)]", highlight: "border-warning/30 bg-warning/10" },
  danger: { icon: "bg-red-500/10 border-red-500/20 text-red-400", activeIcon: "bg-red-500 border-red-500 text-white", hover: "hover:border-red-500/35 hover:shadow-[0_4px_25px_rgba(239,68,68,0.08)]", highlight: "border-red-500/30 bg-red-500/10" },
} as const

export default function StatCard({
  title,
  value,
  icon: Icon,
  description,
  trend,
  highlight = false,
  onClick,
  className,
  tone = "neutral",
}: StatCardProps) {
  return (
    <motion.div
      whileHover={{ y: -2 }}
      transition={{ duration: 0.15, ease: "easeInOut" }}
      onClick={onClick}
      className={cn(onClick && "cursor-pointer", "h-full")}
    >
      <Card
        className={cn(
          "glass-panel border-white/5 h-full p-6 flex flex-col justify-between relative overflow-hidden transition-all duration-200 bg-zinc-950/45 shadow-2xl",
          onClick && toneStyles[tone].hover,
          highlight && toneStyles[tone].highlight,
          className
        )}
      >
        <div className="flex justify-between items-start mb-4">
          <div>
            <p className="text-[9px] font-black text-zinc-400 tracking-wider uppercase mb-1">{title}</p>
            <h3 className="text-2xl font-black text-zinc-100 tracking-tight">{value}</h3>
          </div>
          <div className={cn(
            "p-2.5 rounded border transition-colors",
            highlight 
              ? toneStyles[tone].activeIcon
              : toneStyles[tone].icon
          )}>
            <Icon size={16} />
          </div>
        </div>

        <div>
          {trend && (
            <div className="flex items-center gap-1.5 text-[10px] mt-2">
              <span className="font-extrabold px-1.5 py-0.5 rounded bg-zinc-900/50 text-zinc-300 border border-white/5">
                {trend.value}
              </span>
              <span className="text-zinc-450 font-semibold">{trend.label}</span>
            </div>
          )}
          {description && !trend && (
            <p className="text-[10px] text-zinc-400 mt-2 font-semibold">{description}</p>
          )}
        </div>
      </Card>
    </motion.div>
  )
}
