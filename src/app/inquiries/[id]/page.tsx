"use client"

import { useEffect, useState, use } from "react"
import { useRouter } from "next/navigation"
import dynamic from "next/dynamic"
import { motion, AnimatePresence } from "framer-motion"
import { 
  ArrowLeft, 
  RefreshCw, 
  MapPin, 
  Clock, 
  Send, 
  Users, 
  Settings, 
  Check, 
  AlertTriangle,
  Play, 
  Save, 
  Plus, 
  Trash2, 
  MessageSquare, 
  Briefcase, 
  ChevronRight,
  Sparkles,
  Inbox,
  AlertCircle,
  Search
} from "lucide-react"
import { toast } from "sonner"
import { api, InquiryDetail, Supplier, Quote } from "@/lib/api"
import StatusBadge from "@/components/status-badge"
import ConfirmDialog from "@/components/confirm-dialog"
import PageTransition from "@/components/page-transition"
import { cn, formatDate } from "@/lib/utils"

const InquiryRoutingGraph = dynamic(() => import("@/components/inquiry-routing-graph"), { ssr: false })

// Shadcn UI Components
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select"

function normalizeProduct(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter(Boolean)
    .map(token => token.length > 3 && token.endsWith("s") && !token.endsWith("ss") ? token.slice(0, -1) : token)
}

function distanceKm(start: { latitude: number; longitude: number }, end: { latitude: number; longitude: number }) {
  const radians = (degrees: number) => degrees * Math.PI / 180
  const latitudeDelta = radians(end.latitude - start.latitude)
  const longitudeDelta = radians(end.longitude - start.longitude)
  const a = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(radians(start.latitude)) * Math.cos(radians(end.latitude)) * Math.sin(longitudeDelta / 2) ** 2
  return 6371 * 2 * Math.asin(Math.sqrt(a))
}

function routeDeliveryLabel(status: string, deliveryStatus?: string | null) {
  if (status === "sent" && deliveryStatus === "read") return "WhatsApp read"
  if (status === "sent" && deliveryStatus === "delivered") return "WhatsApp delivered"
  if (status === "sent" && deliveryStatus === "accepted_by_whatsapp") return "WhatsApp accepted"
  const labels: Record<string, string> = {
    queued: "WhatsApp queued",
    sent: "WhatsApp sent",
    failed: "WhatsApp failed · app active",
    replied: "Supplier replied",
    declined: "Supplier passed",
    no_response: "No response",
    expired: "Expired",
  }
  return labels[status] || status
}

export default function InquiryDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter()
  const resolvedParams = use(params)
  const id = resolvedParams.id

  const [detail, setDetail] = useState<InquiryDetail | null>(null)
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  
  // Loading states
  const [loadingDetail, setLoadingDetail] = useState(true)
  const [submittingFields, setSubmittingFields] = useState(false)
  const [routingSuppliers, setRoutingSuppliers] = useState(false)
  const [sendingSummary, setSendingSummary] = useState(false)
  const [closingInquiry, setClosingInquiry] = useState(false)
  const [retryingParsing, setRetryingParsing] = useState(false)
  const [loadingSuppliers, setLoadingSuppliers] = useState(false)

  // Filters for matching suppliers
  const [supplierSearch, setSupplierSearch] = useState("")
  const [supplierCategoryFilter, setSupplierCategoryFilter] = useState("")
  const [supplierLocationFilter, setSupplierLocationFilter] = useState("")

  // Form states
  const [structuredJsonText, setStructuredJsonText] = useState("")
  const [missingFieldsInput, setMissingFieldsInput] = useState("")
  const [inquiryStatus, setInquiryStatus] = useState("")
  const [inquiryUrgency, setInquiryUrgency] = useState("")
  const [selectedSuppliers, setSelectedSuppliers] = useState<string[]>([])

  // Modal / Confirm Dialog states
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean
    title: string
    description: string
    confirmText?: string
    cancelText?: string
    type: "info" | "warning" | "danger"
    action: () => Promise<void>
  }>({
    isOpen: false,
    title: "",
    description: "",
    type: "info",
    action: async () => {}
  })

  // Edit Quote modal states
  const [editingQuote, setEditingQuote] = useState<InquiryDetail["quotes"][number] | null>(null)
  const [quotePrice, setQuotePrice] = useState("")
  const [quoteAvailability, setQuoteAvailability] = useState("")
  const [quoteDeliveryTime, setQuoteDeliveryTime] = useState("")
  const [quoteNotes, setQuoteNotes] = useState("")
  const [quoteParseStatus, setQuoteParseStatus] = useState("")

  // Clarify Quote modal states
  const [clarifyingQuote, setClarifyingQuote] = useState<InquiryDetail["quotes"][number] | null>(null)
  const [clarificationMessage, setClarificationMessage] = useState("")
  const [sendingClarification, setSendingClarification] = useState(false)

  const loadDetail = async () => {
    try {
      setLoadingDetail(true)
      const data = await api.getInquiryDetail(id)
      setDetail(data)
      
      // Initialize edit fields
      setStructuredJsonText(JSON.stringify(data.inquiry.structured_json || {}, null, 2))
      setMissingFieldsInput((data.inquiry.missing_fields || []).join(", "))
      setInquiryStatus(data.inquiry.status)
      setInquiryUrgency(data.inquiry.urgency)
      
      // Default matching category filter to current inquiry category
      const currentCategory = data.inquiry.metadata_json?.product_category || 
                              data.inquiry.structured_json?.product_category || ""
      setSupplierCategoryFilter(currentCategory)
    } catch (err: any) {
      toast.error(err.message || "Failed to load inquiry details")
    } finally {
      setLoadingDetail(false)
    }
  }

  const loadSuppliers = async () => {
    try {
      setLoadingSuppliers(true)
      const data = await api.getSuppliers()
      setSuppliers(data)
    } catch (err: any) {
      toast.error("Failed to load matching suppliers list")
    } finally {
      setLoadingSuppliers(false)
    }
  }

  useEffect(() => {
    loadDetail()
    loadSuppliers()
  }, [id])

  // Save changes to specs editor
  const handleSaveFields = async () => {
    try {
      setSubmittingFields(true)
      let parsedJson = {}
      try {
        parsedJson = JSON.parse(structuredJsonText)
      } catch {
        toast.error("Invalid JSON format in Specs Editor")
        setSubmittingFields(false)
        return
      }

      const missingFieldsArray = missingFieldsInput
        .split(",")
        .map(f => f.trim())
        .filter(f => f.length > 0)

      await api.updateInquiryFields(id, {
        structured_json: parsedJson,
        missing_fields: missingFieldsArray,
        status: inquiryStatus
      })
      toast.success("Inquiry fields saved successfully")
      loadDetail()
    } catch (err: any) {
      toast.error(err.message || "Failed to save inquiry fields")
    } finally {
      setSubmittingFields(false)
    }
  }

  // Retry parsing with AI Agent
  const handleRetryParsing = async () => {
    try {
      setRetryingParsing(true)
      await api.retryParsing(id)
      toast.success("AI Agent successfully re-parsed the message!")
      loadDetail()
    } catch (err: any) {
      toast.error(err.message || "AI parsing retry failed")
    } finally {
      setRetryingParsing(false)
    }
  }

  // Route inquiry to selected suppliers
  const handleRouteSelectedSuppliers = async () => {
    if (selectedSuppliers.length === 0) {
      toast.error("Please select at least one supplier to route to")
      return
    }

    setConfirmDialog({
      isOpen: true,
      title: "Route Inquiry",
      description: `Are you sure you want to route this inquiry to the ${selectedSuppliers.length} selected supplier(s)? They will receive WhatsApp interactive messages.`,
      confirmText: "Route Suppliers",
      type: "info",
      action: async () => {
        try {
          setRoutingSuppliers(true)
          const res = await api.routeSuppliers(id, selectedSuppliers)
          toast.success(res.message || "Inquiry routed to suppliers successfully!")
          setSelectedSuppliers([])
          loadDetail()
        } catch (err: any) {
          toast.error(err.message || "Failed to route suppliers")
        } finally {
          setRoutingSuppliers(false)
        }
      }
    })
  }

  // Send summary quotes to buyer
  const handleSendSummaryToBuyer = async () => {
    setConfirmDialog({
      isOpen: true,
      title: "Send Quote Summary",
      description: "Are you sure you want to compile quotes and send the comparison summary to the buyer's WhatsApp?",
      confirmText: "Send Summary",
      type: "info",
      action: async () => {
        try {
          setSendingSummary(true)
          const res = await api.sendSummary(id)
          toast.success(res.message || "Summary quote successfully sent to buyer!")
          loadDetail()
        } catch (err: any) {
          toast.error(err.message || "Failed to send summary to buyer")
        } finally {
          setSendingSummary(false)
        }
      }
    })
  }

  // Close inquiry manually
  const handleCloseInquiry = async () => {
    setConfirmDialog({
      isOpen: true,
      title: "Close Inquiry",
      description: "Are you sure you want to close this inquiry? Active workflows will stop, and status will set to Closed.",
      confirmText: "Close Inquiry",
      type: "warning",
      action: async () => {
        try {
          setClosingInquiry(true)
          await api.closeInquiry(id)
          toast.success("Inquiry closed successfully")
          loadDetail()
        } catch (err: any) {
          toast.error(err.message || "Failed to close inquiry")
        } finally {
          setClosingInquiry(false)
        }
      }
    })
  }

  // Edit Quote submission
  const handleSaveQuoteEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingQuote) return
    try {
      const priceNum = parseFloat(quotePrice)
      if (isNaN(priceNum)) {
        toast.error("Please enter a valid numeric price")
        return
      }

      await api.updateQuote(editingQuote.quote_id, {
        price: priceNum,
        availability: quoteAvailability,
        delivery_time: quoteDeliveryTime,
        notes: quoteNotes || null,
        parse_status: quoteParseStatus
      })

      toast.success("Supplier quote updated")
      setEditingQuote(null)
      loadDetail()
    } catch (err: any) {
      toast.error(err.message || "Failed to update quote")
    }
  }

  // Submit quote clarification
  const handleSendClarification = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!clarifyingQuote || !clarificationMessage.trim()) return
    try {
      setSendingClarification(true)
      await api.askQuoteClarification(clarifyingQuote.quote_id, clarificationMessage.trim())
      toast.success("Clarification request sent to supplier's WhatsApp!")
      setClarifyingQuote(null)
      setClarificationMessage("")
      loadDetail()
    } catch (err: any) {
      toast.error(err.message || "Failed to send clarification request")
    } finally {
      setSendingClarification(false)
    }
  }

  // Manual routing follows the same product and GPS eligibility rules as automation.
  const inquiryGps = detail?.inquiry.metadata_json?.gps
  const filteredSuppliers = suppliers.filter(s => {
    const searchTokens = normalizeProduct(supplierSearch)
    const searchableProducts = s.products.map(product => normalizeProduct(product))
    const matchesSearch = searchTokens.length === 0
      || s.shop_name.toLowerCase().includes(supplierSearch.toLowerCase())
      || searchableProducts.some(productTokens => searchTokens.every(token => productTokens.includes(token)))
    const matchesCategory = searchTokens.length > 0 || !supplierCategoryFilter ||
      s.categories.some(c => c.toLowerCase().includes(supplierCategoryFilter.toLowerCase()))
    const matchesLocation = !supplierLocationFilter ||
      (s.location || "").toLowerCase().includes(supplierLocationFilter.toLowerCase())
    const withinServiceRadius = Boolean(
      inquiryGps?.latitude != null
      && inquiryGps?.longitude != null
      && s.gps?.latitude != null
      && s.gps?.longitude != null
      && distanceKm(inquiryGps, s.gps) <= (s.service_radius_km || 50),
    )
    return matchesSearch && matchesCategory && matchesLocation && withinServiceRadius
  })

  // Select / deselect suppliers
  const toggleSelectSupplier = (suppId: string) => {
    if (selectedSuppliers.includes(suppId)) {
      setSelectedSuppliers(selectedSuppliers.filter(id => id !== suppId))
    } else {
      setSelectedSuppliers([...selectedSuppliers, suppId])
    }
  }

  if (loadingDetail) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[65vh]">
        <div className="flex flex-col items-center gap-4">
          <RefreshCw className="w-8 h-8 text-[#f97316] animate-spin" />
          <p className="text-xs text-zinc-500 font-black tracking-widest uppercase">Loading inquiry context...</p>
        </div>
      </div>
    )
  }

  if (!detail) {
    return (
      <div className="p-12 text-center bg-white border border-zinc-200 rounded-lg shadow-sm">
        <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
        <h3 className="text-lg font-black text-zinc-900 uppercase tracking-wider">Inquiry Not Found</h3>
        <p className="text-zinc-500 text-xs mt-1 font-semibold">Check the URL or return to dashboard.</p>
        <Button onClick={() => router.push("/")} className="mt-4">
          Dashboard
        </Button>
      </div>
    )
  }

  const { inquiry, buyer, routed_suppliers, quotes, message_logs } = detail

  return (
    <PageTransition>
      {/* Header breadcrumb & actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-4">
          <Button
            variant="outline"
            size="icon"
            onClick={() => router.back()}
            className="h-9 w-9 rounded-lg"
          >
            <ArrowLeft size={16} />
          </Button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-black text-foreground uppercase tracking-wider">{inquiry.short_code}</h1>
              <StatusBadge status={inquiry.status} />
              <Badge variant={inquiry.urgency === "high" ? "destructive" : inquiry.urgency === "medium" ? "orange" : "zinc"}>
                {inquiry.urgency} Urgency
              </Badge>
            </div>
            <p className="text-muted-foreground text-xs mt-1.5 font-bold uppercase tracking-wider">Buyer: <span className="text-foreground">{buyer.business_name}</span> ({buyer.name}) • Created on {formatDate(inquiry.created_at)}</p>
          </div>
        </div>

        {/* Primary flow buttons */}
        <div className="flex items-center gap-2">
          {inquiry.status === "human_review" && (
            <Button
              onClick={handleRetryParsing}
              disabled={retryingParsing}
              variant="outline"
              className="text-[#ea580c] hover:bg-zinc-900 hover:text-[#ea580c] font-black"
            >
              <Sparkles size={12} className={retryingParsing ? "animate-pulse" : ""} />
              <span>{retryingParsing ? "AI Agent Parsing..." : "Retry AI Parsing"}</span>
            </Button>
          )}
          
          <Button
            onClick={handleSendSummaryToBuyer}
            disabled={sendingSummary || quotes.length === 0}
            variant="orange"
          >
            <Send size={12} />
            <span>Send Summary to Buyer</span>
          </Button>
          
          {inquiry.status !== "closed" && (
            <Button
              onClick={handleCloseInquiry}
              disabled={closingInquiry}
              variant="outline"
              className="hover:bg-red-950/20 hover:text-red-400 hover:border-red-500/30"
            >
              <span>Close Inquiry</span>
            </Button>
          )}
        </div>
      </div>

      {/* Explain the authoritative product, location, and supplier decision path. */}
      <Card className="glass-panel border-white/5 mb-6">
        <CardHeader className="pb-3 pt-6 px-6">
          <CardTitle className="text-xs font-black text-muted-foreground uppercase tracking-wider">Routing explanation</CardTitle>
          <p className="text-xs text-muted-foreground">Trace the captured specifications and buyer location into the exact supplier variant and any quote received.</p>
        </CardHeader>
        <CardContent className="px-6 pb-6">
          <InquiryRoutingGraph inquiry={inquiry} routedSuppliers={routed_suppliers} quotes={quotes} />
        </CardContent>
      </Card>

      {/* Grid workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Inquiry Details, Spec Editor, Raw Message */}
        <div className="lg:col-span-6 space-y-6">
          
          {/* Raw Message Card */}
          <Card className="glass-panel border-white/5">
            <CardHeader className="pb-3 pt-6 px-6">
              <CardTitle className="text-xs font-black text-muted-foreground uppercase tracking-wider">Raw WhatsApp Inquiry</CardTitle>
            </CardHeader>
            <CardContent className="px-6 pb-6">
              <div className="p-4 rounded-xl bg-zinc-950/40 border border-border/80 font-mono text-sm text-zinc-100 whitespace-pre-wrap leading-relaxed">
                {inquiry.raw_message}
              </div>
              {inquiry.metadata_json?.review_reason && (
                <div className="mt-4 flex gap-2 p-3 bg-red-950/20 border border-red-500/30 rounded-xl text-xs text-red-400 font-medium">
                  <AlertTriangle size={16} className="shrink-0 text-red-500" />
                  <div>
                    <span className="font-extrabold text-red-350">Review Reason:</span> {inquiry.metadata_json.review_reason}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* AI Extraction Specs Editor */}
          <Card className="glass-panel border-white/5">
            <CardHeader className="pb-3 pt-6 px-6">
              <div className="flex flex-col gap-2">
                <div className="flex justify-between items-center">
                  <CardTitle className="text-xs font-black text-muted-foreground uppercase tracking-wider">AI Structured specifications</CardTitle>
                  <span className="text-[10px] font-black text-primary uppercase tracking-wider bg-primary/10 px-2 py-0.5 rounded border border-primary/20">
                    Confidence: {typeof inquiry.metadata_json?.extraction_confidence === "number" ? `${(inquiry.metadata_json.extraction_confidence * 100).toFixed(0)}%` : "Not available"}
                  </span>
                </div>
                <div className="w-full bg-zinc-950 h-1.5 rounded-full overflow-hidden border border-border/50">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${typeof inquiry.metadata_json?.extraction_confidence === "number" ? inquiry.metadata_json.extraction_confidence * 100 : 0}%` }}
                    transition={{ duration: 0.8, ease: "easeOut" }}
                    className="h-full bg-gradient-to-r from-orange-400 to-[#f97316]"
                  />
                </div>
              </div>
            </CardHeader>

            <CardContent className="px-6 pb-6 space-y-4">
              {/* Status input */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1 flex flex-col justify-end">
                  <label className="text-[9px] font-black text-muted-foreground uppercase tracking-wider mb-1">State status</label>
                  <Select
                    value={inquiryStatus}
                    onValueChange={setInquiryStatus}
                  >
                    <SelectTrigger className="w-full glass-input">
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent className="bg-zinc-900 border-border text-foreground">
                      <SelectItem value="received">Received</SelectItem>
                      <SelectItem value="clarifying_specs">Clarifying Specs</SelectItem>
                      <SelectItem value="ready_to_route">Ready to Route</SelectItem>
                      <SelectItem value="waiting_for_quotes">Waiting for Quotes</SelectItem>
                      <SelectItem value="routed_to_suppliers">Routed to Suppliers</SelectItem>
                      <SelectItem value="buyer_reviewing">Buyer Reviewing</SelectItem>
                      <SelectItem value="closed">Closed</SelectItem>
                      <SelectItem value="cancelled">Cancelled</SelectItem>
                      <SelectItem value="expired">Expired</SelectItem>
                      <SelectItem value="human_review">Human Review</SelectItem>
                      <SelectItem value="quote_incomplete">Quote Incomplete</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Missing Fields (comma separated)</label>
                  <Input
                    type="text"
                    value={missingFieldsInput}
                    onChange={(e) => setMissingFieldsInput(e.target.value)}
                    placeholder="e.g. thread_pitch, grade"
                    className="glass-input h-9"
                  />
                </div>
              </div>

              {/* JSON Spec Editor Code Terminal */}
              <div className="space-y-1">
                <label className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Specification specs (JSON)</label>
                <div className="rounded-lg overflow-hidden border border-zinc-800 shadow-md">
                  {/* Terminal Header */}
                  <div className="bg-zinc-900 px-4 py-2 flex items-center justify-between border-b border-zinc-850 select-none">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-red-500" />
                      <span className="w-2 h-2 rounded-full bg-yellow-500" />
                      <span className="w-2 h-2 rounded-full bg-green-500" />
                    </div>
                    <span className="font-mono text-[9px] font-bold text-zinc-400">specifications.json</span>
                    <span className="text-[8px] font-black text-[#f97316] uppercase tracking-wider">JSON Mode</span>
                  </div>
                  <textarea
                    value={structuredJsonText}
                    onChange={(e) => setStructuredJsonText(e.target.value)}
                    rows={10}
                    className="w-full p-4 bg-zinc-950 text-zinc-100 font-mono text-xs focus:outline-none resize-y border-0 leading-relaxed"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  onClick={handleSaveFields}
                  disabled={submittingFields}
                  variant="orange"
                >
                  <Save size={14} />
                  <span>{submittingFields ? "Saving Fields..." : "Save Fields"}</span>
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Conversation History Terminal */}
          <Card className="glass-panel border-white/5">
            <CardHeader className="pb-3 pt-6 px-6 border-b border-border">
              <div className="flex items-center justify-between">
                <CardTitle className="text-xs font-black text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                  <MessageSquare className="text-[#f97316]" size={14} />
                  WhatsApp Sourcing Thread
                </CardTitle>
                <Badge variant="outline" className="text-[9px] font-black uppercase tracking-wider border-border">
                  {message_logs.length} Messages
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="p-6 space-y-4 max-h-[350px] overflow-y-auto bg-zinc-950/40 bg-dot-matrix bg-[size:16px_16px] opacity-95">
                {message_logs.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-muted-foreground text-xs">
                    <Inbox className="w-8 h-8 text-zinc-700 mb-2" />
                    <span>No message logs logged for this inquiry.</span>
                  </div>
                ) : (
                  message_logs.map((log) => {
                    const isIncoming = log.direction === "incoming";
                    
                    return (
                      <div 
                        key={log.id} 
                        className={cn(
                          "flex flex-col max-w-[80%] rounded-2xl px-4 py-3 text-xs shadow-sm relative group transition-all",
                          isIncoming 
                            ? "bg-zinc-900/60 border border-border text-foreground self-start rounded-tl-none mr-auto" 
                            : "bg-zinc-800/60 border border-border text-foreground self-end rounded-tr-none ml-auto"
                        )}
                      >
                        <div className="flex justify-between items-center gap-6 text-[8px] mb-1.5 select-none opacity-60">
                          <span className={cn("uppercase tracking-widest font-black", isIncoming ? "text-[#f97316]" : "text-zinc-400")}>
                            {log.role}
                          </span>
                          <span className="font-mono">{formatDate(log.created_at)}</span>
                        </div>
                        <p className="leading-relaxed break-words whitespace-pre-wrap font-medium">{log.text}</p>
                        
                        {!isIncoming && (
                          <div className="absolute -bottom-1 -right-1.5 bg-zinc-900 rounded-full p-0.5 border border-zinc-850 flex items-center justify-center">
                            <Check size={8} className="text-[#f97316]" />
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </CardContent>
          </Card>
        </div>        {/* RIGHT COLUMN: Matching Suppliers list, Routing supplier triggers, quotes */}
        <div className="lg:col-span-6 space-y-6">
          
          {/* Quotes Received List */}
          <Card className="glass-panel border-white/5">
            <CardHeader className="pb-3 pt-6 px-6">
              <CardTitle className="text-xs font-black text-muted-foreground uppercase tracking-wider">Quotes Received ({quotes.length})</CardTitle>
            </CardHeader>
            <CardContent className="px-6 pb-6 space-y-4">
              {quotes.length === 0 ? (
                <div className="p-8 text-center bg-zinc-950/40 border border-dashed border-border rounded-xl text-muted-foreground text-sm">
                  <Inbox className="w-8 h-8 text-zinc-700 mx-auto mb-2" />
                  <span>No quotes received yet</span>
                </div>
              ) : (
                quotes.map((quote) => (
                  <div key={quote.quote_id} className="p-4 rounded-xl border border-border bg-zinc-900/40">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-extrabold text-foreground text-sm">{quote.supplier_name}</h4>
                        <p className="text-[10px] text-muted-foreground mt-0.5">{formatDate(quote.created_at)}</p>
                      </div>
                      <div className="text-right">
                        <span className="text-lg font-extrabold text-foreground">
                          {quote.price !== null ? `₹${quote.price}` : "N/A"}
                        </span>
                        <p className="text-[10px] text-muted-foreground mt-0.5 font-medium">per {quote.unit || "unit"}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 mt-3 text-xs bg-zinc-950/40 p-2.5 rounded-lg border border-border">
                      <div>
                        <span className="text-muted-foreground font-black uppercase tracking-wider text-[9px]">Availability</span>
                        <p className="text-foreground font-extrabold mt-0.5">{quote.availability || "Unknown"}</p>
                      </div>
                      <div>
                        <span className="text-muted-foreground font-black uppercase tracking-wider text-[9px]">Delivery Time</span>
                        <p className="text-foreground font-extrabold mt-0.5">{quote.delivery_time || "Unknown"}</p>
                      </div>
                    </div>

                    {quote.notes && (
                      <p className="text-xs text-muted-foreground mt-2 bg-zinc-950/60 p-2 rounded border border-border italic">
                        &ldquo;{quote.notes}&rdquo;
                      </p>
                    )}

                    {/* Clarification prompt indicator */}
                    {quote.parse_status === "needs_clarification" && (
                      <div className="mt-2 text-[10px] font-black uppercase text-primary flex items-center gap-1.5 p-1.5 bg-primary/10 border border-primary/20 rounded">
                        <AlertTriangle size={12} />
                        <span>Needs Clarification / Pending Reply</span>
                      </div>
                    )}

                    <div className="flex justify-end gap-2 mt-3.5 border-t border-border pt-3">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setClarifyingQuote(quote)
                          setClarificationMessage("")
                        }}
                      >
                        Ask Clarification
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => {
                          setEditingQuote(quote)
                          setQuotePrice(String(quote.price || ""))
                          setQuoteAvailability(quote.availability || "")
                          setQuoteDeliveryTime(quote.delivery_time || "")
                          setQuoteNotes(quote.notes || "")
                          setQuoteParseStatus(quote.parse_status)
                        }}
                      >
                        Edit Quote Specs
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Supplier Routing Panel */}
          <Card className="glass-panel border-white/5">
            <CardHeader className="pb-3 pt-6 px-6 border-b border-border">
              <div className="flex items-center justify-between">
                <CardTitle className="text-xs font-black text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                  <Users className="text-[#f97316]" size={14} />
                  Match & Route Suppliers
                </CardTitle>
                <Badge variant="orange" className="text-[9px] font-black uppercase tracking-wider">
                  {filteredSuppliers.length} Matches
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="px-6 py-6">
              {/* Filter matching suppliers */}
              <div className="space-y-3 mb-5">
                <div className="relative">
                  <Search size={14} className="absolute left-3 inset-y-0 my-auto text-muted-foreground z-10" />
                  <Input
                    type="text"
                    placeholder="Quick search matching suppliers..."
                    value={supplierSearch}
                    onChange={(e) => setSupplierSearch(e.target.value)}
                    className="pl-9 glass-input"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Input
                    type="text"
                    placeholder="Category: e.g. fasteners"
                    value={supplierCategoryFilter}
                    onChange={(e) => setSupplierCategoryFilter(e.target.value)}
                    className="glass-input h-9"
                  />
                  <Input
                    type="text"
                    placeholder="Location served"
                    value={supplierLocationFilter}
                    onChange={(e) => setSupplierLocationFilter(e.target.value)}
                    className="glass-input h-9"
                  />
                </div>
              </div>

              {/* List of matching suppliers (gorgeous cards) */}
              <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1 border-b border-border pb-5">
                {loadingSuppliers ? (
                  <div className="py-8 flex justify-center"><RefreshCw className="animate-spin text-primary" size={18} /></div>
                ) : filteredSuppliers.length === 0 ? (
                  <div className="py-8 text-center text-xs text-muted-foreground font-bold uppercase tracking-wider">No matching suppliers found.</div>
                ) : (
                  filteredSuppliers.map((supp) => {
                    const alreadyRouted = routed_suppliers.find(r => r.supplier_id === supp.id)
                    const isChecked = selectedSuppliers.includes(supp.id)
                    
                    return (
                      <div 
                        key={supp.id} 
                        onClick={() => toggleSelectSupplier(supp.id)}
                        className={cn(
                          "p-3.5 rounded-xl border cursor-pointer flex items-center justify-between transition-all duration-200 hover-lift select-none",
                          isChecked 
                            ? "border-primary/50 bg-primary/10" 
                            : "border-border bg-zinc-900/40 hover:bg-zinc-900/80"
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <div className={cn(
                            "w-4.5 h-4.5 rounded-md border flex items-center justify-center transition-all duration-150",
                            isChecked ? "bg-primary border-primary text-white shadow-sm shadow-[#f97316]/30" : "border-border bg-zinc-950"
                          )}>
                            {isChecked && <Check size={11} className="stroke-[3]" />}
                          </div>
                          <div>
                            <div className="font-extrabold text-foreground text-xs">{supp.shop_name}</div>
                            <div className="text-[10px] text-muted-foreground mt-0.5 font-bold uppercase tracking-wider flex items-center gap-1.5">
                              <span>{supp.location}</span>
                              <span className="text-border">•</span>
                              <span className="text-[#f97316]">{inquiryGps && supp.gps ? `${distanceKm(inquiryGps, supp.gps).toFixed(1)} km` : "GPS unavailable"}</span>
                            </div>
                          </div>
                        </div>

                        {alreadyRouted ? (
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-[8px] font-black uppercase tracking-widest",
                              alreadyRouted.status === "failed"
                                ? "border-red-500/40 text-red-400"
                                : alreadyRouted.status === "sent"
                                  ? "border-emerald-500/40 text-emerald-400"
                                  : "border-border text-muted-foreground",
                            )}
                            title={alreadyRouted.last_error || undefined}
                          >
                            {routeDeliveryLabel(alreadyRouted.status, alreadyRouted.delivery_status)}
                          </Badge>
                        ) : (
                          <Badge variant="orange" className="text-[8px] font-black uppercase tracking-widest">
                            Available
                          </Badge>
                        )}
                      </div>
                    )
                  })
                )}
              </div>

              <div className="flex justify-between items-center mt-5">
                <span className="text-[10px] text-muted-foreground font-black uppercase tracking-wider bg-zinc-950/60 px-2.5 py-1 rounded-md border border-border">
                  {selectedSuppliers.length} selected
                </span>
                <Button
                  onClick={handleRouteSelectedSuppliers}
                  disabled={routingSuppliers || selectedSuppliers.length === 0}
                  variant="orange"
                  className="shadow-sm shadow-[#f97316]/20 font-black uppercase text-[10px] tracking-wider"
                >
                  <Play size={11} className="fill-current" />
                  <span>Route selected</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Confirmation Dialog */}
      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        description={confirmDialog.description}
        confirmText={confirmDialog.confirmText}
        cancelText={confirmDialog.cancelText}
        type={confirmDialog.type}
        onConfirm={async () => {
          setConfirmDialog(prev => ({ ...prev, isOpen: false }))
          await confirmDialog.action()
        }}
        onCancel={() => setConfirmDialog(prev => ({ ...prev, isOpen: false }))}
      />

      {/* Quote Edit specs Dialog */}
      <Dialog open={!!editingQuote} onOpenChange={(open) => { if (!open) setEditingQuote(null) }}>
        <DialogContent className="max-w-lg bg-zinc-950 border-border text-foreground">
          <DialogHeader>
            <DialogTitle className="text-foreground">Edit Quote Specs — {editingQuote?.supplier_name}</DialogTitle>
            <DialogDescription className="text-muted-foreground">
              Modify pricing, availability, and delivery specifications for this quote.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveQuoteEdit} className="space-y-4 pt-2">
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Price (INR)</label>
                <Input
                  type="text"
                  value={quotePrice}
                  onChange={(e) => setQuotePrice(e.target.value)}
                  required
                  className="glass-input h-9"
                />
              </div>

              <div className="space-y-1 flex flex-col justify-end">
                <label className="text-[9px] font-black text-muted-foreground uppercase tracking-wider mb-1">Parse status</label>
                <Select
                  value={quoteParseStatus}
                  onValueChange={setQuoteParseStatus}
                >
                  <SelectTrigger className="w-full glass-input">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-900 border-border text-foreground">
                    <SelectItem value="valid">Valid Quote</SelectItem>
                    <SelectItem value="invalid">Invalid Quote</SelectItem>
                    <SelectItem value="needs_clarification">Needs Clarification</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Availability</label>
                <Input
                  type="text"
                  value={quoteAvailability}
                  onChange={(e) => setQuoteAvailability(e.target.value)}
                  placeholder="e.g. Ready stock, 2 days"
                  className="glass-input h-9"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Delivery time</label>
                <Input
                  type="text"
                  value={quoteDeliveryTime}
                  onChange={(e) => setQuoteDeliveryTime(e.target.value)}
                  placeholder="e.g. 24 hours, Next day"
                  className="glass-input h-9"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Quote Notes</label>
              <textarea
                value={quoteNotes}
                onChange={(e) => setQuoteNotes(e.target.value)}
                rows={3}
                className="w-full p-3 rounded-lg glass-input text-xs focus:outline-none"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingQuote(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="orange"
              >
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Clarification prompt Dialog */}
      <Dialog open={!!clarifyingQuote} onOpenChange={(open) => { if (!open) setClarifyingQuote(null) }}>
        <DialogContent className="max-w-lg bg-zinc-950 border-border text-foreground">
          <DialogHeader>
            <DialogTitle className="text-foreground">Request Clarification — {clarifyingQuote?.supplier_name}</DialogTitle>
            <DialogDescription className="text-muted-foreground">
              Write a message to request specifications clarification from the supplier on WhatsApp.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSendClarification} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <label className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Clarification Message (WhatsApp Outbound)</label>
              <textarea
                value={clarificationMessage}
                onChange={(e) => setClarificationMessage(e.target.value)}
                placeholder="e.g. Please clarify what grade is in stock, or confirm price including GST."
                rows={4}
                className="w-full p-3 rounded-lg glass-input text-xs focus:outline-none"
                required
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setClarifyingQuote(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="orange"
                disabled={sendingClarification}
              >
                {sendingClarification ? "Sending Message..." : "Send Outbound WhatsApp"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

    </PageTransition>
  )
}
