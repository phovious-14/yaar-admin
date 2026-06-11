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
          <h1 className="text-2xl font-black text-zinc-900 uppercase tracking-wider">Buyers CRM</h1>
          <p className="text-zinc-500 text-xs mt-1.5 font-bold uppercase tracking-wider">Verify buyer accounts and inspect WhatsApp log activity</p>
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

      {/* Aggregate Stats Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {/* Card 1: Total */}
        <Card className="p-5 flex flex-col justify-between">
          <p className="text-[9px] font-black text-zinc-500 uppercase tracking-wider mb-1">Total Buyers</p>
          <div className="flex justify-between items-end">
            <h3 className="text-2xl font-black text-zinc-900">{totalBuyersCount}</h3>
            <div className="p-2 bg-zinc-50 border border-zinc-200 rounded text-zinc-400">
              <Building size={14} />
            </div>
          </div>
        </Card>

        {/* Card 2: Active */}
        <Card className="p-5 flex flex-col justify-between">
          <p className="text-[9px] font-black text-zinc-500 uppercase tracking-wider mb-1">Active Accounts</p>
          <div className="flex justify-between items-end">
            <h3 className="text-2xl font-black text-zinc-900">{activeBuyersCount}</h3>
            <div className="p-2 bg-zinc-50 border border-zinc-200 rounded text-zinc-400">
              <CheckCircle size={14} />
            </div>
          </div>
        </Card>

        {/* Card 3: Total Inquiries */}
        <Card className="p-5 flex flex-col justify-between">
          <p className="text-[9px] font-black text-zinc-500 uppercase tracking-wider mb-1">Inquiries Sourced</p>
          <div className="flex justify-between items-end">
            <h3 className="text-2xl font-black text-zinc-900">{totalSourcedInquiries}</h3>
            <div className="p-2 bg-zinc-50 border border-zinc-200 rounded text-zinc-400">
              <FileText size={14} />
            </div>
          </div>
        </Card>

        {/* Card 4: Avg inquiries/buyer */}
        <Card className="p-5 flex flex-col justify-between">
          <p className="text-[9px] font-black text-zinc-500 uppercase tracking-wider mb-1">Avg Vol / Buyer</p>
          <div className="flex justify-between items-end">
            <h3 className="text-2xl font-black text-zinc-900">{averageInquiries}</h3>
            <div className="p-2 bg-zinc-50 border border-zinc-200 rounded text-zinc-400">
              <TrendingUp size={14} />
            </div>
          </div>
        </Card>
      </div>

      {/* Query filters and Search panel */}
      <Card className="p-5 mb-6 space-y-4 shadow-sm bg-white">
        <div className="flex items-center gap-2 text-[10px] font-black text-zinc-400 uppercase tracking-widest">
          <SlidersHorizontal size={12} />
          <span>Filters & Local Search</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Search bar */}
          <div className="relative">
            <Search size={14} className="absolute left-3 inset-y-0 my-auto text-zinc-400" />
            <Input
              type="text"
              placeholder="Search buyer metadata..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>

          {/* Location filter */}
          <select
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="px-3 py-2 h-9 rounded-md border border-zinc-200 bg-white text-zinc-700 text-xs focus:outline-none focus:ring-1 focus:ring-[#f97316] focus:border-[#f97316] font-medium cursor-pointer"
          >
            <option value="">All Locations</option>
            {uniqueLocations.map((loc, i) => (
              <option key={i} value={loc}>{loc}</option>
            ))}
          </select>

          {/* Status filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 h-9 rounded-md border border-zinc-200 bg-white text-zinc-700 text-xs focus:outline-none focus:ring-1 focus:ring-[#f97316] focus:border-[#f97316] font-medium cursor-pointer"
          >
            <option value="">All Account Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Suspended Only</option>
          </select>

          {/* Sourcing Volume filter */}
          <select
            value={volumeFilter}
            onChange={(e) => setVolumeFilter(e.target.value)}
            className="px-3 py-2 h-9 rounded-md border border-zinc-200 bg-white text-zinc-700 text-xs focus:outline-none focus:ring-1 focus:ring-[#f97316] focus:border-[#f97316] font-medium cursor-pointer"
          >
            <option value="">All Sourcing Tiers</option>
            <option value="high">High Volume (≥ 5)</option>
            <option value="medium">Medium Volume (1-4)</option>
            <option value="none">No Volume (0)</option>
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
      <Card className="overflow-hidden shadow-sm bg-white">
        {loading ? (
          <div className="p-16 flex justify-center"><RefreshCw className="w-8 h-8 text-zinc-400 animate-spin" /></div>
        ) : filteredBuyers.length === 0 ? (
          <div className="p-16 text-center">
            <AlertCircle className="w-12 h-12 text-zinc-400 mx-auto mb-4" />
            <h3 className="text-lg font-black text-zinc-400 uppercase tracking-wider">No Buyers Found</h3>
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
                    className="group"
                  >
                    {/* Business name */}
                    <TableCell>
                      <div className="font-black text-zinc-900">{buyer.business_name || "N/A"}</div>
                      <Badge variant="zinc" className="mt-1">
                        {buyer.industry_type || "buyer"}
                      </Badge>
                    </TableCell>

                    {/* Contact person */}
                    <TableCell className="text-zinc-700 font-semibold">
                      <div className="flex items-center gap-2">
                        <User size={12} className="text-zinc-400" />
                        <span>{buyer.contact_name || "Unknown"}</span>
                      </div>
                    </TableCell>

                    {/* Phone contact */}
                    <TableCell className="font-mono text-zinc-650">
                      <div className="flex items-center gap-1.5">
                        <Phone size={11} className="text-zinc-400" />
                        <span>{buyer.phone}</span>
                      </div>
                    </TableCell>

                    {/* Location */}
                    <TableCell className="text-zinc-650">
                      <div className="flex items-center gap-1">
                        <MapPin size={12} className="text-zinc-400" />
                        <span>{buyer.location || "N/A"}</span>
                      </div>
                    </TableCell>

                    {/* Created at */}
                    <TableCell className="text-[10px] text-zinc-500 font-bold">
                      <div className="flex items-center gap-1">
                        <Calendar size={11} className="text-zinc-400" />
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
              className="w-full max-w-lg bg-white border-l border-zinc-200 h-screen relative z-10 flex flex-col justify-between shadow-2xl text-zinc-900"
            >
              {/* Drawer header */}
              <div className="p-6 border-b border-zinc-100 flex justify-between items-start">
                <div>
                  <h2 className="text-lg font-black text-zinc-900 uppercase tracking-wider">{selectedBuyer.business_name || "Buyer Profile"}</h2>
                  <div className="flex gap-2 items-center mt-1 text-[11px] text-zinc-500 font-semibold">
                    <span>{selectedBuyer.contact_name}</span>
                    <span>•</span>
                    <span className="font-mono">{selectedBuyer.phone}</span>
                  </div>
                </div>
                <button
                  onClick={() => setDrawerOpen(false)}
                  className="p-1.5 rounded bg-zinc-50 border border-zinc-200 text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 transition-all cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>

              {/* Drawer Body - Scrollable content */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                
                {/* Profile card details */}
                <div className="p-4 rounded border border-zinc-100 bg-zinc-50/50 space-y-3">
                  <h4 className="text-[9px] font-black text-zinc-500 uppercase tracking-widest border-b border-zinc-200/60 pb-1.5">Business Registry</h4>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-zinc-400 font-semibold text-[10px]">Location</span>
                      <p className="text-zinc-850 mt-0.5 font-medium">{selectedBuyer.location || "N/A"}</p>
                    </div>
                    <div>
                      <span className="text-zinc-400 font-semibold text-[10px]">Sector Type</span>
                      <p className="text-zinc-850 mt-0.5 font-medium">{selectedBuyer.industry_type || "N/A"}</p>
                    </div>
                    <div>
                      <span className="text-zinc-400 font-semibold text-[10px]">Join Date</span>
                      <p className="text-zinc-855 mt-0.5 font-medium">{formatDate(selectedBuyer.created_at)}</p>
                    </div>
                    <div>
                      <span className="text-zinc-400 font-semibold text-[10px]">CRM Status</span>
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
                  <h4 className="text-[9px] font-black text-zinc-500 uppercase tracking-widest border-b border-zinc-100 pb-1.5">
                    Sourced Inquiries ({buyerInquiries.length})
                  </h4>
                  {buyerInquiries.length === 0 ? (
                    <div className="p-6 text-center border border-dashed border-zinc-200 rounded text-xs text-zinc-400 font-semibold">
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
                          className="p-3 rounded border border-zinc-100 bg-zinc-50/50 hover:bg-zinc-100/60 cursor-pointer transition-all flex justify-between items-center"
                        >
                          <div>
                            <span className="font-mono text-xs font-bold text-zinc-900">{inq.short_code}</span>
                            <p className="text-[10px] text-zinc-500 mt-0.5">{inq.product_name} • Qty: {inq.quantity}</p>
                          </div>
                          <div className="flex gap-2 items-center">
                            <StatusBadge status={inq.status} className="scale-75" />
                            <ArrowRight size={11} className="text-zinc-400" />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* WhatsApp Chat Logs Timeline */}
                <div className="space-y-3">
                  <h4 className="text-[9px] font-black text-zinc-500 uppercase tracking-widest border-b border-zinc-100 pb-1.5 flex items-center justify-between">
                    <span>WhatsApp Chat logs</span>
                    {loadingChat && <RefreshCw size={10} className="animate-spin text-zinc-900" />}
                  </h4>

                  {loadingChat ? (
                    <div className="py-8 text-center text-xs text-zinc-400 font-semibold">Loading history...</div>
                  ) : chatHistory.length === 0 ? (
                    <div className="p-6 text-center border border-dashed border-zinc-200 rounded text-xs text-zinc-400 font-semibold">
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
                                ? "bg-zinc-100 border-zinc-200 text-zinc-800 self-start" 
                                : "bg-orange-50 border border-orange-100 text-[#ea580c] self-end ml-auto"
                            }`}
                          >
                            <div className="flex justify-between items-center gap-4 text-[8px] text-zinc-450 mb-1 font-bold">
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
              <div className="p-4 border-t border-zinc-100 bg-zinc-50/50 flex gap-2">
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
                  className="flex-1 border border-zinc-200 bg-white"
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
