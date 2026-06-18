"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { motion, AnimatePresence } from "framer-motion"
import { 
  Building, 
  Search, 
  AlertCircle, 
  RefreshCw, 
  FileText, 
  MapPin, 
  Calendar,
  CheckCircle,
  User,
  Phone,
  Eye,
  SlidersHorizontal,
  ChevronRight,
  TrendingUp,
  ArrowRight,
  X,
  MessageSquare
} from "lucide-react"
import { toast } from "sonner"
import { api, Buyer, MessageLog, Inquiry } from "@/lib/api"
import PageTransition from "@/components/page-transition"
import StatusBadge from "@/components/status-badge"
import ConfirmDialog from "@/components/confirm-dialog"
import { formatDate } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Card } from "@/components/ui/card"
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell
} from "@/components/ui/table"

export default function BuyersPage() {
  const router = useRouter()
  const [buyers, setBuyers] = useState<Buyer[]>([])
  const [allInquiries, setAllInquiries] = useState<Inquiry[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  
  // Filter states
  const [locationFilter, setLocationFilter] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [volumeFilter, setVolumeFilter] = useState("") 

  // Drawer & Inspect state
  const [selectedBuyer, setSelectedBuyer] = useState<Buyer | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [chatHistory, setChatHistory] = useState<MessageLog[]>([])
  const [loadingChat, setLoadingChat] = useState(false)
  const [buyerInquiries, setBuyerInquiries] = useState<Inquiry[]>([])
  const [hoveredLoc, setHoveredLoc] = useState<string | null>(null)

  // Activation Confirm state
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean
    title: string
    description: string
    confirmText?: string
    type: "info" | "warning" | "danger"
    action: () => Promise<void>
  }>({
    isOpen: false,
    title: "",
    description: "",
    type: "info",
    action: async () => {}
  })

  const loadData = async (showToast = false) => {
    try {
      if (showToast) setRefreshing(true)
      const buyersData = await api.getBuyers()
      setBuyers(buyersData)
      const inquiriesData = await api.getInquiries()
      setAllInquiries(inquiriesData)
      if (showToast) toast.success("CRM database reloaded")
    } catch (err: any) {
      toast.error(err.message || "Failed to load CRM data")
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const handleToggleStatus = (buyer: Buyer) => {
    const isActivating = !buyer.is_active
    setConfirmDialog({
      isOpen: true,
      title: isActivating ? "Activate Buyer Profile" : "Suspend Buyer Profile",
      description: isActivating 
        ? `Are you sure you want to activate "${buyer.business_name || buyer.contact_name}"?`
        : `Are you sure you want to suspend "${buyer.business_name || buyer.contact_name}"? Their active workflows will be paused.`,
      confirmText: isActivating ? "Activate" : "Suspend",
      type: isActivating ? "info" : "warning",
      action: async () => {
        try {
          if (isActivating) {
            await api.activateBuyer(buyer.id)
            toast.success(`Activated buyer "${buyer.business_name}"`)
          } else {
            await api.deactivateBuyer(buyer.id)
            toast.success(`Suspended buyer "${buyer.business_name}"`)
          }
          loadData()
          if (selectedBuyer?.id === buyer.id) {
            setSelectedBuyer(prev => prev ? { ...prev, is_active: isActivating } : null)
          }
        } catch (err: any) {
          toast.error(err.message || "Failed to update buyer status")
        }
      }
    })
  }

  const handleInspectBuyer = async (buyer: Buyer) => {
    setSelectedBuyer(buyer)
    setDrawerOpen(true)
    setLoadingChat(true)
    
    const matchingInquiries = allInquiries.filter(i => 
      (i.buyer_name?.toLowerCase() || "") === (buyer.contact_name?.toLowerCase() || "") || 
      i.buyer_phone === buyer.phone
    )
    setBuyerInquiries(matchingInquiries)

    try {
      const history = await api.getMessages({ phone: buyer.phone })
      setChatHistory(history)
    } catch (err) {
      console.error("Failed to load conversation logs", err)
      setChatHistory([])
    } finally {
      setLoadingChat(false)
    }
  }

  const uniqueLocations = Array.from(
    new Set(buyers.map(b => b.location).filter(loc => loc && loc.trim().length > 0))
  )

  const filteredBuyers = buyers.filter(b => {
    const matchesSearch = (b.business_name?.toLowerCase() || "").includes(searchQuery.toLowerCase()) ||
                          (b.contact_name?.toLowerCase() || "").includes(searchQuery.toLowerCase()) ||
                          (b.phone || "").includes(searchQuery) ||
                          (b.location?.toLowerCase() || "").includes(searchQuery.toLowerCase())
    const matchesLocation = !locationFilter || b.location === locationFilter
    const matchesStatus = !statusFilter || 
                          (statusFilter === "active" && b.is_active) || 
                          (statusFilter === "inactive" && !b.is_active)

    let matchesVolume = true
    if (volumeFilter === "high") matchesVolume = b.inquiries_count >= 5
    else if (volumeFilter === "medium") matchesVolume = b.inquiries_count > 0 && b.inquiries_count < 5
    else if (volumeFilter === "none") matchesVolume = b.inquiries_count === 0

    return matchesSearch && matchesLocation && matchesStatus && matchesVolume
  })

  const totalBuyersCount = buyers.length
  const activeBuyersCount = buyers.filter(b => b.is_active).length
  const totalSourcedInquiries = buyers.reduce((sum, b) => sum + b.inquiries_count, 0)
  const averageInquiries = totalBuyersCount > 0 ? (totalSourcedInquiries / totalBuyersCount).toFixed(1) : "0.0"

  // Dynamically aggregate geographic data
  const locationStats = buyers.reduce((acc: { [key: string]: { buyers: number; inquiries: number } }, b) => {
    const loc = b.location?.trim() || "Unspecified"
    if (!acc[loc]) {
      acc[loc] = { buyers: 0, inquiries: 0 }
    }
    acc[loc].buyers += 1
    acc[loc].inquiries += b.inquiries_count || 0
    return acc
  }, {})

  const topLocations = Object.entries(locationStats)
    .map(([loc, stats]) => ({
      location: loc,
      buyersCount: stats.buyers,
      inquiriesCount: stats.inquiries
    }))
    .sort((a, b) => b.inquiriesCount - a.inquiriesCount)
    .slice(0, 5)

  const locationsData = topLocations.length > 0 ? topLocations : [
    { location: "Ahmedabad", buyersCount: 12, inquiriesCount: 48 },
    { location: "Surat", buyersCount: 8, inquiriesCount: 32 },
    { location: "Rajkot", buyersCount: 5, inquiriesCount: 15 },
    { location: "Vadodara", buyersCount: 3, inquiriesCount: 8 },
    { location: "Unspecified", buyersCount: 2, inquiriesCount: 4 }
  ]

  const maxInquiries = Math.max(...locationsData.map(d => d.inquiriesCount), 1)

  function clearFilters() {
    setLocationFilter("")
    setStatusFilter("")
    setVolumeFilter("")
    setSearchQuery("")
  }

  return (
    <PageTransition>
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-black text-foreground uppercase tracking-wider">Buyers CRM</h1>
          <p className="text-muted-foreground text-xs mt-1.5 font-bold uppercase tracking-wider">Verify buyer accounts and inspect WhatsApp log activity</p>
        </div>
        <div>
          <Button
            onClick={() => loadData(true)}
            disabled={refreshing}
            variant="outline"
          >
            <RefreshCw size={12} className={refreshing ? "animate-spin" : ""} />
            <span>Sync CRM</span>
          </Button>
        </div>
      </div>

      {/* Edge Analytics Panel */}
      <Card className="glass-panel border-white/5 overflow-hidden shadow-md mb-8">
        <div className="grid grid-cols-1 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-border">
          {/* Chart Column (3/5 width) */}
          <div className="lg:col-span-3 p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-foreground font-black text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <MapPin className="text-[#f97316]" size={14} />
                  Buyer Geographic Concentrations
                </h3>
                <p className="text-[9px] text-muted-foreground font-bold uppercase tracking-wider mt-0.5">Sourced Inquiries Volume by City location</p>
              </div>
              <Badge variant="orange" className="text-[9px] font-black tracking-widest uppercase">Live Edge</Badge>
            </div>
            
            {/* Custom Interactive SVG Horizontal Bar Chart */}
            <div className="h-[150px] flex items-center justify-center relative bg-zinc-950/40 border border-border/80 rounded-lg px-4 py-2 select-none">
              <svg width="100%" height="100%" viewBox="0 0 400 130" className="overflow-visible">
                {locationsData.map((d, i) => {
                  const barHeight = 8;
                  const gap = 16;
                  const y = 8 + i * (barHeight + gap);
                  const labelX = 0;
                  const chartStartX = 85;
                  const chartWidth = 190;
                  
                  const isHovered = hoveredLoc === d.location;
                  
                  // Scale inquiries
                  const inquiriesWidth = (d.inquiriesCount / maxInquiries) * chartWidth;
                  
                  return (
                    <g 
                      key={d.location} 
                      className="cursor-pointer group"
                      onMouseEnter={() => setHoveredLoc(d.location)}
                      onMouseLeave={() => setHoveredLoc(null)}
                    >
                      {/* Location Label */}
                      <text 
                        x={labelX} 
                        y={y + 8} 
                        className={`font-sans font-black text-[8px] tracking-wide uppercase transition-colors duration-200 ${isHovered ? "fill-primary" : "fill-muted-foreground"}`}
                      >
                        {d.location.length > 14 ? d.location.substring(0, 12) + "..." : d.location}
                      </text>
                      
                      {/* Background Bar */}
                      <rect 
                        x={chartStartX} 
                        y={y} 
                        width={chartWidth} 
                        height={barHeight} 
                        rx="1.5"
                        fill="rgba(255, 255, 255, 0.04)" 
                      />
                      
                      {/* Interactive Inquiries Sourced Bar */}
                      <motion.rect
                        x={chartStartX}
                        y={y}
                        width={inquiriesWidth}
                        height={barHeight}
                        rx="1.5"
                        fill={isHovered ? "hsl(var(--primary))" : "hsl(var(--primary) / 0.85)"}
                        initial={{ width: 0 }}
                        animate={{ width: inquiriesWidth }}
                        transition={{ duration: 0.5, ease: "easeOut" }}
                      />

                      {/* Value Count Label */}
                      <text 
                        x={chartStartX + inquiriesWidth + 6} 
                        y={y + 8} 
                        className={`font-mono text-[8px] font-bold transition-colors duration-200 ${isHovered ? "fill-primary font-black" : "fill-muted-foreground"}`}
                      >
                        {d.inquiriesCount} Inquiries ({d.buyersCount} Buyers)
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* KPI Columns (2/5 width) */}
          <div className="lg:col-span-2 grid grid-cols-2 divide-x divide-y divide-border bg-zinc-950/20">
            {/* KPI 1 */}
            <div className="p-5 flex flex-col justify-between">
              <div>
                <p className="text-[8px] font-black text-muted-foreground uppercase tracking-widest">Total Buyers</p>
                <h3 className="text-2xl font-black text-foreground mt-1">{totalBuyersCount}</h3>
              </div>
              <div className="flex items-center gap-1.5 mt-2 text-[9px] text-muted-foreground font-bold uppercase">
                <Building size={11} />
                <span>CRM Accounts</span>
              </div>
            </div>

            {/* KPI 2 */}
            <div className="p-5 flex flex-col justify-between">
              <div>
                <p className="text-[8px] font-black text-muted-foreground uppercase tracking-widest">Active Accounts</p>
                <h3 className="text-2xl font-black text-foreground mt-1">{activeBuyersCount}</h3>
              </div>
              <div className="flex items-center gap-1.5 mt-2 text-[9px] text-primary font-black uppercase">
                <CheckCircle size={11} className="text-[#f97316]" />
                <span>{(totalBuyersCount > 0 ? (activeBuyersCount / totalBuyersCount) * 100 : 0).toFixed(0)}% Active</span>
              </div>
            </div>

            {/* KPI 3 */}
            <div className="p-5 flex flex-col justify-between">
              <div>
                <p className="text-[8px] font-black text-muted-foreground uppercase tracking-widest">Inquiries Sourced</p>
                <h3 className="text-2xl font-black text-foreground mt-1">{totalSourcedInquiries}</h3>
              </div>
              <div className="flex items-center gap-1.5 mt-2 text-[9px] text-primary font-black uppercase">
                <FileText size={11} />
                <span>WhatsApp Requests</span>
              </div>
            </div>

            {/* KPI 4 */}
            <div className="p-5 flex flex-col justify-between">
              <div>
                <p className="text-[8px] font-black text-muted-foreground uppercase tracking-widest">Avg Vol / Buyer</p>
                <h3 className="text-2xl font-black text-foreground mt-1">{averageInquiries}</h3>
              </div>
              <div className="flex items-center gap-1.5 mt-2 text-[9px] text-muted-foreground font-bold uppercase">
                <TrendingUp size={11} />
                <span>Avg Inflow Density</span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Query filters and Search panel */}
      <Card className="glass-card-premium p-5 mb-6 space-y-4 shadow-md border-white/5">
        <div className="flex items-center gap-2 text-[10px] font-black text-muted-foreground uppercase tracking-widest">
          <SlidersHorizontal size={12} className="text-primary" />
          <span>Filters & Local Search</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Search bar */}
          <div className="relative">
            <Search size={14} className="absolute left-3 inset-y-0 my-auto text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search buyer metadata..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 glass-input"
            />
          </div>

          {/* Location filter */}
          <select
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="glass-input px-3 py-2 h-9 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary font-medium cursor-pointer bg-zinc-900 text-foreground"
          >
            <option value="" className="bg-zinc-900">All Locations</option>
            {uniqueLocations.map((loc, i) => (
              <option key={i} value={loc} className="bg-zinc-900">{loc}</option>
            ))}
          </select>

          {/* Status filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="glass-input px-3 py-2 h-9 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary font-medium cursor-pointer bg-zinc-900 text-foreground"
          >
            <option value="" className="bg-zinc-900">All Account Statuses</option>
            <option value="active" className="bg-zinc-900">Active Only</option>
            <option value="inactive" className="bg-zinc-900">Suspended Only</option>
          </select>

          {/* Sourcing Volume filter */}
          <select
            value={volumeFilter}
            onChange={(e) => setVolumeFilter(e.target.value)}
            className="glass-input px-3 py-2 h-9 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary font-medium cursor-pointer bg-zinc-900 text-foreground"
          >
            <option value="" className="bg-zinc-900">All Sourcing Tiers</option>
            <option value="high" className="bg-zinc-900">High Volume (≥ 5)</option>
            <option value="medium" className="bg-zinc-900">Medium Volume (1-4)</option>
            <option value="none" className="bg-zinc-900">No Volume (0)</option>
          </select>
        </div>

        {/* Clear filter triggers */}
        {(searchQuery || locationFilter || statusFilter || volumeFilter) && (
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

      {/* CRM Main Grid Table */}
      <Card className="glass-panel border-white/5 overflow-hidden shadow-md">
        {loading ? (
          <div className="p-16 flex justify-center"><RefreshCw className="w-8 h-8 text-primary animate-spin" /></div>
        ) : filteredBuyers.length === 0 ? (
          <div className="p-16 text-center">
            <AlertCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-black text-muted-foreground uppercase tracking-wider">No Buyers Found</h3>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Business / Sector</TableHead>
                <TableHead>Contact person</TableHead>
                <TableHead>WhatsApp Phone</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Registered Date</TableHead>
                <TableHead>CRM Status</TableHead>
                <TableHead className="text-center">Inquiries</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredBuyers.map((buyer, index) => {
                const isHighVol = buyer.inquiries_count >= 5

                return (
                  <TableRow 
                    key={buyer.id}
                    className="group hover:bg-white/[0.02] transition-colors border-b border-border"
                  >
                    {/* Business name */}
                    <TableCell>
                      <div className="font-black text-foreground">{buyer.business_name || "N/A"}</div>
                      <Badge variant="zinc" className="mt-1">
                        {buyer.industry_type || "buyer"}
                      </Badge>
                    </TableCell>

                    {/* Contact person */}
                    <TableCell className="text-foreground font-semibold">
                      <div className="flex items-center gap-2">
                        <User size={12} className="text-muted-foreground" />
                        <span>{buyer.contact_name || "Unknown"}</span>
                      </div>
                    </TableCell>

                    {/* Phone contact */}
                    <TableCell className="font-mono text-muted-foreground">
                      <div className="flex items-center gap-1.5">
                        <Phone size={11} className="text-muted-foreground" />
                        <span>{buyer.phone}</span>
                      </div>
                    </TableCell>

                    {/* Location */}
                    <TableCell className="text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <MapPin size={12} className="text-muted-foreground" />
                        <span>{buyer.location || "N/A"}</span>
                      </div>
                    </TableCell>

                    {/* Created at */}
                    <TableCell className="text-[10px] text-muted-foreground font-bold">
                      <div className="flex items-center gap-1">
                        <Calendar size={11} className="text-muted-foreground" />
                        <span>{formatDate(buyer.created_at)}</span>
                      </div>
                    </TableCell>

                    {/* Status */}
                    <TableCell>
                      {buyer.is_active ? (
                        <Badge variant="black">Active</Badge>
                      ) : (
                        <Badge variant="zinc">Suspended</Badge>
                      )}
                    </TableCell>

                    {/* Sourced inquiries count */}
                    <TableCell className="text-center">
                      <Badge variant={isHighVol ? "default" : "outline"}>
                        {buyer.inquiries_count}
                      </Badge>
                    </TableCell>

                    {/* Actions */}
                    <TableCell className="text-right space-x-1.5 whitespace-nowrap">
                      {buyer.is_active ? (
                        <Button
                          onClick={() => handleToggleStatus(buyer)}
                          variant="outline"
                          size="sm"
                        >
                          Suspend
                        </Button>
                      ) : (
                        <Button
                          onClick={() => handleToggleStatus(buyer)}
                          variant="default"
                          size="sm"
                        >
                          Unsuspend
                        </Button>
                      )}

                      <Button
                        onClick={() => handleInspectBuyer(buyer)}
                        variant="outline"
                        size="sm"
                      >
                        <Eye size={11} />
                        <span>Inspect</span>
                      </Button>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Slide-out Activity side drawer (Framer Motion) */}
      <AnimatePresence>
        {drawerOpen && selectedBuyer && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
              className="absolute inset-0 drawer-backdrop"
            />

            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "tween", duration: 0.25 }}
              className="w-full max-w-lg glass-panel border-l border-white/5 h-screen relative z-10 flex flex-col justify-between shadow-2xl text-foreground"
            >
              {/* Drawer header */}
              <div className="p-6 border-b border-border flex justify-between items-start">
                <div>
                  <h2 className="text-lg font-black text-foreground uppercase tracking-wider">{selectedBuyer.business_name || "Buyer Profile"}</h2>
                  <div className="flex gap-2 items-center mt-1 text-[11px] text-muted-foreground font-semibold">
                    <span>{selectedBuyer.contact_name}</span>
                    <span>•</span>
                    <span className="font-mono">{selectedBuyer.phone}</span>
                  </div>
                </div>
                <button
                  onClick={() => setDrawerOpen(false)}
                  className="p-1.5 rounded bg-zinc-900 border border-border text-muted-foreground hover:text-foreground hover:bg-zinc-850 transition-all cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>

              {/* Drawer Body - Scrollable content */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                
                {/* Profile card details */}
                <div className="p-4 rounded border border-border bg-zinc-950/40 space-y-3">
                  <h4 className="text-[9px] font-black text-muted-foreground uppercase tracking-widest border-b border-border pb-1.5">Business Registry</h4>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-muted-foreground font-semibold text-[10px]">Location</span>
                      <p className="text-foreground mt-0.5 font-medium">{selectedBuyer.location || "N/A"}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground font-semibold text-[10px]">Sector Type</span>
                      <p className="text-foreground mt-0.5 font-medium">{selectedBuyer.industry_type || "N/A"}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground font-semibold text-[10px]">Join Date</span>
                      <p className="text-foreground mt-0.5 font-medium">{formatDate(selectedBuyer.created_at)}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground font-semibold text-[10px]">CRM Status</span>
                      <p className="mt-0.5 font-bold">
                        {selectedBuyer.is_active ? (
                          <Badge variant="default" className="normal-case tracking-normal">Active</Badge>
                        ) : (
                          <Badge variant="zinc" className="normal-case tracking-normal">Suspended</Badge>
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Sourced Inquiries List */}
                <div className="space-y-3">
                  <h4 className="text-[9px] font-black text-muted-foreground uppercase tracking-widest border-b border-border pb-1.5">
                    Sourced Inquiries ({buyerInquiries.length})
                  </h4>
                  {buyerInquiries.length === 0 ? (
                    <div className="p-6 text-center border border-dashed border-border rounded text-xs text-muted-foreground font-semibold">
                      No inquiries found.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[180px] overflow-y-auto pr-1">
                      {buyerInquiries.map((inq) => (
                        <div 
                          onClick={() => {
                            setDrawerOpen(false)
                            router.push(`/inquiries/${inq.id}`)
                          }}
                          key={inq.id}
                          className="p-3 rounded border border-border bg-zinc-950/40 hover:bg-zinc-900/60 cursor-pointer transition-all flex justify-between items-center"
                        >
                          <div>
                            <span className="font-mono text-xs font-bold text-foreground">{inq.short_code}</span>
                            <p className="text-[10px] text-muted-foreground mt-0.5">{inq.product_name} • Qty: {inq.quantity}</p>
                          </div>
                          <div className="flex gap-2 items-center">
                            <StatusBadge status={inq.status} className="scale-75" />
                            <ArrowRight size={11} className="text-muted-foreground" />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* WhatsApp Chat Logs Timeline */}
                <div className="space-y-3">
                  <h4 className="text-[9px] font-black text-muted-foreground uppercase tracking-widest border-b border-border pb-1.5 flex items-center justify-between">
                    <span>WhatsApp Chat logs</span>
                    {loadingChat && <RefreshCw size={10} className="animate-spin text-primary" />}
                  </h4>

                  {loadingChat ? (
                    <div className="py-8 text-center text-xs text-muted-foreground font-semibold">Loading history...</div>
                  ) : chatHistory.length === 0 ? (
                    <div className="p-6 text-center border border-dashed border-border rounded text-xs text-muted-foreground font-semibold">
                      No conversation timeline history.
                    </div>
                  ) : (
                    <div className="space-y-3.5 max-h-[250px] overflow-y-auto pr-1 flex flex-col">
                      {chatHistory.map((chat) => {
                        const isIncoming = chat.direction === "incoming"
                        return (
                          <div 
                            key={chat.id} 
                            className={`p-3 rounded-lg text-xs max-w-[85%] border ${
                              isIncoming 
                                ? "bg-zinc-900/60 border-border text-foreground self-start" 
                                : "bg-primary/10 border border-primary/20 text-primary self-end ml-auto"
                            }`}
                          >
                            <div className="flex justify-between items-center gap-4 text-[8px] text-muted-foreground mb-1 font-bold">
                              <span>{isIncoming ? "REPLY RECEIVED" : "OUTBOUND"}</span>
                              <span>{formatDate(chat.created_at)}</span>
                            </div>
                            <p className="leading-relaxed break-words whitespace-pre-wrap font-medium">{chat.text}</p>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>

              </div>

              {/* Drawer footer */}
              <div className="p-4 border-t border-border bg-zinc-950/40 flex gap-2">
                <Button
                  onClick={() => handleToggleStatus(selectedBuyer)}
                  variant={selectedBuyer.is_active ? "outline" : "orange"}
                  className="flex-1"
                >
                  {selectedBuyer.is_active ? "Suspend Account" : "Unsuspend Account"}
                </Button>
                <Button
                  onClick={() => setDrawerOpen(false)}
                  variant="ghost"
                  className="flex-1 border border-border bg-zinc-900 hover:bg-zinc-800 text-foreground"
                >
                  Close
                </Button>
              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Confirmation Modal */}
      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        description={confirmDialog.description}
        confirmText={confirmDialog.confirmText}
        type={confirmDialog.type}
        onConfirm={async () => {
          setConfirmDialog(prev => ({ ...prev, isOpen: false }))
          await confirmDialog.action()
        }}
        onCancel={() => setConfirmDialog(prev => ({ ...prev, isOpen: false }))}
      />
    </PageTransition>
  )
}
