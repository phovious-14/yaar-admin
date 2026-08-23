"use client"

import { useEffect, useState } from "react"
import dynamic from "next/dynamic"
import { useRouter } from "next/navigation"
import { motion, AnimatePresence } from "framer-motion"
import { 
  FileText, 
  Clock, 
  MessageCircle, 
  FileCheck, 
  Users, 
  ShieldAlert, 
  UserCheck, 
  Building,
  RefreshCw,
  Activity,
  Layers,
  MapPinned,
  Database,
} from "lucide-react"
import { toast } from "sonner"
import { api, DashboardMetrics, SupplierNetwork } from "@/lib/api"
import StatCard from "@/components/stat-card"
import PageTransition from "@/components/page-transition"
import { Button } from "@/components/ui/button"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"

const SupplierNetworkMap = dynamic(() => import("@/components/supplier-network-map"), { ssr: false })

export default function DashboardPage() {
  const router = useRouter()
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null)
  const [supplierNetwork, setSupplierNetwork] = useState<SupplierNetwork | null>(null)
  const [networkLoading, setNetworkLoading] = useState(true)
  const [networkError, setNetworkError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  
  // Tab controller: funnel | network | timeline
  const [activeTabState, setActiveTabState] = useState<"funnel" | "network" | "timeline">("funnel")
  
  // Real-time chart data points (Live Ingest Timeline)
  const [liveData, setLiveData] = useState<number[]>([15, 24, 18, 30, 25, 42, 35, 48, 40, 55])
  const [liveIndicator, setLiveIndicator] = useState(false)

  // System Settings State
  const [creditSystemEnabled, setCreditSystemEnabled] = useState<boolean | null>(null)
  const [togglingCredit, setTogglingCredit] = useState(false)

  const fetchCreditSystemSetting = async () => {
    try {
      const res = await api.getCreditSystemSetting()
      setCreditSystemEnabled(res.enabled)
    } catch (err: any) {
      console.error("Failed to fetch credit system setting", err)
    }
  }

  const handleToggleCreditSystem = async () => {
    if (creditSystemEnabled === null) return
    try {
      setTogglingCredit(true)
      const targetState = !creditSystemEnabled
      const res = await api.updateCreditSystemSetting(targetState)
      setCreditSystemEnabled(res.enabled)
      toast.success(`Supplier credit system has been ${res.enabled ? "enabled" : "disabled"}`)
    } catch (err: any) {
      toast.error(err.message || "Failed to update credit system toggle")
    } finally {
      setTogglingCredit(false)
    }
  }

  const fetchMetrics = async (showToast = false) => {
    if (showToast) setRefreshing(true)
    setNetworkLoading(true)
    const [metricsResult, networkResult] = await Promise.allSettled([
      api.getDashboard(),
      api.getSupplierNetwork(),
    ])

    if (metricsResult.status === "fulfilled") {
      setMetrics(metricsResult.value)
      if (showToast) toast.success("Metrics updated successfully")
    } else {
      const message = metricsResult.reason instanceof Error ? metricsResult.reason.message : "Failed to load dashboard metrics"
      toast.error(message)
    }

    if (networkResult.status === "fulfilled") {
      setSupplierNetwork(networkResult.value)
      setNetworkError(null)
    } else {
      const message = networkResult.reason instanceof Error ? networkResult.reason.message : "Supplier coverage is unavailable"
      setNetworkError(message.toLowerCase().includes("not found") ? "Coverage map is waiting for the latest backend release." : message)
    }
    setNetworkLoading(false)
    setLoading(false)
    setRefreshing(false)
  }

  useEffect(() => {
    fetchMetrics()
    fetchCreditSystemSetting()
    const interval = setInterval(() => {
      fetchMetrics(false)
      fetchCreditSystemSetting()
    }, 30000)
    return () => clearInterval(interval)
  }, [])

  // Simulate real-time webhook timeline ingestion
  useEffect(() => {
    if (activeTabState !== "timeline") return;

    const timer = setInterval(() => {
      setLiveData((prev) => {
        const nextVal = Math.max(10, Math.min(80, prev[prev.length - 1] + (Math.random() > 0.5 ? 1 : -1) * Math.floor(Math.random() * 15)));
        setLiveIndicator(true);
        setTimeout(() => setLiveIndicator(false), 800);
        return [...prev.slice(1), nextVal];
      });
    }, 3000);

    return () => clearInterval(timer);
  }, [activeTabState])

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

  // Render SVG Paths for Line Chart (Perspective C)
  const chartWidth = 500;
  const chartHeight = 160;
  const pointsCount = liveData.length;
  const xStep = chartWidth / (pointsCount - 1);
  const maxVal = 90;
  const minVal = 0;
  const range = maxVal - minVal;

  const getSvgCoordinates = (val: number, index: number) => {
    const x = index * xStep;
    const y = chartHeight - ((val - minVal) / range) * chartHeight;
    return `${x},${y}`;
  };

  const linePathD = liveData.map((val, idx) => {
    const prefix = idx === 0 ? "M" : "L";
    return `${prefix} ${getSvgCoordinates(val, idx)}`;
  }).join(" ");

  const areaPathD = `${linePathD} L ${chartWidth},${chartHeight} L 0,${chartHeight} Z`;

  // Animation variants
  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.04 }
    }
  }

  const itemVariants = {
    hidden: { opacity: 0, y: 12 },
    show: { opacity: 1, y: 0 }
  }

  return (
    <PageTransition>
      {/* Header */}
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-black text-foreground uppercase tracking-wider">Dashboard</h1>
          <p className="text-muted-foreground text-xs mt-1.5 font-bold uppercase tracking-wider">Real-time status of Yaar sourcing operations</p>
        </div>
        <Button
          onClick={() => fetchMetrics(true)}
          disabled={refreshing}
          variant="outline"
          className="cursor-pointer"
        >
          <RefreshCw size={12} className={refreshing ? "animate-spin" : ""} />
          <span>Refresh</span>
        </Button>
      </div>

      {metrics && (
        <div className="space-y-8">
          {/* KPI Grid */}
          <motion.div 
            variants={containerVariants}
            initial="hidden"
            animate="show"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5"
          >
            <motion.div variants={itemVariants}>
              <StatCard
                title="Total Inquiries"
                value={metrics.total_inquiries}
                icon={FileText}
                description="Lifetime inquiries processed"
                onClick={() => router.push("/inquiries")}
              />
            </motion.div>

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

            <motion.div variants={itemVariants}>
              <StatCard
                title="Waiting for Replies"
                value={metrics.inquiries_waiting_for_supplier_replies}
                icon={MessageCircle}
                description="Awaiting quotes from suppliers"
                onClick={() => router.push("/inquiries?status=waiting_for_quotes")}
              />
            </motion.div>

            <motion.div variants={itemVariants}>
              <StatCard
                title="Needing Human Review"
                value={metrics.inquiries_needing_human_review}
                icon={ShieldAlert}
                description="Low AI confidence or routing error"
                highlight={metrics.inquiries_needing_human_review > 0}
                className={metrics.inquiries_needing_human_review > 0 ? "border-red-500/30 bg-red-950/20 text-red-400" : ""}
                onClick={() => router.push("/human-review")}
              />
            </motion.div>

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

            <motion.div variants={itemVariants}>
              <StatCard
                title="Active Suppliers"
                value={metrics.suppliers_onboarded}
                icon={Users}
                description="Suppliers verified & active"
                onClick={() => router.push("/suppliers?active=true")}
              />
            </motion.div>

            <motion.div variants={itemVariants}>
              <StatCard
                title="Pending Suppliers"
                value={metrics.pending_supplier_registrations}
                icon={UserCheck}
                description="Awaiting onboarding approval"
                highlight={metrics.pending_supplier_registrations > 0}
                className={metrics.pending_supplier_registrations > 0 ? "border-primary/30 bg-primary/10 text-primary" : ""}
                onClick={() => router.push("/suppliers?verification_status=pending")}
              />
            </motion.div>

            <motion.div variants={itemVariants}>
              <StatCard
                title="Total Buyers"
                value={metrics.total_buyers}
                icon={Building}
                description="Registered buyer businesses"
                onClick={() => router.push("/buyers")}
              />
            </motion.div>
          </motion.div>

          {/* --- INTELLIGENCE HUB SECTION --- */}
          <Card className="glass-panel border-white/5 overflow-hidden shadow-md">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-border pb-4">
              <div>
                <CardTitle className="text-foreground font-black text-sm uppercase tracking-wider flex items-center gap-2">
                  <Activity className="text-primary" size={16} />
                  Sourcing Intelligence Hub
                </CardTitle>
                <CardDescription>Measured sourcing funnel from the production workflow.</CardDescription>
              </div>

              {/* Controls */}
              <div className="flex gap-1.5 mt-4 sm:mt-0 bg-zinc-900/60 p-1 rounded-lg self-start sm:self-center border border-border">
                <button
                  onClick={() => setActiveTabState("funnel")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-black uppercase tracking-wider rounded-md transition-all cursor-pointer ${
                    activeTabState === "funnel"
                      ? "bg-white/[0.08] text-foreground border border-white/5 shadow-inner"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Layers size={11} />
                  Pipeline Funnel
                </button>
                <button
                  onClick={() => setActiveTabState("network")}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[10px] font-black uppercase tracking-wider transition-all ${
                    activeTabState === "network"
                      ? "border border-white/5 bg-white/[0.08] text-foreground shadow-inner"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <MapPinned size={11} />
                  Supplier Map
                </button>
              </div>
            </CardHeader>

            <CardContent className="pt-6">
              <AnimatePresence mode="wait">
                
                {/* PERSPECTIVE A: PIPELINE CONVERSION FUNNEL */}
                {activeTabState === "funnel" && (
                  <motion.div
                    key="funnel"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    transition={{ duration: 0.2 }}
                    className="grid grid-cols-1 md:grid-cols-5 gap-6 items-center"
                  >
                    {/* Funnel Visual Column */}
                    <div className="md:col-span-3 flex flex-col justify-center items-center py-4 relative">
                      <div className="w-full max-w-[320px] space-y-3">
                        {/* Stage 1 */}
                        <div className="relative group">
                          <div className="bg-zinc-900/50 text-foreground p-3 rounded-lg text-center font-black text-xs tracking-wider uppercase flex items-center justify-between px-6 border border-border hover:border-primary transition-all cursor-default">
                            <span>1. Inquiries Ingested</span>
                            <span className="font-mono text-primary">{metrics.total_inquiries}</span>
                          </div>
                          <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 z-10 w-6 h-6 rounded-full bg-zinc-950 border border-border flex items-center justify-center text-[9px] font-bold text-muted-foreground">
                            100%
                          </div>
                        </div>

                        {/* Gap Connector */}
                        <div className="h-4 flex justify-center">
                          <div className="w-0.5 border-l-2 border-dashed border-zinc-800" />
                        </div>

                        {/* Stage 2 */}
                        <div className="relative group">
                          <div className="bg-zinc-800/40 text-foreground p-3 rounded-lg text-center font-bold text-xs tracking-wider uppercase flex items-center justify-between px-8 border border-border hover:border-primary transition-all cursor-default">
                            <span>2. Routed to Suppliers</span>
                            <span className="font-mono text-primary">{metrics.routed_inquiries}</span>
                          </div>
                          <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 z-10 w-6 h-6 rounded-full bg-zinc-950 border border-border flex items-center justify-center text-[9px] font-bold text-muted-foreground">
                            {metrics.routing_yield_percent}%
                          </div>
                        </div>

                        {/* Gap Connector */}
                        <div className="h-4 flex justify-center">
                          <div className="w-0.5 border-l-2 border-dashed border-zinc-800" />
                        </div>

                        {/* Stage 3 */}
                        <div className="relative group">
                          <div className="bg-zinc-800/20 text-foreground p-3 rounded-lg text-center font-bold text-xs tracking-wider uppercase flex items-center justify-between px-10 border border-border hover:border-primary transition-all cursor-default">
                            <span>3. Quotes Received</span>
                            <span className="font-mono text-primary">{metrics.inquiries_with_quotes}</span>
                          </div>
                          <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 z-10 w-6 h-6 rounded-full bg-zinc-950 border border-border flex items-center justify-center text-[9px] font-bold text-muted-foreground">
                            {metrics.quote_response_percent}%
                          </div>
                        </div>

                        {/* Gap Connector */}
                        <div className="h-4 flex justify-center">
                          <div className="w-0.5 border-l-2 border-dashed border-zinc-800" />
                        </div>

                        {/* Stage 4 */}
                        <div className="relative group">
                          <div className="bg-primary/10 text-primary p-3 rounded-lg text-center font-black text-xs tracking-wider uppercase flex items-center justify-between px-12 border border-primary/20 hover:border-primary transition-all cursor-default">
                            <span>4. Closed Sourced</span>
                            <span className="font-mono text-primary">{metrics.completed_inquiries}</span>
                          </div>
                          <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 z-10 w-6 h-6 rounded-full bg-zinc-950 border border-border flex items-center justify-center text-[9px] font-black text-primary">
                            {metrics.total_inquiries ? ((metrics.completed_inquiries / metrics.total_inquiries) * 100).toFixed(0) : 0}%
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Funnel Text Context Column */}
                    <div className="md:col-span-2 space-y-4 pr-2">
                      <div className="space-y-1">
                        <Badge variant="orange" className="text-[9px] font-black tracking-widest uppercase px-2 py-0.5">Sourcing Edge</Badge>
                        <h3 className="text-foreground font-black text-base uppercase tracking-tight mt-1">Funnel Conversion Efficiency</h3>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        This view isolates the yield ratios across the operations timeline. It details how effectively incoming WhatsApp buyer intents translate down to matched quotes and final supplier order conversions.
                      </p>
                      <Separator className="bg-border" />
                      <div className="grid grid-cols-2 gap-4">
                        <div className="border border-border p-3 rounded-xl bg-zinc-900/50">
                          <div className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">Routing Yield</div>
                          <div className="text-lg font-black text-foreground mt-0.5">{metrics.routing_yield_percent}%</div>
                        </div>
                        <div className="border border-border p-3 rounded-xl bg-zinc-900/50">
                          <div className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">Quote Response</div>
                          <div className="text-lg font-black text-primary mt-0.5">{metrics.quote_response_percent}%</div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* PERSPECTIVE B: LIVE SUPPLIER COVERAGE MAP */}
                {activeTabState === "network" && (
                  <motion.div
                    key="network"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden rounded-md border border-border"
                  >
                    {supplierNetwork ? (
                      <SupplierNetworkMap network={supplierNetwork} />
                    ) : networkError ? (
                      <div className="flex h-[420px] flex-col items-center justify-center gap-3 px-6 text-center">
                        <MapPinned className="h-7 w-7 text-muted-foreground" />
                        <div><p className="text-sm font-semibold text-foreground">Supplier coverage unavailable</p><p className="mt-1 text-xs text-muted-foreground">{networkError}</p></div>
                        <Button type="button" variant="outline" size="sm" onClick={() => fetchMetrics(false)} disabled={networkLoading}><RefreshCw className={networkLoading ? "animate-spin" : ""} />Retry map</Button>
                      </div>
                    ) : (
                      <div className="flex h-[420px] items-center justify-center text-sm text-muted-foreground">Loading supplier coverage...</div>
                    )}
                  </motion.div>
                )}

                {/* PERSPECTIVE C: LIVE OPERATION INGEST & RESPONSE SPEED */}
                {activeTabState === "timeline" && (
                  <motion.div
                    key="timeline"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    transition={{ duration: 0.2 }}
                    className="grid grid-cols-1 md:grid-cols-5 gap-6 items-center"
                  >
                    {/* Live Line Chart Column */}
                    <div className="md:col-span-3 flex flex-col justify-center items-center py-4 bg-zinc-950/40 border border-border/80 rounded-xl relative overflow-hidden">
                      {/* Active Status Badge */}
                      <div className="absolute top-3 right-3 flex items-center gap-1.5 bg-zinc-900/80 border border-border/60 rounded-full px-2.5 py-1 text-[9px] font-mono shadow-sm">
                        <span className={`w-1.5 h-1.5 rounded-full bg-green-500 ${liveIndicator ? "scale-125 bg-orange-500 animate-pulse" : "animate-ping"}`} />
                        <span className="font-black uppercase tracking-wider text-zinc-300">WEBHOOK ACTIVE (3s)</span>
                      </div>

                      {/* Smooth SVG Line Chart */}
                      <div className="w-full max-w-[420px] h-[180px] mt-4 flex items-end">
                        <svg width="100%" height={chartHeight} viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="overflow-visible">
                          <line x1="0" y1="0" x2={chartWidth} y2="0" stroke="rgba(255, 255, 255, 0.04)" strokeWidth="1" />
                          <line x1="0" y1={chartHeight / 2} x2={chartWidth} y2={chartHeight / 2} stroke="rgba(255, 255, 255, 0.04)" strokeWidth="1" />
                          <line x1="0" y1={chartHeight} x2={chartWidth} y2={chartHeight} stroke="hsl(var(--border))" strokeWidth="1.5" />

                          <path
                            d={areaPathD}
                            fill="url(#area-gradient)"
                            className="transition-all duration-500 ease-in-out"
                          />

                          <path
                            d={linePathD}
                            fill="none"
                            stroke="#f97316"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            className="transition-all duration-500 ease-in-out"
                          />

                          <defs>
                            <linearGradient id="area-gradient" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#f97316" stopOpacity="0.2" />
                              <stop offset="100%" stopColor="#09090b" stopOpacity="0.0" />
                            </linearGradient>
                          </defs>

                          <circle
                            cx={chartWidth}
                            cy={chartHeight - ((liveData[liveData.length - 1] - minVal) / range) * chartHeight}
                            r="4.5"
                            fill="#f97316"
                            stroke="hsl(var(--background))"
                            strokeWidth="2"
                          />
                        </svg>
                      </div>
                    </div>

                    {/* Timeline Text Context Column */}
                    <div className="md:col-span-2 space-y-4 pr-2">
                      <div className="space-y-1">
                        <Badge variant="orange" className="text-[9px] font-black tracking-widest uppercase px-2 py-0.5">Live Operations</Badge>
                        <h3 className="text-foreground font-black text-base uppercase tracking-tight mt-1">Real-time Webhook Feeds</h3>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Visualizes live webhook payload ingestion (inbound buyer requests & automated supplier responses). Demonstrates load spikes and latency speeds dynamically.
                      </p>
                      <Separator className="bg-border" />
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0 shadow-sm border border-primary/20">
                          <Database size={16} />
                        </div>
                        <div>
                          <div className="text-[9px] font-black text-zinc-400 uppercase tracking-widest">Active Stream</div>
                          <div className="text-xs font-bold text-foreground mt-0.5">Ingesting ~12 payloads/min</div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

              </AnimatePresence>
            </CardContent>
          </Card>

          {/* System Settings & Configuration */}
          <Card className="glass-panel border-white/5 overflow-hidden shadow-md mt-6">
            <CardHeader className="pb-4">
              <CardTitle className="text-foreground font-black text-sm uppercase tracking-wider flex items-center gap-2">
                <Database className="text-primary" size={16} />
                System Configurations
              </CardTitle>
              <CardDescription>Manage core pipeline billing gates and dynamic business rules.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 bg-zinc-50 border border-zinc-200 rounded-xl gap-4">
                <div className="space-y-1">
                  <div className="text-xs font-black text-zinc-900 uppercase tracking-wider flex items-center gap-2">
                    Supplier Credit Billing
                    {creditSystemEnabled !== null && (
                      <Badge variant={creditSystemEnabled ? "orange" : "outline"} className="text-[9px] font-black uppercase px-2 py-0.5">
                        {creditSystemEnabled ? "Active Gate" : "Bypassed"}
                      </Badge>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-500 leading-relaxed max-w-xl">
                    When active, suppliers must have a sufficient credit balance to submit quotes, and quotes confirmed by buyers deduct credits based on the order value tier (1, 2, or 4 credits). When disabled, checks and deductions are completely bypassed.
                  </p>
                </div>
                <div className="shrink-0">
                  <Button
                    onClick={handleToggleCreditSystem}
                    disabled={creditSystemEnabled === null || togglingCredit}
                    variant={creditSystemEnabled ? "orange" : "outline"}
                    className="cursor-pointer font-bold uppercase tracking-wider text-xs px-5 h-9"
                  >
                    {togglingCredit ? "Updating..." : (creditSystemEnabled ? "Disable" : "Enable")}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </PageTransition>
  )
}
