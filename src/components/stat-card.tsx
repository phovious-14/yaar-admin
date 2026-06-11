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
}

export default function StatCard({
  title,
  value,
  icon: Icon,
  description,
  trend,
  highlight = false,
  onClick,
  className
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
          "h-full p-6 flex flex-col justify-between relative overflow-hidden transition-all duration-200 border-zinc-200 shadow-sm",
          onClick && "hover:border-[#f97316] hover:shadow-[0_4px_20px_rgba(249,115,22,0.05)]",
          highlight && "border-[#f97316]/30 bg-orange-50/20",
          className
        )}
      >
        <div className="flex justify-between items-start mb-4">
          <div>
            <p className="text-[9px] font-black text-zinc-500 tracking-wider uppercase mb-1">{title}</p>
            <h3 className="text-2xl font-black text-zinc-900 tracking-tight">{value}</h3>
          </div>
          <div className={cn(
            "p-2.5 rounded border transition-colors",
            highlight 
              ? "bg-[#f97316] border-[#f97316] text-white shadow-sm shadow-orange-500/10" 
              : "bg-zinc-50 border-zinc-200 text-zinc-400"
          )}>
            <Icon size={16} />
          </div>
        </div>

        <div>
          {trend && (
            <div className="flex items-center gap-1.5 text-[10px] mt-2">
              <span className="font-extrabold px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-800 border border-zinc-200">
                {trend.value}
              </span>
              <span className="text-zinc-500 font-semibold">{trend.label}</span>
            </div>
          )}
          {description && !trend && (
            <p className="text-[10px] text-zinc-500 mt-2 font-semibold">{description}</p>
          )}
        </div>
      </Card>
    </motion.div>
  )
}
