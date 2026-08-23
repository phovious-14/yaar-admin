import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center rounded px-2 py-0.5 text-[9px] font-black uppercase tracking-wider transition-colors focus:outline-none focus:ring-1 focus:ring-ring",
  {
    variants: {
      variant: {
        default:
          "border border-transparent bg-primary text-primary-foreground shadow hover:bg-primary/90",
        secondary:
          "border border-transparent bg-zinc-800/80 text-zinc-300 hover:bg-zinc-700",
        destructive:
          "border border-red-900/30 bg-red-950/40 text-red-400",
        outline: "border border-border text-muted-foreground bg-transparent",
        orange: "border border-primary/30 bg-primary/10 text-primary",
        info: "border border-info/30 bg-info/10 text-info",
        network: "border border-network/30 bg-network/10 text-network",
        success: "border border-success/30 bg-success/10 text-success",
        warning: "border border-warning/30 bg-warning/10 text-warning",
        black: "border border-zinc-800 bg-zinc-900 text-foreground",
        zinc: "border border-zinc-800 bg-zinc-900/50 text-zinc-400",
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
