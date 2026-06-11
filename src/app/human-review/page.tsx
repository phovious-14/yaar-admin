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
  Sparkles
} from "lucide-react"
import { toast } from "sonner"
import { api, HumanReviewInquiry } from "@/lib/api"
import PageTransition from "@/components/page-transition"
import { formatDate } from "@/lib/utils"

// Shadcn UI Components
import { Button, buttonVariants } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card"

export default function HumanReviewPage() {
  const [inquiries, setInquiries] = useState<HumanReviewInquiry[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [retryingIds, setRetryingIds] = useState<string[]>([])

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

  return (
    <PageTransition>
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-black text-zinc-900 uppercase tracking-wider">Human Review Queue</h1>
          <p className="text-zinc-500 text-xs mt-1.5 font-bold uppercase tracking-wider">Inquiries requiring manual specs correction, categorisation, or matching</p>
        </div>
        <div>
          <Button
            onClick={() => loadHumanReview(true)}
            disabled={refreshing}
            variant="outline"
            className="flex items-center gap-2"
          >
            <RefreshCw size={12} className={refreshing ? "animate-spin" : ""} />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="p-16 flex justify-center"><RefreshCw className="w-8 h-8 text-[#f97316] animate-spin" /></div>
      ) : inquiries.length === 0 ? (
        <div className="p-16 text-center rounded-lg border border-zinc-200 bg-white shadow-sm">
          <ShieldAlert className="w-12 h-12 text-emerald-500 mx-auto mb-4 animate-bounce" />
          <h3 className="text-lg font-black text-zinc-900 uppercase tracking-wider">Review Queue Clear</h3>
          <p className="text-zinc-500 text-xs mt-1 font-semibold">All incoming inquiries are fully parsed and routed by AI.</p>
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
                <Card className="relative overflow-hidden border border-zinc-200 hover:border-red-500/30 transition-all shadow-sm flex flex-col justify-between min-h-[320px]">
                  {/* Red warning border indicator */}
                  <div className="absolute top-0 left-0 bottom-0 w-[3px] bg-red-500" />
                  
                  <CardHeader className="pb-3 pl-6 pr-6 pt-6">
                    <div className="flex justify-between items-start">
                      <Badge variant="destructive">
                        {inquiry.short_code}
                      </Badge>
                      <span className="text-[10px] text-zinc-500 font-bold">{formatDate(inquiry.created_at)}</span>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-4 px-6 pb-2">
                    <div className="flex gap-4 text-xs text-zinc-650 bg-zinc-50 p-2.5 rounded-lg border border-zinc-200">
                      <div className="flex items-center gap-1">
                        <User size={12} className="text-zinc-400" />
                        <span className="font-black text-zinc-800">{inquiry.buyer_name}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Phone size={12} className="text-zinc-400" />
                        <span className="font-mono font-semibold">{inquiry.buyer_phone}</span>
                      </div>
                    </div>

                    {/* Raw text quote */}
                    <div>
                      <span className="text-[9px] font-black text-zinc-500 uppercase tracking-wider block mb-1">Incoming Message</span>
                      <p className="text-xs font-mono text-zinc-700 p-3 rounded-lg bg-zinc-50 border border-zinc-200 line-clamp-3 leading-relaxed whitespace-pre-wrap">
                        {inquiry.raw_message}
                      </p>
                    </div>

                    {/* Reason banner */}
                    <div className="flex gap-1.5 p-3 bg-red-50/50 border border-red-100 rounded-lg text-xs text-red-700 font-semibold">
                      <AlertCircle size={14} className="shrink-0 mt-0.5 text-red-550" />
                      <div>
                        <span className="font-black">Review Reason:</span> {inquiry.reason}
                      </div>
                    </div>
                  </CardContent>

                  <CardFooter className="flex justify-end gap-2 border-t border-zinc-100 pt-4 px-6 pb-6">
                    {/* Retry parsing */}
                    <Button
                      onClick={() => handleRetryParsing(inquiry.id)}
                      disabled={isRetrying}
                      variant="outline"
                      className="text-[#ea580c] hover:bg-zinc-100 hover:text-[#ea580c] font-black"
                    >
                      <Sparkles size={12} className={isRetrying ? "animate-pulse" : ""} />
                      <span>{isRetrying ? "AI Working..." : "Retry AI"}</span>
                    </Button>

                    {/* Resolve / Manage */}
                    <Link
                      href={`/inquiries/${inquiry.id}`}
                      className={buttonVariants({ variant: "destructive" })}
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
