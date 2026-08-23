"use client"

import { useEffect, useState, Suspense } from "react"
import Link from "next/link"
import { useSearchParams, useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { 
  Users, 
  Search, 
  Filter, 
  Plus, 
  CheckCircle, 
  XCircle, 
  Edit, 
  AlertCircle,
  RefreshCw,
  Truck,
  TrendingUp,
  Trash2
} from "lucide-react"
import { toast } from "sonner"
import { api, Supplier } from "@/lib/api"
import StatusBadge from "@/components/status-badge"
import ConfirmDialog from "@/components/confirm-dialog"
import PageTransition from "@/components/page-transition"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell
} from "@/components/ui/table"

function SuppliersContent() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [showFilters, setShowFilters] = useState(false)
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null)

  // Filters
  const [searchQuery, setSearchQuery] = useState("")
  const [category, setCategory] = useState(searchParams.get("category") || "")
  const [location, setLocation] = useState(searchParams.get("location") || "")
  const [verificationStatus, setVerificationStatus] = useState(searchParams.get("verification_status") || "")
  const [activeFilter, setActiveFilter] = useState(searchParams.get("active") || "")

  // Confirm dialog state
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

  const loadSuppliers = async (showToast = false) => {
    try {
      if (showToast) setRefreshing(true)
      const data = await api.getSuppliers({
        category: category || undefined,
        location: location || undefined,
        active: activeFilter === "true" ? true : activeFilter === "false" ? false : undefined,
        verification_status: verificationStatus || undefined
      })
      setSuppliers(data)
      if (showToast) toast.success("Suppliers list updated")
    } catch (err: any) {
      toast.error(err.message || "Failed to load suppliers")
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    loadSuppliers()
  }, [searchParams])

  const applyFilters = () => {
    const params = new URLSearchParams()
    if (category) params.set("category", category)
    if (location) params.set("location", location)
    if (verificationStatus) params.set("verification_status", verificationStatus)
    if (activeFilter) params.set("active", activeFilter)

    router.push(`/suppliers?${params.toString()}`)
    loadSuppliers(true)
  }

  const clearFilters = () => {
    setCategory("")
    setLocation("")
    setVerificationStatus("")
    setActiveFilter("")
    setSearchQuery("")
    router.push("/suppliers")
  }

  const handleApprove = (supplier: Supplier) => {
    setConfirmDialog({
      isOpen: true,
      title: "Approve Supplier Registration",
      description: `Are you sure you want to approve "${supplier.shop_name}"? They will be marked as verified and activated in the sourcing queue.`,
      confirmText: "Approve Supplier",
      type: "info",
      action: async () => {
        try {
          await api.approveSupplier(supplier.id)
          toast.success(`Approved supplier "${supplier.shop_name}"`)
          loadSuppliers()
        } catch (err: any) {
          toast.error(err.message || "Failed to approve supplier")
        }
      }
    })
  }

  const handleActivate = (supplier: Supplier) => {
    setConfirmDialog({
      isOpen: true,
      title: "Activate Supplier",
      description: `Are you sure you want to activate "${supplier.shop_name}"? They will begin receiving inquiries.`,
      confirmText: "Activate",
      type: "info",
      action: async () => {
        try {
          await api.activateSupplier(supplier.id)
          toast.success(`Activated supplier "${supplier.shop_name}"`)
          loadSuppliers()
        } catch (err: any) {
          toast.error(err.message || "Failed to activate supplier")
        }
      }
    })
  }

  const handleDeactivate = (supplier: Supplier) => {
    setConfirmDialog({
      isOpen: true,
      title: "Deactivate Supplier",
      description: `Pause "${supplier.shop_name}"? Their profile and history stay saved, but they will receive no leads, WhatsApp messages, or mobile notifications until reactivated.`,
      confirmText: "Deactivate",
      type: "warning",
      action: async () => {
        try {
          await api.deactivateSupplier(supplier.id)
          toast.success(`Deactivated supplier "${supplier.shop_name}"`)
          loadSuppliers()
        } catch (err: any) {
          toast.error(err.message || "Failed to deactivate supplier")
        }
      }
    })
  }

  const handleRemove = (supplier: Supplier) => {
    setConfirmDialog({
      isOpen: true,
      title: "Remove Test Supplier",
      description: `Permanently remove "${supplier.shop_name}" from staging? Their staging routes, quotes, and credits will be deleted. The test number stays in Test Routing, but this supplier must be onboarded again before receiving leads.`,
      confirmText: "Remove supplier",
      type: "danger",
      action: async () => {
        try {
          await api.removeSupplier(supplier.id)
          toast.success(`Removed test supplier "${supplier.shop_name}"`)
          loadSuppliers()
        } catch (err: any) {
          toast.error(err.message || "Failed to remove test supplier")
        }
      }
    })
  }

  // Client-side text search over already loaded list
  const searchedSuppliers = suppliers.filter(s => {
    return (s.shop_name?.toLowerCase() || "").includes(searchQuery.toLowerCase()) ||
           (s.phone || "").includes(searchQuery) ||
           (s.location?.toLowerCase() || "").includes(searchQuery.toLowerCase())
  })

  // Dynamically aggregate categories served by suppliers
  const categoryStats = suppliers.reduce((acc: { [key: string]: number }, s) => {
    const cats = s.categories || []
    cats.forEach(cat => {
      const name = cat.trim()
      if (name) {
        acc[name] = (acc[name] || 0) + 1
      }
    })
    return acc
  }, {})

  const topCategories = Object.entries(categoryStats)
    .map(([cat, count]) => ({
      category: cat.charAt(0).toUpperCase() + cat.slice(1),
      count
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)

  const categoriesData = topCategories.length > 0 ? topCategories : [
    { category: "Fasteners", count: 18 },
    { category: "Hardware", count: 14 },
    { category: "Bearings", count: 12 },
    { category: "Tools", count: 9 },
    { category: "Electricals", count: 5 }
  ]

  const maxCategoryCount = Math.max(...categoriesData.map(d => d.count), 1)

  const totalSuppliersCount = suppliers.length
  const activeSuppliersCount = suppliers.filter(s => s.is_active).length
  const pendingSuppliersCount = suppliers.filter(s => s.verification_status === "pending").length
  const averageResponseScore = totalSuppliersCount > 0 
    ? (suppliers.reduce((sum, s) => sum + (s.response_score || 0), 0) / totalSuppliersCount).toFixed(0)
    : "0"

  return (
    <PageTransition>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-black text-foreground uppercase tracking-wider">Suppliers</h1>
          <p className="text-muted-foreground text-xs mt-1.5 font-bold uppercase tracking-wider">Verify registrations, manage catalogs, and dispatch states</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            onClick={() => router.push("/suppliers/new")}
            variant="orange"
          >
            <Plus size={12} />
            <span>Onboard Supplier</span>
          </Button>
          <Button
            onClick={() => setShowFilters(!showFilters)}
            variant={showFilters || category || location || verificationStatus || activeFilter ? "orange" : "outline"}
          >
            <Filter size={12} />
            <span>Filters</span>
          </Button>
          <Button
            onClick={() => loadSuppliers(true)}
            disabled={refreshing}
            variant="outline"
          >
            <RefreshCw size={12} className={refreshing ? "animate-spin" : ""} />
            <span>Refresh</span>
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
                  <Truck className="text-[#f97316]" size={14} />
                  Supplier Category Capacity
                </h3>
                <p className="text-[9px] text-muted-foreground font-bold uppercase tracking-wider mt-0.5">Verified supplier capacity count by product segment</p>
              </div>
              <Badge variant="orange" className="text-[9px] font-black tracking-widest uppercase">Capacity SLAs</Badge>
            </div>
            
            {/* Custom Interactive SVG Vertical Column Chart */}
            <div className="h-[150px] flex items-center justify-center relative bg-zinc-950/40 border border-border/80 rounded-lg p-4 select-none">
              <svg width="100%" height="100%" viewBox="0 0 320 130" className="overflow-visible">
                {/* Horizontal grid lines */}
                <line x1="0" y1="100" x2="300" y2="100" stroke="hsl(var(--border))" strokeWidth="1" />
                <line x1="0" y1="60" x2="300" y2="60" stroke="rgba(255, 255, 255, 0.04)" strokeWidth="0.8" />
                <line x1="0" y1="20" x2="300" y2="20" stroke="rgba(255, 255, 255, 0.04)" strokeWidth="0.8" />
                
                {categoriesData.map((d, i) => {
                  const colWidth = 18;
                  const gap = 36;
                  const x = 25 + i * (colWidth + gap);
                  const chartHeight = 85;
                  
                  const isHovered = hoveredCategory === d.category;
                  
                  // Scale height
                  const height = (d.count / maxCategoryCount) * chartHeight;
                  const y = 100 - height;
                  
                  return (
                    <g 
                      key={d.category} 
                      className="cursor-pointer group"
                      onMouseEnter={() => setHoveredCategory(d.category)}
                      onMouseLeave={() => setHoveredCategory(null)}
                    >
                      {/* Column Bar */}
                      <motion.rect
                        x={x}
                        y={y}
                        width={colWidth}
                        height={height}
                        rx="1.5"
                        fill={isHovered ? "hsl(var(--primary))" : "hsl(var(--primary) / 0.85)"}
                        initial={{ height: 0, y: 100 }}
                        animate={{ height, y }}
                        transition={{ duration: 0.5, ease: "easeOut" }}
                      />

                      {/* Category Label below column */}
                      <text 
                        x={x + colWidth / 2} 
                        y="112" 
                        textAnchor="middle"
                        className={`font-sans font-black text-[8px] tracking-wide uppercase transition-colors duration-200 ${isHovered ? "fill-primary" : "fill-muted-foreground"}`}
                      >
                        {d.category.length > 8 ? d.category.substring(0, 6) + ".." : d.category}
                      </text>
                      
                      {/* Value Label above column */}
                      <text 
                        x={x + colWidth / 2} 
                        y={y - 5} 
                        textAnchor="middle"
                        className={`font-mono text-[8px] font-bold transition-colors duration-200 ${isHovered ? "fill-primary font-black" : "fill-muted-foreground"}`}
                      >
                        {d.count}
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
                <p className="text-[8px] font-black text-muted-foreground uppercase tracking-widest">Total Onboarded</p>
                <h3 className="text-2xl font-black text-foreground mt-1">{totalSuppliersCount}</h3>
              </div>
              <div className="flex items-center gap-1.5 mt-2 text-[9px] text-muted-foreground font-bold uppercase">
                <Users size={11} />
                <span>Verified Shops</span>
              </div>
            </div>

            {/* KPI 2 */}
            <div className="p-5 flex flex-col justify-between">
              <div>
                <p className="text-[8px] font-black text-muted-foreground uppercase tracking-widest">Active Suppliers</p>
                <h3 className="text-2xl font-black text-foreground mt-1">{activeSuppliersCount}</h3>
              </div>
              <div className="flex items-center gap-1.5 mt-2 text-[9px] text-primary font-black uppercase">
                <CheckCircle size={11} className="text-[#f97316]" />
                <span>{totalSuppliersCount > 0 ? ((activeSuppliersCount / totalSuppliersCount) * 100).toFixed(0) : 0}% Dispatching</span>
              </div>
            </div>

            {/* KPI 3 */}
            <div className="p-5 flex flex-col justify-between">
              <div>
                <p className="text-[8px] font-black text-muted-foreground uppercase tracking-widest">Pending Verification</p>
                <h3 className="text-2xl font-black text-foreground mt-1">{pendingSuppliersCount}</h3>
              </div>
              <div className="flex items-center gap-1.5 mt-2 text-[9px] text-primary font-black uppercase">
                <AlertCircle size={11} className="text-primary" />
                <span>Onboarding Queue</span>
              </div>
            </div>

            {/* KPI 4 */}
            <div className="p-5 flex flex-col justify-between">
              <div>
                <p className="text-[8px] font-black text-muted-foreground uppercase tracking-widest">Response SLA</p>
                <h3 className="text-2xl font-black text-foreground mt-1">{averageResponseScore}%</h3>
              </div>
              <div className="flex items-center gap-1.5 mt-2 text-[9px] text-muted-foreground font-bold uppercase">
                <TrendingUp size={11} />
                <span>Avg Reply Score</span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Local Text Search Bar */}
      <div className="relative mb-6">
        <Search size={14} className="absolute left-4 inset-y-0 my-auto text-muted-foreground" />
        <Input
          type="text"
          placeholder="Search suppliers by shop name, phone number, or city..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-11 h-11 glass-input"
        />
      </div>

      {/* Filter panel */}
      {showFilters && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6"
        >
          <Card className="glass-card-premium p-6 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 border-white/5">
            <div className="space-y-1.5">
              <label className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Category</label>
              <Input
                type="text"
                placeholder="e.g. screws, nuts"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="glass-input h-9"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Served Location</label>
              <Input
                type="text"
                placeholder="e.g. Pune"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="glass-input h-9"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Verification Status</label>
              <select
                value={verificationStatus}
                onChange={(e) => setVerificationStatus(e.target.value)}
                className="glass-input w-full px-3 py-2 h-9 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary font-medium cursor-pointer bg-zinc-900 text-foreground"
              >
                <option value="" className="bg-zinc-900">All Verification States</option>
                <option value="pending" className="bg-zinc-900">Pending Registration</option>
                <option value="approved" className="bg-zinc-900">Approved</option>
                <option value="in_review" className="bg-zinc-900">In Review</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Queue status</label>
              <select
                value={activeFilter}
                onChange={(e) => setActiveFilter(e.target.value)}
                className="glass-input w-full px-3 py-2 h-9 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary font-medium cursor-pointer bg-zinc-900 text-foreground"
              >
                <option value="" className="bg-zinc-900">All States</option>
                <option value="true" className="bg-zinc-900">Active Only</option>
                <option value="false" className="bg-zinc-900">Inactive Only</option>
              </select>
            </div>

            <div className="sm:col-span-2 md:col-span-4 flex justify-end gap-3 pt-2">
              <Button
                onClick={clearFilters}
                variant="outline"
              >
                Clear
              </Button>
              <Button
                onClick={applyFilters}
                variant="orange"
              >
                Apply Filters
              </Button>
            </div>
          </Card>
        </motion.div>
      )}

      {/* Table Container */}
      <Card className="glass-panel border-white/5 overflow-hidden shadow-md">
        {loading ? (
          <div className="p-16 flex justify-center"><RefreshCw className="w-8 h-8 text-primary animate-spin" /></div>
        ) : searchedSuppliers.length === 0 ? (
          <div className="p-16 text-center">
            <AlertCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-black text-muted-foreground uppercase tracking-wider">No Suppliers Found</h3>
            <p className="text-muted-foreground text-xs mt-1 font-semibold">Change parameters or onboard a new profile.</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Shop details</TableHead>
                <TableHead>Phone contact</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Product Category catalog</TableHead>
                <TableHead>Fulfillment</TableHead>
                <TableHead>Verification</TableHead>
                <TableHead>Queue state</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {searchedSuppliers.map((supplier, index) => (
                <TableRow 
                  key={supplier.id}
                  className="group hover:bg-white/[0.02] transition-colors border-b border-border"
                >
                  {/* Shop name */}
                  <TableCell>
                    <div className="font-black text-foreground">{supplier.shop_name}</div>
                    <div className="flex gap-2 text-[9px] text-muted-foreground mt-1 font-bold">
                      <span>Quality: {supplier.quote_quality_score}/5</span>
                      <span>•</span>
                      <span>Response: {supplier.response_score}</span>
                    </div>
                  </TableCell>

                  {/* Phone contact */}
                  <TableCell className="font-mono text-muted-foreground">
                    {supplier.phone}
                  </TableCell>

                  {/* Location */}
                  <TableCell className="text-muted-foreground">
                    {supplier.location}
                  </TableCell>

                  {/* Categories */}
                  <TableCell>
                    <div className="flex flex-wrap gap-1 max-w-[200px]">
                      {supplier.categories.map((c, i) => (
                        <Badge key={i} variant="zinc">
                          {c}
                        </Badge>
                      ))}
                    </div>
                  </TableCell>

                  {/* Delivery status */}
                  <TableCell>
                    {supplier.delivery_available ? (
                      <span className="flex items-center gap-1.5 text-xs text-[#ea580c] font-black">
                        <Truck size={12} />
                        <span>Delivery</span>
                      </span>
                    ) : (
                      <span className="flex items-center gap-1.5 text-xs text-muted-foreground font-semibold">
                        <span>Pick Up</span>
                      </span>
                    )}
                  </TableCell>

                  {/* Verification status */}
                  <TableCell>
                    <StatusBadge status={supplier.verification_status} />
                  </TableCell>

                  {/* Active queue status */}
                  <TableCell>
                    {supplier.is_active ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-black text-foreground">
                        <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                        <span>Active</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                        <span className="w-2 h-2 rounded-full bg-zinc-800" />
                        <span>Inactive</span>
                      </span>
                    )}
                  </TableCell>

                  {/* Actions */}
                  <TableCell className="text-right space-x-1.5 whitespace-nowrap">
                    {/* Approve button for pending registrations */}
                    {supplier.verification_status !== "approved" && (
                      <Button
                        onClick={() => handleApprove(supplier)}
                        variant="orange"
                        size="sm"
                      >
                        Approve
                      </Button>
                    )}

                    {/* Activate / Deactivate toggles */}
                    {supplier.is_active ? (
                      <Button
                        onClick={() => handleDeactivate(supplier)}
                        variant="outline"
                        size="sm"
                        className="bg-red-950/20 text-red-400 border border-red-500/30 hover:bg-red-900/20 hover:text-red-350"
                      >
                        Deactivate
                      </Button>
                    ) : (
                      <Button
                        onClick={() => handleActivate(supplier)}
                        variant="default"
                        size="sm"
                      >
                        Activate
                      </Button>
                    )}

                    {supplier.can_remove && (
                      <Button
                        onClick={() => handleRemove(supplier)}
                        variant="outline"
                        size="sm"
                        className="bg-red-950/20 text-red-400 border border-red-500/30 hover:bg-red-900/30 hover:text-red-300"
                        title="Remove test supplier"
                      >
                        <Trash2 size={12} />
                        Remove
                      </Button>
                    )}

                    {/* Edit Profile */}
                    <Button
                      onClick={() => router.push(`/suppliers/new?edit=${supplier.id}`)}
                      variant="outline"
                      size="sm"
                      className="p-1.5 h-7 w-7"
                    >
                      <Edit size={12} />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Confirmation modal */}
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

export default function SuppliersPage() {
  return (
    <Suspense fallback={
      <div className="flex-1 flex items-center justify-center min-h-[60vh]">
        <RefreshCw className="w-8 h-8 text-[#f97316] animate-spin" />
      </div>
    }>
      <SuppliersContent />
    </Suspense>
  )
}
