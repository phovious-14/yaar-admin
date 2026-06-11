"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { 
  FileText, 
  Clock, 
  MessageCircle, 
  FileCheck, 
  Users, 
  Calendar, 
  TrendingUp, 
  ShieldAlert, 
  UserCheck, 
  Building,
  RefreshCw
} from "lucide-react"
import { toast } from "sonner"
import { api, DashboardMetrics } from "@/lib/api"
import StatCard from "@/components/stat-card"
import PageTransition from "@/components/page-transition"
import { Button } from "@/components/ui/button"

export default function DashboardPage() {
  const router = useRouter()
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const fetchMetrics = async (showToast = false) => {
    try {
      if (showToast) setRefreshing(true)
      const data = await api.getDashboard()
      setMetrics(data)
      if (showToast) toast.success("Metrics updated successfully")
    } catch (err: any) {
      toast.error(err.message || "Failed to load dashboard metrics")
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    fetchMetrics()
    // Poll metrics every 30 seconds
    const interval = setInterval(() => fetchMetrics(false), 30000)
    return () => clearInterval(interval)
  }, [])

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-4">
          <RefreshCw className="w-8 h-8 text-[#f97316] animate-spin" />
          <p className="text-xs text-zinc-500 font-black tracking-widest uppercase">Fetching dashboard metrics...</p>
        </div>
      </div>
    )
  }

  // Animation variants for card entrance grid
  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.05
      }
    }
  }

  const itemVariants = {
    hidden: { opacity: 0, y: 15 },
    show: { opacity: 1, y: 0 }
  }

  return (
    <PageTransition>
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-black text-zinc-900 uppercase tracking-wider">Dashboard</h1>
          <p className="text-zinc-500 text-xs mt-1.5 font-bold uppercase tracking-wider">Real-time status of Yaar sourcing operations</p>
        </div>
        <Button
          onClick={() => fetchMetrics(true)}
          disabled={refreshing}
          variant="outline"
        >
          <RefreshCw size={12} className={refreshing ? "animate-spin" : ""} />
          <span>Refresh</span>
        </Button>
      </div>

      {metrics && (
        <motion.div 
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5"
        >
          {/* Total Inquiries */}
          <motion.div variants={itemVariants}>
            <StatCard
              title="Total Inquiries"
              value={metrics.total_inquiries}
              icon={FileText}
              description="Lifetime inquiries processed"
              onClick={() => router.push("/inquiries")}
            />
          </motion.div>

          {/* Open Inquiries */}
          <motion.div variants={itemVariants}>
            <StatCard
              title="Open Inquiries"
              value={metrics.open_inquiries}
              icon={Clock}
              description="Currently active in workflow"
              highlight
              onClick={() => router.push("/inquiries?status=open")}
            />
          </motion.div>

          {/* Waiting for Supplier Replies */}
          <motion.div variants={itemVariants}>
            <StatCard
              title="Waiting for Replies"
              value={metrics.inquiries_waiting_for_supplier_replies}
              icon={MessageCircle}
              description="Awaiting quotes from suppliers"
              onClick={() => router.push("/inquiries?status=waiting_for_quotes")}
            />
          </motion.div>

          {/* Human Review count */}
          <motion.div variants={itemVariants}>
            <StatCard
              title="Needing Human Review"
              value={metrics.inquiries_needing_human_review}
              icon={ShieldAlert}
              description="Low AI confidence or routing error"
              highlight={metrics.inquiries_needing_human_review > 0}
              className={metrics.inquiries_needing_human_review > 0 ? "border-red-200 bg-red-50/30" : ""}
              onClick={() => router.push("/human-review")}
            />
          </motion.div>

          {/* Quotes received today */}
          <motion.div variants={itemVariants}>
            <StatCard
              title="Quotes Today"
              value={metrics.quotes_received_today}
              icon={FileCheck}
              trend={{
                value: `+${metrics.quotes_received_today}`,
                label: "received in last 24h",
                isPositive: true
              }}
              onClick={() => router.push("/quotes")}
            />
          </motion.div>

          {/* Active Suppliers */}
          <motion.div variants={itemVariants}>
            <StatCard
              title="Active Suppliers"
              value={metrics.suppliers_onboarded}
              icon={Users}
              description="Suppliers verified & active"
              onClick={() => router.push("/suppliers?active=true")}
            />
          </motion.div>

          {/* Pending Supplier Registrations */}
          <motion.div variants={itemVariants}>
            <StatCard
              title="Pending Suppliers"
              value={metrics.pending_supplier_registrations}
              icon={UserCheck}
              description="Awaiting onboarding approval"
              highlight={metrics.pending_supplier_registrations > 0}
              className={metrics.pending_supplier_registrations > 0 ? "border-orange-200 bg-orange-50/30" : ""}
              onClick={() => router.push("/suppliers?verification_status=pending")}
            />
          </motion.div>

          {/* Buyer Inquiries Today */}
          <motion.div variants={itemVariants}>
            <StatCard
              title="Buyer Inquiries Today"
              value={metrics.buyer_inquiries_today}
              icon={Calendar}
              description="New inquiries today (IST)"
              onClick={() => router.push("/inquiries")}
            />
          </motion.div>

          {/* Total Buyers */}
          <motion.div variants={itemVariants}>
            <StatCard
              title="Total Buyers"
              value={metrics.total_buyers}
              icon={Building}
              description="Registered buyer businesses"
              onClick={() => router.push("/buyers")}
            />
          </motion.div>

          {/* Average response time */}
          <motion.div variants={itemVariants}>
            <StatCard
              title="Avg Response Time"
              value={metrics.average_supplier_response_time}
              icon={TrendingUp}
              description="Supplier WhatsApp reply speed"
            />
          </motion.div>
        </motion.div>
      )}
    </PageTransition>
  )
}
