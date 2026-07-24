"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { motion, AnimatePresence } from "framer-motion"
import { 
  Coins, 
  Search, 
  AlertCircle, 
  RefreshCw, 
  Calendar,
  ArrowUpRight, 
  ArrowDownRight, 
  SlidersHorizontal,
  X,
  Building,
  Phone,
  Link2,
  TrendingUp,
  FileText,
  User,
  HelpCircle,
  Database
} from "lucide-react"
import { toast } from "sonner"
import { api, CreditTransaction, CreditStats } from "@/lib/api"
import PageTransition from "@/components/page-transition"
import { formatDate } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip"
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell
} from "@/components/ui/table"

export default function CreditSystemPage() {
  const router = useRouter()
  const [transactions, setTransactions] = useState<CreditTransaction[]>([])
  const [stats, setStats] = useState<CreditStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  
  // Filter states
  const [typeFilter, setTypeFilter] = useState<string>("")
  const [inquiryFilter, setInquiryFilter] = useState<string>("")
  
  const loadData = async (showToast = false) => {
    try {
      if (showToast) setRefreshing(true)
      const [txnsData, statsData] = await Promise.all([
        api.getCreditTransactions(),
        api.getCreditStats()
      ])
      setTransactions(txnsData)
      setStats(statsData)
      if (showToast) toast.success("Credit records synced")
    } catch (err: any) {
      toast.error(err.message || "Failed to load credit records")
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  function clearFilters() {
    setSearchQuery("")
    setTypeFilter("")
    setInquiryFilter("")
  }

  const filteredTransactions = transactions.filter(t => {
    const matchesSearch = 
      (t.shop_name?.toLowerCase() || "").includes(searchQuery.toLowerCase()) ||
      (t.phone || "").includes(searchQuery) ||
      (t.description?.toLowerCase() || "").includes(searchQuery.toLowerCase())
    
    const matchesType = !typeFilter || t.transaction_type === typeFilter
    
    let matchesInquiry = true
    if (inquiryFilter === "linked") matchesInquiry = !!t.inquiry
    else if (inquiryFilter === "unlinked") matchesInquiry = !t.inquiry

    return matchesSearch && matchesType && matchesInquiry
  })

  // Calculate chart stats (past 7 days activity)
  const getChartData = () => {
    const dataMap: { [dateStr: string]: { purchased: number; spent: number } } = {}
    
    // Initialize past 7 days
    for (let i = 6; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const key = d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" })
      dataMap[key] = { purchased: 0, spent: 0 }
    }

    // Populate data
    transactions.forEach(t => {
      const tDate = new Date(t.created_at)
      const key = tDate.toLocaleDateString("en-IN", { day: "2-digit", month: "short" })
      if (dataMap[key] !== undefined) {
        if (t.transaction_type === "purchase") {
          dataMap[key].purchased += t.amount
        } else if (t.transaction_type === "deduction") {
          dataMap[key].spent += Math.abs(t.amount)
        }
      }
    })

    return Object.entries(dataMap).map(([date, vals]) => ({
      date,
      purchased: vals.purchased,
      spent: vals.spent
    }))
  }

  const chartData = getChartData()
  const maxVal = Math.max(...chartData.map(d => Math.max(d.purchased, d.spent)), 10)

  return (
    <PageTransition>
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-black text-foreground uppercase tracking-wider">Credit Ledger & Analytics</h1>
          <p className="text-muted-foreground text-xs mt-1.5 font-bold uppercase tracking-wider">Monitor supplier packages purchased, revenue generated, and credits spent on confirmations</p>
        </div>
        <div>
          <Button
            onClick={() => loadData(true)}
            disabled={refreshing}
            variant="outline"
          >
            <RefreshCw size={12} className={refreshing ? "animate-spin" : ""} />
            <span>Sync Ledger</span>
          </Button>
        </div>
      </div>

      {/* KPI Cards Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {/* KPI 1: Revenue */}
        <Card className="glass-card-premium p-5 flex flex-col justify-between hover-lift">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[8px] font-black text-muted-foreground uppercase tracking-widest">Total PayU Revenue</p>
              <h3 className="text-2xl font-black text-foreground mt-1">
                ₹{stats?.total_revenue.toLocaleString("en-IN") ?? "0"}
              </h3>
            </div>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <TrendingUp size={16} />
            </div>
          </div>
          <div className="flex items-center gap-1.5 mt-4 text-[9px] text-emerald-400 font-bold uppercase">
            <span>PayU Payments processed successfully</span>
          </div>
        </Card>

        {/* KPI 2: Total Purchased */}
        <Card className="glass-card-premium p-5 flex flex-col justify-between hover-lift">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[8px] font-black text-muted-foreground uppercase tracking-widest">Credits Purchased</p>
              <h3 className="text-2xl font-black text-foreground mt-1">
                {stats?.total_purchased.toLocaleString("en-IN") ?? "0"}
              </h3>
            </div>
            <div className="w-8 h-8 rounded-lg bg-[#f97316]/10 border border-[#f97316]/20 flex items-center justify-center text-[#f97316]">
              <ArrowUpRight size={16} />
            </div>
          </div>
          <div className="flex items-center gap-1.5 mt-4 text-[9px] text-[#f97316] font-bold uppercase">
            <span>Bought via WhatsApp Checkout flow</span>
          </div>
        </Card>

        {/* KPI 3: Total Deducted */}
        <Card className="glass-card-premium p-5 flex flex-col justify-between hover-lift">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[8px] font-black text-muted-foreground uppercase tracking-widest">Credits Spent</p>
              <h3 className="text-2xl font-black text-foreground mt-1">
                {stats?.total_spent.toLocaleString("en-IN") ?? "0"}
              </h3>
            </div>
            <div className="w-8 h-8 rounded-lg bg-zinc-800 border border-white/5 flex items-center justify-center text-zinc-300">
              <ArrowDownRight size={16} />
            </div>
          </div>
          <div className="flex items-center gap-1.5 mt-4 text-[9px] text-zinc-400 font-bold uppercase">
            <span>Deducted on Inquiry confirmations</span>
          </div>
        </Card>

        {/* KPI 4: Outstanding Balance Pool */}
        <Card className="glass-card-premium p-5 flex flex-col justify-between hover-lift">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[8px] font-black text-muted-foreground uppercase tracking-widest">Outstanding Pool</p>
              <h3 className="text-2xl font-black text-foreground mt-1">
                {stats?.total_outstanding_balance.toLocaleString("en-IN") ?? "0"}
              </h3>
            </div>
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
              <Coins size={16} />
            </div>
          </div>
          <div className="flex items-center gap-1.5 mt-4 text-[9px] text-blue-400 font-bold uppercase">
            <span>Current balance held by suppliers</span>
          </div>
        </Card>
      </div>

      {/* Analysis Section */}
      <Card className="glass-panel border-white/5 overflow-hidden shadow-md mb-8 p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="text-foreground font-black text-xs uppercase tracking-wider flex items-center gap-1.5">
              <Database className="text-[#f97316]" size={14} />
              7-Day Credit Circulation Velocity
            </h3>
            <p className="text-[9px] text-muted-foreground font-bold uppercase tracking-wider mt-0.5">Purchases (Green) vs. Deductions (Orange) activity over time</p>
          </div>
        </div>

        {/* SVG Chart */}
        <div className="h-64 w-full flex items-end justify-between relative mt-4 pb-6 px-4">
          {/* Y Axis Guide Lines */}
          <div className="absolute inset-0 flex flex-col justify-between pointer-events-none pb-6">
            <div className="border-b border-white/[0.04] w-full text-[8px] text-zinc-600 font-mono pt-1">
              {Math.round(maxVal)} credits
            </div>
            <div className="border-b border-white/[0.04] w-full text-[8px] text-zinc-600 font-mono pt-1">
              {Math.round(maxVal / 2)} credits
            </div>
            <div className="w-full text-[8px] text-zinc-600 font-mono pt-1">0 credits</div>
          </div>

          {/* Columns */}
          <div className="flex w-full h-full items-end justify-around relative z-10">
            {chartData.map((d, index) => {
              const purchaseHeight = (d.purchased / maxVal) * 100
              const spentHeight = (d.spent / maxVal) * 100

              return (
                <div key={index} className="flex flex-col items-center gap-2 w-1/8 h-full justify-end group">
                  <div className="flex items-end gap-1.5 h-full w-full justify-center">
                    {/* Purchase Bar */}
                    <div className="relative w-4 group/bar">
                      <div 
                        style={{ height: `${Math.max(purchaseHeight, 2)}%` }}
                        className={`w-full rounded-t ${d.purchased > 0 ? "bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.2)]" : "bg-zinc-800"}`}
                      />
                      {/* Tooltip */}
                      <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-zinc-950 border border-white/10 px-2 py-0.5 rounded text-[9px] text-white opacity-0 group-hover/bar:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-30 font-black">
                        +{d.purchased} credits
                      </div>
                    </div>

                    {/* Spent Bar */}
                    <div className="relative w-4 group/bar2">
                      <div 
                        style={{ height: `${Math.max(spentHeight, 2)}%` }}
                        className={`w-full rounded-t ${d.spent > 0 ? "bg-[#f97316] shadow-[0_0_10px_rgba(249,115,22,0.2)]" : "bg-zinc-800"}`}
                      />
                      {/* Tooltip */}
                      <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-zinc-950 border border-white/10 px-2 py-0.5 rounded text-[9px] text-white opacity-0 group-hover/bar2:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-30 font-black">
                        -{d.spent} credits
                      </div>
                    </div>
                  </div>
                  
                  <span className="text-[9px] font-bold text-zinc-500 group-hover:text-white uppercase transition-colors">
                    {d.date}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      </Card>

      {/* Filters and Local Search */}
      <Card className="glass-card-premium p-5 mb-6 space-y-4 shadow-md border-white/5">
        <div className="flex items-center gap-2 text-[10px] font-black text-muted-foreground uppercase tracking-widest">
          <SlidersHorizontal size={12} className="text-primary" />
          <span>Search Filters</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {/* Search bar */}
          <div className="relative">
            <Search size={14} className="absolute left-3 inset-y-0 my-auto text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search by supplier or remarks..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 glass-input"
            />
          </div>

          {/* Type filter */}
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="glass-input px-3 py-2 h-9 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary font-medium cursor-pointer bg-zinc-900 text-foreground"
          >
            <option value="" className="bg-zinc-900">All Transaction Types</option>
            <option value="purchase" className="bg-zinc-900">Purchases Only</option>
            <option value="deduction" className="bg-zinc-900">Deductions Only</option>
            <option value="refund" className="bg-zinc-900">Refunds Only</option>
            <option value="admin_adjustment" className="bg-zinc-900">Admin Adjustments Only</option>
          </select>

          {/* Inquiry filter */}
          <select
            value={inquiryFilter}
            onChange={(e) => setInquiryFilter(e.target.value)}
            className="glass-input px-3 py-2 h-9 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary font-medium cursor-pointer bg-zinc-900 text-foreground"
          >
            <option value="" className="bg-zinc-900">All Inquiry Contexts</option>
            <option value="linked" className="bg-zinc-900">Linked to Inquiry</option>
            <option value="unlinked" className="bg-zinc-900">Standalone Events</option>
          </select>
        </div>

        {/* Clear Filters button */}
        {(searchQuery || typeFilter || inquiryFilter) && (
          <div className="flex justify-end pt-1">
            <Button
              onClick={clearFilters}
              variant="outline"
              size="sm"
            >
              <X size={10} />
              <span>Reset Filters</span>
            </Button>
          </div>
        )}
      </Card>

      {/* Main Ledger Table */}
      <Card className="glass-panel border-white/5 overflow-hidden shadow-md">
        {loading ? (
          <div className="p-16 flex justify-center">
            <RefreshCw className="w-8 h-8 text-primary animate-spin" />
          </div>
        ) : filteredTransactions.length === 0 ? (
          <div className="p-16 text-center">
            <AlertCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-black text-muted-foreground uppercase tracking-wider">No Credit Records Found</h3>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Supplier Details</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Supplier Balance</TableHead>
                <TableHead>Timestamp</TableHead>
                <TableHead>Context / Inquiry</TableHead>
                <TableHead>Remarks</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredTransactions.map((txn) => {
                const isPositive = txn.amount > 0
                const isNegative = txn.amount < 0
                
                let typeBadgeColor: "default" | "secondary" | "destructive" | "outline" | "orange" | "black" | "zinc" = "zinc"
                if (txn.transaction_type === "purchase") typeBadgeColor = "default" // Orange accent
                else if (txn.transaction_type === "deduction") typeBadgeColor = "outline" // outline grey/orange
                else if (txn.transaction_type === "refund") typeBadgeColor = "black" // dark solid

                return (
                  <TableRow 
                    key={txn.id}
                    className="group hover:bg-white/[0.02] transition-colors border-b border-border"
                  >
                    {/* Supplier info */}
                    <TableCell>
                      <div className="font-black text-foreground">{txn.shop_name}</div>
                      <div className="flex items-center gap-1.5 mt-1 text-[10px] text-muted-foreground font-mono">
                        <Phone size={10} />
                        <span>{txn.phone}</span>
                      </div>
                    </TableCell>

                    {/* Transaction Type */}
                    <TableCell>
                      <Badge variant={typeBadgeColor} className="capitalize">
                        {txn.transaction_type.replace("_", " ")}
                      </Badge>
                    </TableCell>

                    {/* Amount */}
                    <TableCell className="font-black">
                      <span className={isPositive ? "text-emerald-400" : isNegative ? "text-[#f97316]" : "text-zinc-400"}>
                        {isPositive ? "+" : ""}{txn.amount} Credits
                      </span>
                    </TableCell>

                    {/* Remaining Balance */}
                    <TableCell className="font-mono text-zinc-300 font-semibold">
                      {txn.balance_after} cr
                    </TableCell>

                    {/* Timestamp */}
                    <TableCell className="text-[10px] text-muted-foreground font-bold">
                      <div className="flex items-center gap-1">
                        <Calendar size={11} className="text-zinc-500" />
                        <span>{formatDate(txn.created_at)}</span>
                      </div>
                    </TableCell>

                    {/* Inquiry Context */}
                    <TableCell>
                      {txn.inquiry ? (
                        <div className="flex flex-col gap-1">
                          <button
                            onClick={() => router.push(`/inquiries/${txn.inquiry?.id}`)}
                            className="flex items-center gap-1 text-xs font-black text-white hover:text-[#f97316] transition-colors cursor-pointer text-left focus:outline-none"
                          >
                            <Link2 size={11} className="text-zinc-400" />
                            <span>{txn.inquiry.short_code}</span>
                          </button>
                          <span className="text-[10px] text-muted-foreground truncate max-w-[180px]">
                            {txn.inquiry.product_name}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-zinc-500 font-bold uppercase tracking-wider">
                          Standalone
                        </span>
                      )}
                    </TableCell>

                    {/* Remarks / description */}
                    <TableCell className="text-xs text-zinc-300 max-w-[200px] truncate" title={txn.description}>
                      {txn.description}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </Card>
    </PageTransition>
  )
}
