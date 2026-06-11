import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center rounded px-2 py-0.5 text-[9px] font-black uppercase tracking-wider transition-colors focus:outline-none focus:ring-1 focus:ring-[#f97316]",
  {
    variants: {
      variant: {
        default:
          "border border-transparent bg-black text-white shadow hover:bg-zinc-800",
        secondary:
          "border border-transparent bg-zinc-100 text-zinc-800 hover:bg-zinc-200",
        destructive:
          "border border-transparent bg-red-50 text-red-700 border-red-200",
        outline: "border border-zinc-200 text-zinc-700 bg-white",
        orange: "border border-orange-200 bg-orange-50 text-[#ea580c]",
        black: "border border-black bg-black text-white",
        zinc: "border border-zinc-200 bg-zinc-50 text-zinc-500",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge, badgeVariants }
