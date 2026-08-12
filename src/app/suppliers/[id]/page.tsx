"use client"

import { useEffect, useState, use } from "react"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { 
  ArrowLeft, 
  Save, 
  RefreshCw, 
  CheckCircle, 
  XCircle,
  Truck
} from "lucide-react"
import { toast } from "sonner"
import { api, SupplierDetail } from "@/lib/api"
import StatusBadge from "@/components/status-badge"
import PageTransition from "@/components/page-transition"
import { formatDate } from "@/lib/utils"

// Shadcn UI Components
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"

export default function SupplierDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter()
  const resolvedParams = use(params)
  const id = resolvedParams.id

  const [detail, setDetail] = useState<SupplierDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [activeTab, setActiveTab] = useState<"inquiries" | "quotes">("inquiries")

  // Form states
  const [shopName, setShopName] = useState("")
  const [contactName, setContactName] = useState("")
  const [phone, setPhone] = useState("")
  const [location, setLocation] = useState("")
  const [categoriesText, setCategoriesText] = useState("")
  const [productsText, setProductsText] = useState("")
  const [materialsText, setMaterialsText] = useState("")
  const [minimumOrderQty, setMinimumOrderQty] = useState("")
  const [deliveryAvailable, setDeliveryAvailable] = useState(false)
  const [citiesText, setCitiesText] = useState("")
  const [isActive, setIsActive] = useState(false)
  const [notes, setNotes] = useState("")
  const [responseScore, setResponseScore] = useState("")
  const [quoteQualityScore, setQuoteQualityScore] = useState("")

  const loadSupplierDetail = async () => {
    try {
      setLoading(true)
      const data = await api.getSupplierDetail(id)
      setDetail(data)

      // Initialize form fields
      setShopName(data.supplier.shop_name || "")
      setContactName(data.supplier.contact_name || "")
      setPhone(data.supplier.phone || "")
      setLocation(data.supplier.location || "")
      setCategoriesText((data.supplier.categories || []).join(", "))
      setProductsText((data.supplier.products || []).join(", "))
      setMaterialsText((data.supplier.materials || []).join(", "))
      setMinimumOrderQty(data.supplier.minimum_order_qty?.toString() || "")
      setDeliveryAvailable(data.supplier.delivery_available)
      setCitiesText((data.supplier.cities_served || []).join(", "))
      setIsActive(data.supplier.is_active)
      setNotes(data.supplier.notes || "")
      setResponseScore(String(data.supplier.response_score || ""))
      setQuoteQualityScore(String(data.supplier.quote_quality_score || ""))
    } catch (err: any) {
      toast.error(err.message || "Failed to load supplier details")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadSupplierDetail()
  }, [id])

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    const parsedMinimumOrderQty = minimumOrderQty.trim()
      ? Number(minimumOrderQty)
      : null
    if (parsedMinimumOrderQty !== null && (!Number.isInteger(parsedMinimumOrderQty) || parsedMinimumOrderQty < 1)) {
      toast.error("Minimum order quantity must be a positive whole number")
      return
    }
    setSaving(true)
    try {
      const payload = {
        shop_name: shopName.trim() || null,
        contact_name: contactName.trim() || null,
        location: location.trim() || null,
        categories: categoriesText.split(",").map(t => t.trim()).filter(t => t.length > 0),
        products: productsText.split(",").map(t => t.trim()).filter(t => t.length > 0),
        materials: materialsText.split(",").map(t => t.trim()).filter(t => t.length > 0),
        minimum_order_qty: parsedMinimumOrderQty,
        delivery_available: deliveryAvailable,
        cities_served: citiesText.split(",").map(t => t.trim()).filter(t => t.length > 0),
        is_active: isActive,
        notes: notes.trim() || null,
        response_score: responseScore ? parseFloat(responseScore) : 0,
        quote_quality_score: quoteQualityScore ? parseFloat(quoteQualityScore) : 0
      }

      await api.updateSupplier(id, payload)
      toast.success("Supplier profile updated successfully")
      loadSupplierDetail()
    } catch (err: any) {
      toast.error(err.message || "Failed to update supplier profile")
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-4">
          <RefreshCw className="w-8 h-8 text-[#f97316] animate-spin" />
          <p className="text-xs text-zinc-500 font-black tracking-widest uppercase">Loading supplier catalog...</p>
        </div>
      </div>
    )
  }

  if (!detail) {
    return (
      <div className="p-12 text-center bg-white border border-zinc-200 rounded-lg shadow-sm">
        <h3 className="text-lg font-black text-zinc-900 uppercase tracking-wider">Supplier Profile Not Found</h3>
        <Button onClick={() => router.push("/suppliers")} className="mt-4">
          Back to list
        </Button>
      </div>
    )
  }

  return (
    <PageTransition>
      <div className="flex items-center gap-4 mb-8">
        <Button
          variant="outline"
          size="icon"
          onClick={() => router.back()}
          className="h-9 w-9 rounded-lg"
        >
          <ArrowLeft size={16} />
        </Button>
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-black text-foreground uppercase tracking-wider">{detail.supplier.shop_name}</h1>
            <StatusBadge status={detail.supplier.metadata_json?.verification_status || "pending"} />
            {detail.supplier.is_active ? (
              <span className="flex items-center gap-1 text-xs font-black text-primary">
                <CheckCircle size={14} />
                <span>Active</span>
              </span>
            ) : (
              <span className="flex items-center gap-1 text-xs font-bold text-muted-foreground">
                <XCircle size={14} />
                <span>Inactive</span>
              </span>
            )}
          </div>
          <p className="text-muted-foreground text-xs mt-1.5 font-bold uppercase tracking-wider">Phone contact: <span className="font-mono text-foreground font-extrabold">{detail.supplier.phone}</span></p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Update Profile Form */}
        <form onSubmit={handleUpdate} className="lg:col-span-7 space-y-6">
          <Card className="glass-panel border-white/5">
            <CardHeader className="pb-3 pt-6 px-6">
              <CardTitle className="text-xs font-black text-muted-foreground uppercase tracking-wider">Profile details</CardTitle>
            </CardHeader>
            <CardContent className="px-6 pb-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Shop / Business name</label>
                  <Input
                    type="text"
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    required
                    className="glass-input h-9"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Contact Name</label>
                  <Input
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    className="glass-input h-9"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Location / Base City</label>
                  <Input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="glass-input h-9"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Min Order Qty</label>
                  <Input
                    type="number"
                    value={minimumOrderQty}
                    onChange={(e) => setMinimumOrderQty(e.target.value)}
                    min={1}
                    step={1}
                    inputMode="numeric"
                    className="glass-input h-9"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Response score (0-5)</label>
                  <Input
                    type="number"
                    step="0.1"
                    min="0"
                    max="5"
                    value={responseScore}
                    onChange={(e) => setResponseScore(e.target.value)}
                    className="glass-input h-9"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Quote Quality score (0-5)</label>
                  <Input
                    type="number"
                    step="0.1"
                    min="0"
                    max="5"
                    value={quoteQualityScore}
                    onChange={(e) => setQuoteQualityScore(e.target.value)}
                    className="glass-input h-9"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Categories (comma-separated)</label>
                <Input
                  type="text"
                  value={categoriesText}
                  onChange={(e) => setCategoriesText(e.target.value)}
                  className="glass-input h-9"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Products list (comma-separated)</label>
                <Input
                  type="text"
                  value={productsText}
                  onChange={(e) => setProductsText(e.target.value)}
                  className="glass-input h-9"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Materials catalog (comma-separated)</label>
                <Input
                  type="text"
                  value={materialsText}
                  onChange={(e) => setMaterialsText(e.target.value)}
                  className="glass-input h-9"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Cities Served (comma-separated)</label>
                <Input
                  type="text"
                  value={citiesText}
                  onChange={(e) => setCitiesText(e.target.value)}
                  className="glass-input h-9"
                />
              </div>

              <div className="flex gap-6 py-2">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={deliveryAvailable}
                    onChange={(e) => setDeliveryAvailable(e.target.checked)}
                    className="w-4 h-4 rounded border border-border bg-zinc-950 text-primary focus:ring-primary/20 cursor-pointer"
                  />
                  <span className="text-xs font-black uppercase text-muted-foreground">Delivery Available</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="w-4 h-4 rounded border border-border bg-zinc-950 text-primary focus:ring-primary/20 cursor-pointer"
                  />
                  <span className="text-xs font-black uppercase text-muted-foreground">Active Queue</span>
                </label>
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Internal Notes</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                  className="w-full p-3 rounded-lg glass-input text-xs focus:outline-none"
                />
              </div>

              <div className="flex justify-end pt-3 border-t border-border">
                <Button
                  type="submit"
                  disabled={saving}
                  variant="orange"
                  className="flex items-center gap-2"
                >
                  {saving ? (
                    <>
                      <RefreshCw size={12} className="animate-spin" />
                      <span>Saving Profile...</span>
                    </>
                  ) : (
                    <>
                      <Save size={12} />
                      <span>Save Changes</span>
                    </>
                  )}
                </Button>
              </div>

            </CardContent>
          </Card>
        </form>

        {/* RIGHT COLUMN: History Timelines */}
        <div className="lg:col-span-5 space-y-6">
          <Card className="glass-panel border-white/5 p-6">
            {/* Tabs header */}
            <div className="flex border-b border-border mb-4">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setActiveTab("inquiries")}
                className={`flex-1 pb-3 text-center border-b-2 rounded-none hover:bg-transparent h-auto py-1 ${
                  activeTab === "inquiries" 
                    ? "border-primary text-primary font-black" 
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                Inquiry History ({detail.inquiry_history.length})
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setActiveTab("quotes")}
                className={`flex-1 pb-3 text-center border-b-2 rounded-none hover:bg-transparent h-auto py-1 ${
                  activeTab === "quotes" 
                    ? "border-primary text-primary font-black" 
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                Quote History ({detail.quote_history.length})
              </Button>
            </div>

            {/* Inquiry history tab content */}
            {activeTab === "inquiries" && (
              <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                {detail.inquiry_history.length === 0 ? (
                  <p className="text-muted-foreground text-xs text-center py-8">No inquiries routed to this supplier yet.</p>
                ) : (
                  detail.inquiry_history.map((h) => (
                    <div 
                      key={h.route_id}
                      onClick={() => router.push(`/inquiries/${h.inquiry_id}`)}
                      className="p-3.5 rounded-xl border border-border bg-zinc-900/40 hover:bg-zinc-900/80 cursor-pointer transition-all flex justify-between items-start"
                    >
                      <div>
                        <div className="font-extrabold text-primary text-xs font-mono">{h.short_code}</div>
                        <p className="text-[10px] text-muted-foreground mt-1 font-bold">{h.product_name}</p>
                        <p className="text-[10px] text-muted-foreground/60 mt-1 font-medium">Routed: {formatDate(h.sent_at)}</p>
                      </div>
                      <StatusBadge status={h.status} className="scale-90" />
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Quote history tab content */}
            {activeTab === "quotes" && (
              <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                {detail.quote_history.length === 0 ? (
                  <p className="text-muted-foreground text-xs text-center py-8">No quotes submitted by this supplier yet.</p>
                ) : (
                  detail.quote_history.map((q) => (
                    <div 
                      key={q.quote_id}
                      onClick={() => router.push(`/inquiries/${q.inquiry_id}`)}
                      className="p-3.5 rounded-xl border border-border bg-zinc-900/40 hover:bg-zinc-900/80 cursor-pointer transition-all flex justify-between items-start"
                    >
                      <div>
                        <div className="font-extrabold text-primary text-xs font-mono">{q.short_code}</div>
                        <p className="text-[10px] text-muted-foreground mt-1 italic font-medium">&ldquo;{q.raw_reply.substring(0, 80)}...&rdquo;</p>
                        <p className="text-[10px] text-muted-foreground/80 mt-1 font-semibold">{formatDate(q.created_at)}</p>
                      </div>
                      <div className="text-right">
                        <span className="text-sm font-black text-foreground">
                          {q.price !== null ? `₹${q.price}` : "N/A"}
                        </span>
                        <p className="text-[9px] text-muted-foreground mt-0.5 font-bold">per {q.unit || "unit"}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </Card>
        </div>
      </div>
    </PageTransition>
  )
}
