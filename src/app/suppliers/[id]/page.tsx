"use client"

import { useEffect, useState, use } from "react"
import dynamic from "next/dynamic"
import { useRouter } from "next/navigation"
import { 
  ArrowLeft, 
  Save, 
  RefreshCw, 
  CheckCircle, 
  XCircle,
  PackageCheck,
  MapPin,
  Edit,
} from "lucide-react"
import { toast } from "sonner"
import { api, SupplierDetail, SupplierPlace, SupplierProductOffering } from "@/lib/api"
import type { SupplierCoordinates } from "@/components/supplier-location-picker"
import GooglePlaceImport from "@/components/google-place-import"
import StatusBadge from "@/components/status-badge"
import PageTransition from "@/components/page-transition"
import SupplierCapabilityMatrix from "@/components/supplier-capability-matrix"
import { formatDate } from "@/lib/utils"

// Shadcn UI Components
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"

const SupplierLocationPicker = dynamic(() => import("@/components/supplier-location-picker"), { ssr: false })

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
  const [googleMapsUrl, setGoogleMapsUrl] = useState("")
  const [resolvedPlace, setResolvedPlace] = useState<SupplierPlace | null>(null)
  const [address, setAddress] = useState("")
  const [area, setArea] = useState("")
  const [location, setLocation] = useState("")
  const [stateName, setStateName] = useState("")
  const [postalCode, setPostalCode] = useState("")
  const [placeCountryCode, setPlaceCountryCode] = useState("IN")
  const [gps, setGps] = useState<SupplierCoordinates | null>(null)
  const [serviceRadiusKm, setServiceRadiusKm] = useState(50)
  const [categoriesText, setCategoriesText] = useState("")
  const [offerings, setOfferings] = useState<SupplierProductOffering[]>([])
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
      setLocation(data.supplier.location || "")
      const place = data.supplier.place || null
      setResolvedPlace(place)
      setGoogleMapsUrl(place?.source_url || place?.maps_url || "")
      setAddress(place?.formatted_address || "")
      setArea(place?.area || "")
      setLocation(place?.city || data.supplier.location || "")
      setStateName(place?.state || "")
      setPostalCode(place?.postal_code || "")
      setPlaceCountryCode(place?.country_code || "IN")
      setGps(place ? { latitude: place.latitude, longitude: place.longitude } : null)
      setServiceRadiusKm(Number(place?.service_radius_km || data.supplier.metadata_json?.service_radius_km || 50))
      setCategoriesText((data.supplier.categories || []).join(", "))
      setOfferings(data.offerings || [])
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
    setSaving(true)
    try {
      const payload = {
        shop_name: shopName.trim() || null,
        contact_name: contactName.trim() || null,
        location: location.trim() || null,
        gps,
        service_radius_km: serviceRadiusKm,
        place: gps ? {
          ...(resolvedPlace || { provider: "manual" }),
          source_url: googleMapsUrl.trim() || resolvedPlace?.source_url || null,
          maps_url: resolvedPlace?.maps_url || null,
          display_name: shopName.trim() || resolvedPlace?.display_name || null,
          formatted_address: address.trim() || null,
          area: area.trim() || null,
          city: location.trim() || null,
          state: stateName.trim() || null,
          postal_code: postalCode.trim() || null,
          country_code: placeCountryCode || null,
          latitude: gps.latitude,
          longitude: gps.longitude,
        } : null,
        categories: categoriesText.split(",").map(t => t.trim()).filter(t => t.length > 0),
        delivery_available: deliveryAvailable,
        cities_served: citiesText.split(",").map(t => t.trim()).filter(t => t.length > 0),
        is_active: isActive,
        notes: notes.trim() || null,
        response_score: responseScore ? parseFloat(responseScore) : 0,
        quote_quality_score: quoteQualityScore ? parseFloat(quoteQualityScore) : 0
      }

      await api.updateSupplier(id, payload)
      if (offerings.length > 0) {
        await api.updateSupplierOfferings(id, offerings.map((offering) => ({
          catalog_product_id: offering.catalog_product_id,
          capabilities: offering.capabilities,
          is_active: offering.is_active,
          notes: offering.notes,
        })))
        for (const offering of offerings) {
          if (offering.variants?.length) {
            await api.updateSupplierCapabilityVariants(
              id,
              offering.catalog_product_id,
              offering.variants.map((variant) => ({
                attributes: variant.attributes,
                availability_status: variant.availability_status,
                stock_quantity: variant.stock_quantity,
                stock_unit: variant.stock_unit,
                source: variant.source,
                notes: variant.notes,
              })),
              offering.schema_release_sha256,
            )
          }
        }
      }
      toast.success("Supplier profile updated successfully")
      loadSupplierDetail()
    } catch (err: any) {
      toast.error(err.message || "Failed to update supplier profile")
    } finally {
      setSaving(false)
    }
  }

  const updateOffering = (
    catalogProductId: string,
    patch: Partial<SupplierProductOffering>,
  ) => setOfferings((current) => current.map((offering) => (
    offering.catalog_product_id === catalogProductId ? { ...offering, ...patch } : offering
  )))

  const updateCapability = (catalogProductId: string, fieldKey: string, value: string) => {
    const values = value.split(",").map((item) => item.trim()).filter(Boolean)
    setOfferings((current) => current.map((offering) => (
      offering.catalog_product_id === catalogProductId
        ? { ...offering, capabilities: { ...offering.capabilities, [fieldKey]: values } }
        : offering
    )))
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
        <Button type="button" variant="orange" onClick={() => router.push(`/suppliers/new?edit=${id}`)} className="ml-auto gap-2 normal-case tracking-normal">
          <Edit size={15} /> Guided edit
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Update Profile Form */}
        <form onSubmit={handleUpdate} className="lg:col-span-7 space-y-6">
          <Card className="glass-panel border-white/5">
            <CardHeader className="pb-3 pt-6 px-6">
              <CardTitle className="text-xs font-black text-muted-foreground uppercase tracking-wider">Profile details</CardTitle>
            </CardHeader>
            <CardContent className="px-6 pb-6 space-y-4">
              <div className="grid grid-cols-1 gap-4">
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

              <div className="border-t border-border pt-4">
                <div className="mb-4 flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-primary" />
                  <h3 className="text-xs font-black uppercase tracking-wider text-foreground">Shop location and coverage</h3>
                </div>
                <GooglePlaceImport
                  value={googleMapsUrl}
                  onChange={setGoogleMapsUrl}
                  place={resolvedPlace}
                  disabled={saving}
                  onResolved={(place) => {
                    setResolvedPlace(place)
                    setGoogleMapsUrl(place.source_url || place.maps_url || googleMapsUrl)
                    if (place.display_name) setShopName(place.display_name)
                    if (place.formatted_address) setAddress(place.formatted_address)
                    if (place.area) setArea(place.area)
                    if (place.city) setLocation(place.city)
                    if (place.state) setStateName(place.state)
                    if (place.postal_code) setPostalCode(place.postal_code)
                    if (place.country_code) setPlaceCountryCode(place.country_code)
                    setGps({ latitude: place.latitude, longitude: place.longitude })
                  }}
                />
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="sm:col-span-2 text-[9px] font-black uppercase tracking-wider text-muted-foreground">Shop address<Input value={address} onChange={(event) => setAddress(event.target.value)} className="mt-2 h-9 normal-case" /></label>
                  <label className="text-[9px] font-black uppercase tracking-wider text-muted-foreground">Area<Input value={area} onChange={(event) => setArea(event.target.value)} className="mt-2 h-9 normal-case" /></label>
                  <label className="text-[9px] font-black uppercase tracking-wider text-muted-foreground">City<Input value={location} onChange={(event) => setLocation(event.target.value)} className="mt-2 h-9 normal-case" /></label>
                  <label className="text-[9px] font-black uppercase tracking-wider text-muted-foreground">State<Input value={stateName} onChange={(event) => setStateName(event.target.value)} className="mt-2 h-9 normal-case" /></label>
                  <label className="text-[9px] font-black uppercase tracking-wider text-muted-foreground">Pincode<Input inputMode="numeric" value={postalCode} onChange={(event) => setPostalCode(event.target.value.replace(/\D/g, "").slice(0, 10))} className="mt-2 h-9 normal-case" /></label>
                </div>
                <div className="mt-5">
                  <SupplierLocationPicker value={gps} onChange={setGps} radiusKm={serviceRadiusKm} onRadiusChange={setServiceRadiusKm} disabled={saving} />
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
          <Card className="glass-panel border-white/5">
            <CardHeader className="px-6 pb-3 pt-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <CardTitle className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-foreground">
                    <PackageCheck size={15} className="text-primary" />Product capabilities
                  </CardTitle>
                  <p className="mt-2 text-[10px] leading-4 text-muted-foreground">
                    Record what this supplier can actually fulfill. Buyer questions remain controlled by the master product schema.
                  </p>
                </div>
                <Badge variant="zinc">{offerings.filter((item) => item.is_active).length} active</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 px-6 pb-6">
              {offerings.length === 0 ? (
                <div className="rounded-md border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                  No catalog products are linked to this supplier yet.
                </div>
              ) : offerings.map((offering) => (
                <section key={offering.catalog_product_id} className="rounded-md border border-border bg-zinc-950/25 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-xs font-black text-foreground">{offering.product_name}</h3>
                        <Badge variant={offering.schema_status === "published" ? "zinc" : "destructive"}>
                          {offering.schema_status === "published" ? `Schema v${offering.schema_version || 1}` : offering.schema_status}
                        </Badge>
                      </div>
                      <p className="mt-1 text-[9px] uppercase text-muted-foreground">{offering.product_key}</p>
                    </div>
                    <label className="flex items-center gap-2 text-[10px] font-bold text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={offering.is_active}
                        onChange={(event) => updateOffering(offering.catalog_product_id, { is_active: event.target.checked })}
                      />
                      Receives matches
                    </label>
                  </div>
                  <SupplierCapabilityMatrix
                    offering={offering}
                    onChange={(variants) => updateOffering(offering.catalog_product_id, { variants })}
                  />
                  <label className="mt-3 block text-[9px] font-black uppercase text-muted-foreground">
                    Internal product note
                    <Input
                      className="mt-2 h-9 normal-case"
                      value={offering.notes || ""}
                      onChange={(event) => updateOffering(offering.catalog_product_id, { notes: event.target.value || null })}
                      placeholder="Stock, brand, or fulfillment context"
                    />
                  </label>
                </section>
              ))}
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
