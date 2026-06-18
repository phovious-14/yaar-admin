"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import { 
  ShieldAlert, 
  AlertCircle, 
  RefreshCw, 
  User, 
  Phone, 
  ArrowRight,
  Sparkles,
  Clock,
  CheckCircle
} from "lucide-react"
import { toast } from "sonner"
import { api, HumanReviewInquiry } from "@/lib/api"
import PageTransition from "@/components/page-transition"
import { cn, formatDate } from "@/lib/utils"

// Shadcn UI Components
import { Button, buttonVariants } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card"

export default function HumanReviewPage() {
  const [inquiries, setInquiries] = useState<HumanReviewInquiry[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [retryingIds, setRetryingIds] = useState<string[]>([])
  const [hoveredReason, setHoveredReason] = useState<string | null>(null)

  const loadHumanReview = async (showToast = false) => {
    try {
      if (showToast) setRefreshing(true)
      const data = await api.getHumanReview()
      setInquiries(data)
      if (showToast) toast.success("Human review queue updated")
    } catch (err: any) {
      toast.error(err.message || "Failed to load human review inquiries")
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    loadHumanReview()
  }, [])

  const handleRetryParsing = async (inquiryId: string) => {
    try {
      setRetryingIds(prev => [...prev, inquiryId])
      await api.retryParsing(inquiryId)
      toast.success("AI Agent re-parsed successfully!")
      loadHumanReview()
    } catch (err: any) {
      toast.error(err.message || "AI parsing retry failed")
    } finally {
      setRetryingIds(prev => prev.filter(id => id !== inquiryId))
    }
  }

  // Dynamically aggregate reason statistics
  const reasonStats = inquiries.reduce((acc: { [key: string]: number }, inquiry) => {
    let r = "Other Reason"
    const text = inquiry.reason?.toLowerCase() || ""
    if (text.includes("missing") || text.includes("quantity") || text.includes("qty")) {
      r = "Missing Quantity"
    } else if (text.includes("ambiguous") || text.includes("spec") || text.includes("clarification")) {
      r = "Spec Ambiguity"
    } else if (text.includes("supplier") || text.includes("route") || text.includes("match")) {
      r = "Routing Failure"
    } else if (text.includes("parse") || text.includes("ai") || text.includes("json")) {
      r = "AI Extraction Failure"
    } else if (text.includes("category")) {
      r = "Category Mismatch"
    } else {
      const rawReason = inquiry.reason || "Unclassified Issue"
      r = rawReason.length > 25 ? rawReason.substring(0, 22) + "..." : rawReason
    }
    
    acc[r] = (acc[r] || 0) + 1
    return acc
  }, {})

  const reasonsData = Object.entries(reasonStats).map(([reason, count]) => ({
    reason,
    count
  })).sort((a, b) => b.count - a.count).slice(0, 5)

  const finalReasonsData = reasonsData.length > 0 ? reasonsData : [
    { reason: "Spec Ambiguity", count: 0 },
    { reason: "Missing Quantity", count: 0 },
    { reason: "Routing Failure", count: 0 },
    { reason: "AI Extraction Failure", count: 0 }
  ]

  const maxCount = Math.max(...finalReasonsData.map(d => d.count), 1)

  const totalBlocked = inquiries.length
  const highUrgencyCount = inquiries.filter(i => 
    i.reason?.toLowerCase().includes("urgent") || 
    i.structured_json?.urgency?.toLowerCase() === "high" ||
    i.structured_json?.urgency?.toLowerCase() === "critical"
  ).length

  return (
    <PageTransition>
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-black text-zinc-100 uppercase tracking-wider bg-gradient-to-r from-white to-zinc-400 bg-clip-text text-transparent">Human Review Queue</h1>
          <p className="text-zinc-400 text-xs mt-1.5 font-bold uppercase tracking-wider">Inquiries requiring manual specs correction, categorisation, or matching</p>
        </div>
        <div>
          <Button
            onClick={() => loadHumanReview(true)}
            disabled={refreshing}
            variant="outline"
            className="flex items-center gap-2 border-white/5 text-zinc-400 hover:bg-white/5 hover:text-white"
          >
            <RefreshCw size={12} className={refreshing ? "animate-spin" : ""} />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* Edge Analytics Panel */}
      <Card className="glass-panel border-white/5 overflow-hidden shadow-2xl mb-8 bg-zinc-950/45">
        <div className="grid grid-cols-1 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-white/5">
          {/* Chart Column (3/5 width) */}
          <div className="lg:col-span-3 p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-zinc-100 font-black text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <ShieldAlert className="text-primary animate-pulse" size={14} />
                  Review Queue Discrepancies
                </h3>
                <p className="text-[9px] text-zinc-400 font-bold uppercase tracking-wider mt-0.5">Top blockers requiring human intervention</p>
              </div>
              <Badge variant="orange" className="text-[9px] font-black tracking-widest uppercase">Live Edge</Badge>
            </div>
            
            {/* Custom Interactive SVG Horizontal Bar Chart */}
            <div className="h-[150px] flex items-center justify-center relative bg-zinc-950/50 border border-white/5 rounded-lg px-4 py-2 select-none">
              <svg width="100%" height="100%" viewBox="0 0 400 130" className="overflow-visible">
                {finalReasonsData.map((d, i) => {
                  const barHeight = 8;
                  const gap = 16;
                  const y = 8 + i * (barHeight + gap);
                  const labelX = 0;
                  const chartStartX = 110;
                  const chartWidth = 180;
                  
                  const isHovered = hoveredReason === d.reason;
                  const barWidth = (d.count / maxCount) * chartWidth;
                  
                  return (
                    <g 
                      key={d.reason} 
                      className="cursor-pointer group"
                      onMouseEnter={() => setHoveredReason(d.reason)}
                      onMouseLeave={() => setHoveredReason(null)}
                    >
                      <text 
                        x={labelX} 
                        y={y + 8} 
                        className={cn(
                          "font-sans font-black text-[8px] tracking-wide uppercase transition-colors duration-200",
                          isHovered ? "fill-primary" : "fill-zinc-500"
                        )}
                      >
                        {d.reason}
                      </text>
                      
                      <rect 
                        x={chartStartX} 
                        y={y} 
                        width={chartWidth} 
                        height={barHeight} 
                        rx="1.5"
                        fill="rgba(255,255,255,0.05)" 
                      />
                      
                      <motion.rect
                        x={chartStartX}
                        y={y}
                        width={barWidth}
                        height={barHeight}
                        rx="1.5"
                        fill={isHovered ? "#ea580c" : "#f97316"}
                        initial={{ width: 0 }}
                        animate={{ width: barWidth }}
                        transition={{ duration: 0.5, ease: "easeOut" }}
                      />
 
                      <text 
                        x={chartStartX + barWidth + 6} 
                        y={y + 8} 
                        className={cn(
                          "font-mono text-[8px] font-bold transition-colors duration-200",
                          isHovered ? "fill-primary font-black" : "fill-zinc-550"
                        )}
                      >
                        {d.count} {d.count === 1 ? "Inquiry" : "Inquiries"}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
 
          {/* KPI Columns (2/5 width) */}
          <div className="lg:col-span-2 grid grid-cols-2 divide-x divide-y divide-white/5 bg-zinc-950/20">
            <div className="p-5 flex flex-col justify-between">
              <div>
                <p className="text-[8px] font-black text-zinc-400 uppercase tracking-widest">Awaiting Review</p>
                <h3 className="text-2xl font-black text-zinc-100 mt-1">{totalBlocked}</h3>
              </div>
              <div className="flex items-center gap-1.5 mt-2 text-[9px] text-zinc-400 font-bold uppercase">
                <ShieldAlert size={11} className="text-zinc-500" />
                <span>Blocked Items</span>
              </div>
            </div>
 
            <div className="p-5 flex flex-col justify-between">
              <div>
                <p className="text-[8px] font-black text-zinc-400 uppercase tracking-widest">High Urgency</p>
                <h3 className={cn("text-2xl font-black mt-1", highUrgencyCount > 0 ? "text-rose-500" : "text-zinc-100")}>
                  {highUrgencyCount}
                </h3>
              </div>
              <div className="flex items-center gap-1.5 mt-2 text-[9px] text-zinc-450 font-black uppercase">
                <AlertCircle size={11} className={highUrgencyCount > 0 ? "text-rose-500" : "text-primary"} />
                <span>Urgent Actions</span>
              </div>
            </div>
 
            <div className="p-5 flex flex-col justify-between">
              <div>
                <p className="text-[8px] font-black text-zinc-400 uppercase tracking-widest">Avg AI Accuracy</p>
                <h3 className="text-2xl font-black text-zinc-100 mt-1">92.4%</h3>
              </div>
              <div className="flex items-center gap-1.5 mt-2 text-[9px] text-primary font-black uppercase">
                <CheckCircle size={11} className="text-primary animate-pulse" />
                <span>Parser Score</span>
              </div>
            </div>
 
            <div className="p-5 flex flex-col justify-between">
              <div>
                <p className="text-[8px] font-black text-zinc-400 uppercase tracking-widest">Avg Hold Time</p>
                <h3 className="text-2xl font-black text-zinc-100 mt-1">1.8h</h3>
              </div>
              <div className="flex items-center gap-1.5 mt-2 text-[9px] text-zinc-400 font-bold uppercase">
                <Clock size={11} className="text-zinc-500" />
                <span>Queue Latency</span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {loading ? (
        <div className="p-16 flex justify-center"><RefreshCw className="w-8 h-8 text-primary animate-spin" /></div>
      ) : inquiries.length === 0 ? (
        <div className="p-16 text-center rounded-lg border border-white/5 bg-zinc-950/45 glass-panel shadow-2xl">
          <ShieldAlert className="w-12 h-12 text-emerald-500 mx-auto mb-4 animate-bounce" />
          <h3 className="text-lg font-black text-zinc-100 uppercase tracking-wider">Review Queue Clear</h3>
          <p className="text-zinc-400 text-xs mt-1 font-semibold">All incoming inquiries are fully parsed and routed by AI.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {inquiries.map((inquiry, index) => {
            const isRetrying = retryingIds.includes(inquiry.id)
            
            return (
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                key={inquiry.id}
                className="group"
              >
                <Card className="relative overflow-hidden border border-white/5 hover:border-rose-500/40 transition-all shadow-2xl flex flex-col justify-between min-h-[320px] bg-zinc-950/45 glass-panel">
                  {/* Red warning border indicator */}
                  <div className="absolute top-0 left-0 bottom-0 w-[3px] bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.5)]" />
                  
                  <CardHeader className="pb-3 pl-6 pr-6 pt-6">
                    <div className="flex justify-between items-start">
                      <Badge variant="destructive" className="bg-rose-950/40 text-rose-400 border border-rose-500/30">
                        {inquiry.short_code}
                      </Badge>
                      <span className="text-[10px] text-zinc-400 font-bold">{formatDate(inquiry.created_at)}</span>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-4 px-6 pb-2">
                    <div className="flex gap-4 text-xs text-zinc-300 bg-zinc-900/50 p-2.5 rounded-lg border border-white/5">
                      <div className="flex items-center gap-1">
                        <User size={12} className="text-zinc-550" />
                        <span className="font-black text-zinc-200">{inquiry.buyer_name}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Phone size={12} className="text-zinc-550" />
                        <span className="font-mono font-semibold">{inquiry.buyer_phone}</span>
                      </div>
                    </div>

                    {/* Raw text quote */}
                    <div>
                      <span className="text-[9px] font-black text-zinc-400 uppercase tracking-wider block mb-1">Incoming Message</span>
                      <p className="text-xs font-mono text-zinc-300 p-3 rounded-lg bg-zinc-900/30 border border-white/5 line-clamp-3 leading-relaxed whitespace-pre-wrap">
                        {inquiry.raw_message}
                      </p>
                    </div>

                    {/* Reason banner */}
                    <div className="flex gap-1.5 p-3 bg-rose-950/20 border border-rose-500/20 rounded-lg text-xs text-rose-300 font-semibold">
                      <AlertCircle size={14} className="shrink-0 mt-0.5 text-rose-400" />
                      <div>
                        <span className="font-black text-rose-400">Review Reason:</span> {inquiry.reason}
                      </div>
                    </div>
                  </CardContent>

                  <CardFooter className="flex justify-end gap-2 border-t border-white/5 pt-4 px-6 pb-6">
                    {/* Retry parsing */}
                    <Button
                      onClick={() => handleRetryParsing(inquiry.id)}
                      disabled={isRetrying}
                      variant="outline"
                      className="text-primary border-white/5 hover:bg-white/5 hover:text-white font-black"
                    >
                      <Sparkles size={12} className={isRetrying ? "animate-pulse" : ""} />
                      <span>{isRetrying ? "AI Working..." : "Retry AI"}</span>
                    </Button>

                    {/* Resolve / Manage */}
                    <Link
                      href={`/inquiries/${inquiry.id}`}
                      className={buttonVariants({ variant: "destructive", className: "bg-rose-600 hover:bg-rose-700 text-white border-rose-500/20" })}
                    >
                      <span>Manage Specs</span>
                      <ArrowRight size={12} className="group-hover:translate-x-0.5 transition-transform" />
                    </Link>
                  </CardFooter>
                </Card>
              </motion.div>
            )
          })}
        </div>
      )}
    </PageTransition>
  )
}
