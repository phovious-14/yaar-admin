"use client"

import { useEffect, useState, use } from "react"
import { useRouter } from "next/navigation"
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
import { formatDate } from "@/lib/utils"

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

  // Filter matching suppliers list locally
  const filteredSuppliers = suppliers.filter(s => {
    const matchesSearch = s.shop_name.toLowerCase().includes(supplierSearch.toLowerCase()) ||
                          s.products.some(p => p.toLowerCase().includes(supplierSearch.toLowerCase()))
    const matchesCategory = !supplierCategoryFilter || 
                            s.categories.some(c => c.toLowerCase().includes(supplierCategoryFilter.toLowerCase()))
    const matchesLocation = !supplierLocationFilter || 
                            s.location.toLowerCase().includes(supplierLocationFilter.toLowerCase())
    return matchesSearch && matchesCategory && matchesLocation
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
              <h1 className="text-2xl font-black text-zinc-900 uppercase tracking-wider">{inquiry.short_code}</h1>
              <StatusBadge status={inquiry.status} />
              <Badge variant={inquiry.urgency === "high" ? "destructive" : inquiry.urgency === "medium" ? "orange" : "zinc"}>
                {inquiry.urgency} Urgency
              </Badge>
            </div>
            <p className="text-zinc-500 text-xs mt-1.5 font-bold uppercase tracking-wider">Buyer: <span className="text-zinc-800">{buyer.business_name}</span> ({buyer.name}) • Created on {formatDate(inquiry.created_at)}</p>
          </div>
        </div>

        {/* Primary flow buttons */}
        <div className="flex items-center gap-2">
          {inquiry.status === "human_review" && (
            <Button
              onClick={handleRetryParsing}
              disabled={retryingParsing}
              variant="outline"
              className="text-[#ea580c] hover:bg-zinc-100 hover:text-[#ea580c] font-black"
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
              className="hover:bg-red-50 hover:text-red-650 hover:border-red-200"
            >
              <span>Close Inquiry</span>
            </Button>
          )}
        </div>
      </div>

      {/* Grid workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Inquiry Details, Spec Editor, Raw Message */}
        <div className="lg:col-span-6 space-y-6">
          
          {/* Raw Message Card */}
          <Card>
            <CardHeader className="pb-3 pt-6 px-6">
              <CardTitle className="text-xs font-black text-zinc-500 uppercase tracking-wider">Raw WhatsApp Inquiry</CardTitle>
            </CardHeader>
            <CardContent className="px-6 pb-6">
              <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 font-mono text-sm text-zinc-850 whitespace-pre-wrap leading-relaxed">
                {inquiry.raw_message}
              </div>
              {inquiry.metadata_json?.review_reason && (
                <div className="mt-4 flex gap-2 p-3 bg-red-50/50 border border-red-200 rounded-xl text-xs text-red-750 font-medium">
                  <AlertTriangle size={16} className="shrink-0 text-red-500" />
                  <div>
                    <span className="font-extrabold text-red-900">Review Reason:</span> {inquiry.metadata_json.review_reason}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* AI Extraction Specs Editor */}
          <Card>
            <CardHeader className="pb-3 pt-6 px-6">
              <div className="flex justify-between items-center">
                <CardTitle className="text-xs font-black text-zinc-500 uppercase tracking-wider">AI Structured specifications</CardTitle>
                <span className="text-[10px] font-bold text-zinc-400">AI Confidence: {(inquiry.metadata_json?.extraction_confidence || 0.8) * 100}%</span>
              </div>
            </CardHeader>

            <CardContent className="px-6 pb-6 space-y-4">
              {/* Status input */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1 flex flex-col justify-end">
                  <label className="text-[9px] font-black text-zinc-500 uppercase tracking-wider mb-1">State status</label>
                  <Select
                    value={inquiryStatus}
                    onValueChange={setInquiryStatus}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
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
                  <label className="text-[9px] font-black text-zinc-500 uppercase tracking-wider">Missing Fields (comma separated)</label>
                  <Input
                    type="text"
                    value={missingFieldsInput}
                    onChange={(e) => setMissingFieldsInput(e.target.value)}
                    placeholder="e.g. thread_pitch, grade"
                  />
                </div>
              </div>

              {/* JSON Spec Editor */}
              <div className="space-y-1">
                <label className="text-[9px] font-black text-zinc-500 uppercase tracking-wider">Specification specs (JSON)</label>
                <textarea
                  value={structuredJsonText}
                  onChange={(e) => setStructuredJsonText(e.target.value)}
                  rows={8}
                  className="w-full p-3 rounded-lg border border-zinc-200 bg-white text-zinc-900 font-mono text-xs focus:border-[#f97316] focus-visible:ring-1 focus-visible:ring-[#f97316] focus:outline-none resize-y"
                />
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  onClick={handleSaveFields}
                  disabled={submittingFields}
                >
                  <Save size={14} />
                  <span>{submittingFields ? "Saving Fields..." : "Save Fields"}</span>
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Conversation logs */}
          <Card>
            <CardHeader className="pb-3 pt-6 px-6">
              <CardTitle className="text-xs font-black text-zinc-500 uppercase tracking-wider">Conversation History</CardTitle>
            </CardHeader>
            <CardContent className="px-6 pb-6">
              <div className="space-y-3 max-h-[350px] overflow-y-auto pr-2">
                {message_logs.length === 0 ? (
                  <p className="text-zinc-500 text-xs text-center py-6">No message logs logged for this inquiry.</p>
                ) : (
                  message_logs.map((log) => {
                    const isIncoming = log.direction === "incoming"
                    return (
                      <div 
                        key={log.id} 
                        className={`flex flex-col max-w-[85%] rounded-2xl p-3.5 text-sm ${
                          isIncoming 
                            ? "bg-zinc-100 border border-zinc-200/60 text-zinc-850 self-start" 
                            : "bg-orange-50 border border-orange-100 text-[#ea580c] self-end ml-auto"
                        }`}
                      >
                        <div className="flex justify-between items-center gap-4 text-[10px] text-zinc-400 mb-1.5 font-medium">
                          <span className="uppercase tracking-wider font-extrabold">{log.role}</span>
                          <span>{formatDate(log.created_at)}</span>
                        </div>
                        <p className="leading-relaxed break-words whitespace-pre-wrap font-medium">{log.text}</p>
                      </div>
                    )
                  })
                )}
              </div>
            </CardContent>
          </Card>

        </div>

        {/* RIGHT COLUMN: Matching Suppliers list, Routing supplier triggers, quotes */}
        <div className="lg:col-span-6 space-y-6">
          
          {/* Quotes Received List */}
          <Card>
            <CardHeader className="pb-3 pt-6 px-6">
              <CardTitle className="text-xs font-black text-zinc-500 uppercase tracking-wider">Quotes Received ({quotes.length})</CardTitle>
            </CardHeader>
            <CardContent className="px-6 pb-6 space-y-4">
              {quotes.length === 0 ? (
                <div className="p-8 text-center bg-zinc-50 border border-dashed border-zinc-200 rounded-xl text-zinc-400 text-sm">
                  <Inbox className="w-8 h-8 text-zinc-300 mx-auto mb-2" />
                  <span>No quotes received yet</span>
                </div>
              ) : (
                quotes.map((quote) => (
                  <div key={quote.quote_id} className="p-4 rounded-xl border border-zinc-200 bg-zinc-50/50">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-extrabold text-zinc-900 text-sm">{quote.supplier_name}</h4>
                        <p className="text-[10px] text-zinc-400 mt-0.5">{formatDate(quote.created_at)}</p>
                      </div>
                      <div className="text-right">
                        <span className="text-lg font-extrabold text-zinc-900">
                          {quote.price !== null ? `₹${quote.price}` : "N/A"}
                        </span>
                        <p className="text-[10px] text-zinc-500 mt-0.5 font-medium">per {quote.unit || "unit"}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 mt-3 text-xs bg-white p-2.5 rounded-lg border border-zinc-200">
                      <div>
                        <span className="text-zinc-550 font-black uppercase tracking-wider text-[9px]">Availability</span>
                        <p className="text-zinc-800 font-extrabold mt-0.5">{quote.availability || "Unknown"}</p>
                      </div>
                      <div>
                        <span className="text-zinc-550 font-black uppercase tracking-wider text-[9px]">Delivery Time</span>
                        <p className="text-zinc-800 font-extrabold mt-0.5">{quote.delivery_time || "Unknown"}</p>
                      </div>
                    </div>

                    {quote.notes && (
                      <p className="text-xs text-zinc-650 mt-2 bg-white p-2 rounded border border-zinc-200 italic">
                        &ldquo;{quote.notes}&rdquo;
                      </p>
                    )}

                    {/* Clarification prompt indicator */}
                    {quote.parse_status === "needs_clarification" && (
                      <div className="mt-2 text-[10px] font-black uppercase text-[#ea580c] flex items-center gap-1.5 p-1.5 bg-orange-50 border border-orange-200 rounded">
                        <AlertTriangle size={12} />
                        <span>Needs Clarification / Pending Reply</span>
                      </div>
                    )}

                    <div className="flex justify-end gap-2 mt-3.5 border-t border-zinc-200 pt-3">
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
          <Card>
            <CardHeader className="pb-3 pt-6 px-6">
              <CardTitle className="text-xs font-black text-zinc-500 uppercase tracking-wider">Route to Matching Suppliers</CardTitle>
            </CardHeader>
            <CardContent className="px-6 pb-6">
              {/* Filter matching suppliers */}
              <div className="space-y-3 mb-4">
                <div className="relative">
                  <Search size={14} className="absolute left-3 inset-y-0 my-auto text-zinc-400 z-10" />
                  <Input
                    type="text"
                    placeholder="Search by name or product match..."
                    value={supplierSearch}
                    onChange={(e) => setSupplierSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Input
                    type="text"
                    placeholder="Category: e.g. fasteners"
                    value={supplierCategoryFilter}
                    onChange={(e) => setSupplierCategoryFilter(e.target.value)}
                  />
                  <Input
                    type="text"
                    placeholder="Location filter"
                    value={supplierLocationFilter}
                    onChange={(e) => setSupplierLocationFilter(e.target.value)}
                  />
                </div>
              </div>

              {/* List of suppliers */}
              <div className="space-y-2 max-h-[250px] overflow-y-auto pr-2 border-b border-zinc-200 pb-4">
                {loadingSuppliers ? (
                  <div className="py-6 flex justify-center"><RefreshCw className="animate-spin text-[#f97316]" size={18} /></div>
                ) : filteredSuppliers.length === 0 ? (
                  <div className="py-6 text-center text-xs text-zinc-500">No matching suppliers found.</div>
                ) : (
                  filteredSuppliers.map((supp) => {
                    const alreadyRouted = routed_suppliers.find(r => r.supplier_id === supp.id)
                    const isChecked = selectedSuppliers.includes(supp.id)
                    
                    return (
                      <div 
                        key={supp.id} 
                        onClick={() => toggleSelectSupplier(supp.id)}
                        className={`p-3 rounded-lg border cursor-pointer flex items-center justify-between transition-all ${
                          isChecked 
                            ? "border-orange-500/30 bg-orange-50/50" 
                            : "border-zinc-200 bg-zinc-50/50 hover:bg-zinc-100/60"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className={`w-4 h-4 rounded border flex items-center justify-center transition-all ${
                            isChecked ? "bg-[#f97316] border-[#f97316] text-white" : "border-zinc-300 bg-white"
                          }`}>
                            {isChecked && <Check size={10} />}
                          </div>
                          <div>
                            <div className="font-extrabold text-zinc-900 text-xs">{supp.shop_name}</div>
                            <div className="text-[10px] text-zinc-500 mt-0.5 font-medium">{supp.location} • Score: {supp.response_score}</div>
                          </div>
                        </div>

                        {alreadyRouted ? (
                          <Badge variant="zinc">
                            Routed ({alreadyRouted.status})
                          </Badge>
                        ) : (
                          <Badge variant="orange">
                            Match
                          </Badge>
                        )}
                      </div>
                    )
                  })
                )}
              </div>

              <div className="flex justify-between items-center mt-4">
                <span className="text-xs text-zinc-555 font-black uppercase tracking-wider">{selectedSuppliers.length} suppliers selected</span>
                <Button
                  onClick={handleRouteSelectedSuppliers}
                  disabled={routingSuppliers || selectedSuppliers.length === 0}
                  variant="orange"
                >
                  <Play size={12} />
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
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Quote Specs — {editingQuote?.supplier_name}</DialogTitle>
            <DialogDescription>
              Modify pricing, availability, and delivery specifications for this quote.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveQuoteEdit} className="space-y-4 pt-2">
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[9px] font-black text-zinc-500 uppercase tracking-wider">Price (INR)</label>
                <Input
                  type="text"
                  value={quotePrice}
                  onChange={(e) => setQuotePrice(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1 flex flex-col justify-end">
                <label className="text-[9px] font-black text-zinc-500 uppercase tracking-wider mb-1">Parse status</label>
                <Select
                  value={quoteParseStatus}
                  onValueChange={setQuoteParseStatus}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="valid">Valid Quote</SelectItem>
                    <SelectItem value="invalid">Invalid Quote</SelectItem>
                    <SelectItem value="needs_clarification">Needs Clarification</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[9px] font-black text-zinc-500 uppercase tracking-wider">Availability</label>
                <Input
                  type="text"
                  value={quoteAvailability}
                  onChange={(e) => setQuoteAvailability(e.target.value)}
                  placeholder="e.g. Ready stock, 2 days"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-black text-zinc-500 uppercase tracking-wider">Delivery time</label>
                <Input
                  type="text"
                  value={quoteDeliveryTime}
                  onChange={(e) => setQuoteDeliveryTime(e.target.value)}
                  placeholder="e.g. 24 hours, Next day"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[9px] font-black text-zinc-500 uppercase tracking-wider">Quote Notes</label>
              <textarea
                value={quoteNotes}
                onChange={(e) => setQuoteNotes(e.target.value)}
                rows={3}
                className="w-full p-3 rounded-lg border border-zinc-200 bg-white text-zinc-900 text-xs focus:border-[#f97316] focus-visible:ring-1 focus-visible:ring-[#f97316] focus:outline-none"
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
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Request Clarification — {clarifyingQuote?.supplier_name}</DialogTitle>
            <DialogDescription>
              Write a message to request specifications clarification from the supplier on WhatsApp.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSendClarification} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <label className="text-[9px] font-black text-zinc-500 uppercase tracking-wider">Clarification Message (WhatsApp Outbound)</label>
              <textarea
                value={clarificationMessage}
                onChange={(e) => setClarificationMessage(e.target.value)}
                placeholder="e.g. Please clarify what grade is in stock, or confirm price including GST."
                rows={4}
                className="w-full p-3 rounded-lg border border-zinc-200 bg-white text-zinc-900 text-xs focus:border-[#f97316] focus-visible:ring-1 focus-visible:ring-[#f97316] focus:outline-none"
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
