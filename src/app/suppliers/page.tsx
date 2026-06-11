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
  Truck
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
      description: `Are you sure you want to deactivate "${supplier.shop_name}"? They will stop receiving new inquiries.`,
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

  // Client-side text search over already loaded list
  const searchedSuppliers = suppliers.filter(s => {
    return (s.shop_name?.toLowerCase() || "").includes(searchQuery.toLowerCase()) ||
           (s.phone || "").includes(searchQuery) ||
           (s.location?.toLowerCase() || "").includes(searchQuery.toLowerCase())
  })

  return (
    <PageTransition>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-black text-zinc-900 uppercase tracking-wider">Suppliers</h1>
          <p className="text-zinc-500 text-xs mt-1.5 font-bold uppercase tracking-wider">Verify registrations, manage catalogs, and dispatch states</p>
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

      {/* Local Text Search Bar */}
      <div className="relative mb-6">
        <Search size={14} className="absolute left-4 inset-y-0 my-auto text-zinc-400" />
        <Input
          type="text"
          placeholder="Search suppliers by shop name, phone number, or city..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-11 h-11"
        />
      </div>

      {/* Filter panel */}
      {showFilters && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6"
        >
          <Card className="p-6 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 bg-white border border-zinc-200">
            <div className="space-y-1.5">
              <label className="text-[9px] font-black text-zinc-500 uppercase tracking-wider">Category</label>
              <Input
                type="text"
                placeholder="e.g. screws, nuts"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[9px] font-black text-zinc-500 uppercase tracking-wider">Served Location</label>
              <Input
                type="text"
                placeholder="e.g. Pune"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[9px] font-black text-zinc-500 uppercase tracking-wider">Verification Status</label>
              <select
                value={verificationStatus}
                onChange={(e) => setVerificationStatus(e.target.value)}
                className="w-full px-3 py-2 h-9 rounded-md border border-zinc-200 bg-white text-zinc-700 text-xs focus:outline-none focus:ring-1 focus:ring-[#f97316] focus:border-[#f97316] font-medium cursor-pointer"
              >
                <option value="">All Verification States</option>
                <option value="pending">Pending Registration</option>
                <option value="approved">Approved</option>
                <option value="in_review">In Review</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[9px] font-black text-zinc-500 uppercase tracking-wider">Queue status</label>
              <select
                value={activeFilter}
                onChange={(e) => setActiveFilter(e.target.value)}
                className="w-full px-3 py-2 h-9 rounded-md border border-zinc-200 bg-white text-zinc-700 text-xs focus:outline-none focus:ring-1 focus:ring-[#f97316] focus:border-[#f97316] font-medium cursor-pointer"
              >
                <option value="">All States</option>
                <option value="true">Active Only</option>
                <option value="false">Inactive Only</option>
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
      <Card className="overflow-hidden shadow-sm border border-zinc-200 bg-white">
        {loading ? (
          <div className="p-16 flex justify-center"><RefreshCw className="w-8 h-8 text-zinc-400 animate-spin" /></div>
        ) : searchedSuppliers.length === 0 ? (
          <div className="p-16 text-center">
            <AlertCircle className="w-12 h-12 text-zinc-400 mx-auto mb-4" />
            <h3 className="text-lg font-black text-zinc-400 uppercase tracking-wider">No Suppliers Found</h3>
            <p className="text-zinc-500 text-xs mt-1 font-semibold">Change parameters or onboard a new profile.</p>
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
                  className="group"
                >
                  {/* Shop name */}
                  <TableCell>
                    <div className="font-black text-zinc-900">{supplier.shop_name}</div>
                    <div className="flex gap-2 text-[9px] text-zinc-400 mt-1 font-bold">
                      <span>Quality: {supplier.quote_quality_score}/5</span>
                      <span>•</span>
                      <span>Response: {supplier.response_score}</span>
                    </div>
                  </TableCell>

                  {/* Phone contact */}
                  <TableCell className="font-mono text-zinc-650">
                    {supplier.phone}
                  </TableCell>

                  {/* Location */}
                  <TableCell className="text-zinc-650">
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
                      <span className="flex items-center gap-1.5 text-xs text-zinc-400 font-semibold">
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
                      <span className="inline-flex items-center gap-1.5 text-xs font-black text-black">
                        <span className="w-2 h-2 rounded-full bg-[#f97316] animate-pulse" />
                        <span>Active</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400">
                        <span className="w-2 h-2 rounded-full bg-zinc-200" />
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
                        className="bg-red-50 text-red-700 border-red-200 hover:bg-red-100 hover:text-red-800"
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

                    {/* Edit Profile */}
                    <Button
                      onClick={() => router.push(`/suppliers/${supplier.id}`)}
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
