"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { ArrowLeft, Save, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { api } from "@/lib/api"
import PageTransition from "@/components/page-transition"

// Shadcn UI Components
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"

export default function NewSupplierPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  // Form states
  const [phone, setPhone] = useState("")
  const [shopName, setShopName] = useState("")
  const [contactName, setContactName] = useState("")
  const [location, setLocation] = useState("")
  const [categoriesText, setCategoriesText] = useState("")
  const [productsText, setProductsText] = useState("")
  const [materialsText, setMaterialsText] = useState("")
  const [minimumOrderQty, setMinimumOrderQty] = useState("")
  const [deliveryAvailable, setDeliveryAvailable] = useState(true)
  const [citiesText, setCitiesText] = useState("")
  const [isActive, setIsActive] = useState(true)
  const [notes, setNotes] = useState("")

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!phone.trim()) {
      toast.error("Phone number is required")
      return
    }

    setLoading(true)
    try {
      const payload = {
        phone: phone.trim(),
        shop_name: shopName.trim() || null,
        contact_name: contactName.trim() || null,
        location: location.trim() || null,
        categories: categoriesText.split(",").map(t => t.trim()).filter(t => t.length > 0),
        products: productsText.split(",").map(t => t.trim()).filter(t => t.length > 0),
        materials: materialsText.split(",").map(t => t.trim()).filter(t => t.length > 0),
        minimum_order_qty: minimumOrderQty.trim() || null,
        delivery_available: deliveryAvailable,
        cities_served: citiesText.split(",").map(t => t.trim()).filter(t => t.length > 0),
        is_active: isActive,
        notes: notes.trim() || null
      }

      const res = await api.createSupplier(payload)
      if (res.status === "success") {
        toast.success(`Successfully onboarded supplier "${shopName || phone}"`)
        router.push("/suppliers")
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to create supplier profile")
    } finally {
      setLoading(false)
    }
  }

  return (
    <PageTransition>
      <div className="flex items-center gap-4 mb-8">
        <Button
          variant="outline"
          size="icon"
          onClick={() => router.back()}
          className="h-9 w-9 rounded-lg border-white/5 hover:bg-white/5"
        >
          <ArrowLeft size={16} />
        </Button>
        <div>
          <h1 className="text-2xl font-black text-zinc-100 uppercase tracking-wider bg-gradient-to-r from-white to-zinc-400 bg-clip-text text-transparent">Onboard Supplier</h1>
          <p className="text-zinc-400 text-xs mt-1.5 font-bold uppercase tracking-wider">Create a new supplier profile to route sourcing inquiries</p>
        </div>
      </div>

      <div className="max-w-3xl">
        <form onSubmit={handleSubmit}>
          <Card className="glass-panel border-white/5 p-6 bg-zinc-950/45 shadow-2xl">
            <CardHeader className="pb-3 pt-2 px-0">
              <CardTitle className="text-xs font-black text-zinc-400 uppercase tracking-wider border-b border-white/5 pb-2">Primary Contact</CardTitle>
            </CardHeader>
            <CardContent className="px-0 pb-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Phone */}
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-zinc-400 uppercase tracking-wider">WhatsApp Phone (required)</label>
                  <Input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. +919988776655"
                    className="glass-input"
                    required
                    disabled={loading}
                  />
                </div>

                {/* Contact Name */}
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-zinc-400 uppercase tracking-wider">Contact Person Name</label>
                  <Input
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="e.g. Rajesh Kumar"
                    className="glass-input"
                    disabled={loading}
                  />
                </div>
              </div>
            </CardContent>

            <CardHeader className="pb-3 pt-4 px-0">
              <CardTitle className="text-xs font-black text-zinc-400 uppercase tracking-wider border-b border-white/5 pb-2">Business Details</CardTitle>
            </CardHeader>
            <CardContent className="px-0 pb-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Shop Name */}
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-zinc-400 uppercase tracking-wider">Shop / Business Name</label>
                  <Input
                    type="text"
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder="e.g. Rajesh Fasteners Corp"
                    className="glass-input"
                    disabled={loading}
                  />
                </div>

                {/* Location */}
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-zinc-400 uppercase tracking-wider">Location / City</label>
                  <Input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Pune"
                    className="glass-input"
                    disabled={loading}
                  />
                </div>
              </div>
            </CardContent>

            <CardHeader className="pb-3 pt-4 px-0">
              <CardTitle className="text-xs font-black text-zinc-400 uppercase tracking-wider border-b border-white/5 pb-2">Catalog & Categories</CardTitle>
            </CardHeader>
            <CardContent className="px-0 pb-6 space-y-4">
              <div className="grid grid-cols-1 gap-5">
                {/* Categories */}
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-zinc-400 uppercase tracking-wider">Categories (comma-separated)</label>
                  <Input
                    type="text"
                    value={categoriesText}
                    onChange={(e) => setCategoriesText(e.target.value)}
                    placeholder="e.g. screws, nuts, bolts, anchors"
                    className="glass-input"
                    disabled={loading}
                  />
                </div>

                {/* Products */}
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-zinc-400 uppercase tracking-wider">Specific Products (comma-separated)</label>
                  <Input
                    type="text"
                    value={productsText}
                    onChange={(e) => setProductsText(e.target.value)}
                    placeholder="e.g. hex bolt, self tapping screw, anchor bolt"
                    className="glass-input"
                    disabled={loading}
                  />
                </div>

                {/* Materials */}
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-zinc-400 uppercase tracking-wider">Materials Handled (comma-separated)</label>
                  <Input
                    type="text"
                    value={materialsText}
                    onChange={(e) => setMaterialsText(e.target.value)}
                    placeholder="e.g. stainless steel, carbon steel, alloy, brass"
                    className="glass-input"
                    disabled={loading}
                  />
                </div>
              </div>
            </CardContent>

            <CardHeader className="pb-3 pt-4 px-0">
              <CardTitle className="text-xs font-black text-zinc-400 uppercase tracking-wider border-b border-white/5 pb-2">Logistics</CardTitle>
            </CardHeader>
            <CardContent className="px-0 pb-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-center">
                {/* Minimum Order Qty */}
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-zinc-400 uppercase tracking-wider">Min Order Qty</label>
                  <Input
                    type="text"
                    value={minimumOrderQty}
                    onChange={(e) => setMinimumOrderQty(e.target.value)}
                    placeholder="e.g. 500 pcs, 50 kg"
                    className="glass-input"
                    disabled={loading}
                  />
                </div>

                {/* Cities Served */}
                <div className="space-y-1.5 md:col-span-2">
                  <label className="text-[9px] font-black text-zinc-400 uppercase tracking-wider">Cities Served (comma-separated)</label>
                  <Input
                    type="text"
                    value={citiesText}
                    onChange={(e) => setCitiesText(e.target.value)}
                    placeholder="e.g. Pune, Mumbai, Bangalore"
                    className="glass-input"
                    disabled={loading}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-6 pt-2">
                {/* Delivery checkbox */}
                <label className="flex items-center gap-3 cursor-pointer group select-none">
                  <input
                    type="checkbox"
                    checked={deliveryAvailable}
                    onChange={(e) => setDeliveryAvailable(e.target.checked)}
                    className="w-4 h-4 rounded border border-white/10 bg-zinc-950 text-primary focus:ring-primary/20 cursor-pointer accent-primary"
                    disabled={loading}
                  />
                  <span className="text-xs font-black uppercase text-zinc-300 group-hover:text-white transition-colors">Delivery Available</span>
                </label>

                {/* Active Status checkbox */}
                <label className="flex items-center gap-3 cursor-pointer group select-none">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="w-4 h-4 rounded border border-white/10 bg-zinc-950 text-primary focus:ring-primary/20 cursor-pointer accent-primary"
                    disabled={loading}
                  />
                  <span className="text-xs font-black uppercase text-zinc-300 group-hover:text-white transition-colors">Active in Sourcing Queue</span>
                </label>
              </div>
            </CardContent>

            <CardHeader className="pb-3 pt-4 px-0">
              <CardTitle className="text-xs font-black text-zinc-400 uppercase tracking-wider border-b border-white/5 pb-2">Internal Notes</CardTitle>
            </CardHeader>
            <CardContent className="px-0 pb-6 space-y-4">
              <div className="space-y-1.5">
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Verified wholesaler, has direct manufacturing ties..."
                  rows={3}
                  className="w-full p-3 rounded-lg border border-white/10 bg-zinc-950/40 text-zinc-100 text-xs focus:border-primary focus-visible:ring-1 focus-visible:ring-primary focus:outline-none placeholder:text-zinc-600 transition-all"
                  disabled={loading}
                />
              </div>
            </CardContent>

            <div className="flex justify-end gap-3 pt-4 border-t border-white/5">
              <Button
                type="button"
                onClick={() => router.back()}
                variant="outline"
                disabled={loading}
                className="border-white/5 text-zinc-400 hover:bg-white/5 hover:text-white"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={loading}
                variant="orange"
                className="flex items-center gap-2"
              >
                {loading ? (
                  <>
                    <Loader2 size={12} className="animate-spin" />
                    <span>Onboarding...</span>
                  </>
                ) : (
                  <>
                    <Save size={12} />
                    <span>Onboard Supplier</span>
                  </>
                )}
              </Button>
            </div>
          </Card>
        </form>
      </div>
    </PageTransition>
  )
}
