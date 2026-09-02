"use client"

import { use, useEffect, useMemo, useState } from "react"
import dynamic from "next/dynamic"
import { useRouter } from "next/navigation"
import {
  ArrowLeft,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MapPin,
  ListChecks,
  PackageSearch,
  Plus,
  Save,
  Search,
  Send,
  X,
} from "lucide-react"
import { toast } from "sonner"

import PageTransition from "@/components/page-transition"
import GooglePlaceImport from "@/components/google-place-import"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  api,
  type CreateSupplierPayload,
  type SupplierDetail,
  type SupplierPlace,
  type SupplierOnboardingOptions,
} from "@/lib/api"
import { cn } from "@/lib/utils"
import { hydrateSupplierProducts, serializeSupplierProducts } from "@/lib/supplier-editor-contract"
import type { SupplierCoordinates } from "@/components/supplier-location-picker"

const SupplierLocationPicker = dynamic(() => import("@/components/supplier-location-picker"), { ssr: false })

const STEPS = [
  { title: "Business", description: "Contact and identity" },
  { title: "Coverage", description: "Capability families" },
  { title: "Capabilities", description: "Sizes and materials" },
  { title: "Review", description: "Delivery and activation" },
]

const STEP_TONES = [
  { surface: "bg-info/10", marker: "border-info bg-info", icon: "text-info" },
  { surface: "bg-network/10", marker: "border-network bg-network", icon: "text-network" },
  { surface: "bg-info/10", marker: "border-info bg-info", icon: "text-info" },
  { surface: "bg-success/10", marker: "border-success bg-success", icon: "text-success" },
] as const

const CAPABILITY_PAGE_SIZE = 5

type FieldErrors = Partial<Record<"phone" | "shopName" | "location" | "gps" | "businessType" | "products" | "server", string>>

function normalizePhoneForApi(value: string, countryCode: string) {
  const digits = value.replace(/\D/g, "")
  return `+${countryCode}${digits}`
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null
  return <p className="text-sm text-red-400" role="alert">{message}</p>
}

export default function NewSupplierPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const router = useRouter()
  const { edit: editId } = use(searchParams)
  const [step, setStep] = useState(0)
  const [loading, setLoading] = useState(false)
  const [optionsLoading, setOptionsLoading] = useState(true)
  const [options, setOptions] = useState<SupplierOnboardingOptions | null>(null)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [editingSupplier, setEditingSupplier] = useState<SupplierDetail | null>(null)

  const [phone, setPhone] = useState("")
  const [countryCode, setCountryCode] = useState("91")
  const [selectedTesterId, setSelectedTesterId] = useState("")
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
  const [businessType, setBusinessType] = useState("")
  const [gstin, setGstin] = useState("")
  const [productSearch, setProductSearch] = useState("")
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([])
  const [productCapabilities, setProductCapabilities] = useState<Record<string, Record<string, string[]>>>({})
  const [capabilityProductId, setCapabilityProductId] = useState("")
  const [capabilityPage, setCapabilityPage] = useState(0)
  const [deliveryAvailable, setDeliveryAvailable] = useState(true)
  const [cityInput, setCityInput] = useState("")
  const [citiesServed, setCitiesServed] = useState<string[]>([])
  const [notes, setNotes] = useState("")

  useEffect(() => {
    let mounted = true
    Promise.all([
      api.getSupplierOnboardingOptions(),
      editId ? api.getSupplierDetail(editId) : Promise.resolve(null),
    ])
      .then(([optionsData, detailData]) => {
        if (!mounted) return
        setOptions(optionsData)
        if (!detailData) return

        setEditingSupplier(detailData)
        const supplier = detailData.supplier
        const matchingTester = optionsData.test_numbers.find((tester) => tester.phone_e164 === supplier.phone)
        const digits = supplier.phone.replace(/\D/g, "")
        if (matchingTester) {
          setSelectedTesterId(matchingTester.id)
          setCountryCode(matchingTester.country_code)
          setPhone(matchingTester.national_number)
        } else {
          const nationalLength = digits.startsWith("91") && digits.length > 10 ? 10 : Math.min(10, digits.length)
          setCountryCode(digits.slice(0, -nationalLength) || "91")
          setPhone(digits.slice(-nationalLength))
        }
        setShopName(supplier.shop_name || "")
        setContactName(supplier.contact_name || "")
        const place = supplier.place || null
        setResolvedPlace(place)
        setGoogleMapsUrl(place?.source_url || place?.maps_url || "")
        setAddress(place?.formatted_address || "")
        setArea(place?.area || "")
        setLocation(place?.city || supplier.location || "")
        setStateName(place?.state || "")
        setPostalCode(place?.postal_code || "")
        setPlaceCountryCode(place?.country_code || "IN")
        setGps(place ? { latitude: place.latitude, longitude: place.longitude } : null)
        setServiceRadiusKm(Number(place?.service_radius_km || supplier.metadata_json?.service_radius_km || 50))
        setBusinessType(String(supplier.metadata_json?.business_type || ""))
        setGstin(String(supplier.metadata_json?.gstin || ""))
        const productState = hydrateSupplierProducts(optionsData, detailData)
        setSelectedProductIds(productState.selectedProductIds)
        setCapabilityProductId(
          optionsData.product_groups
            .flatMap((group) => group.products)
            .find((product) => product.id === productState.selectedProductIds[0])?.product_key || "",
        )
        setProductCapabilities(productState.productCapabilities)
        if (productState.unavailableProductIds.length) {
          toast.warning("Archived or unpublished products were removed from this supplier draft.")
        }
        setDeliveryAvailable(supplier.delivery_available)
        setCitiesServed(supplier.cities_served || [])
        setNotes(supplier.notes || "")
        setStep(Math.min(3, Math.max(0, Number(supplier.metadata_json?.onboarding_step || 0))))
      })
      .catch((error: Error) => {
        if (mounted) setErrors({ server: error.message || "Could not load fastener products" })
      })
      .finally(() => {
        if (mounted) setOptionsLoading(false)
      })
    return () => {
      mounted = false
    }
  }, [editId])

  const allProducts = useMemo(
    () => options?.product_groups.flatMap((group) => group.products.filter((product) => product.schema_ready)) ?? [],
    [options],
  )

  const selectedProducts = useMemo(
    () => allProducts.filter((product) => selectedProductIds.includes(product.id)),
    [allProducts, selectedProductIds],
  )

  const allCapabilityGroups = useMemo(
    () => (options?.product_groups ?? [])
      .map((group) => ({
        ...group,
        products: group.products.filter((product) => product.schema_ready),
      }))
      .filter((group) => group.products.length > 0),
    [options],
  )

  const capabilityGroups = useMemo(() => {
    const query = productSearch.trim().toLowerCase()
    return allCapabilityGroups
      .filter((group) => !query || [group.label, ...group.products.flatMap((product) => [product.name, ...product.aliases])]
        .some((value) => value.toLowerCase().includes(query)))
  }, [allCapabilityGroups, productSearch])

  const selectedCapabilityGroups = useMemo(
    () => allCapabilityGroups.filter((group) => group.products.some((product) => selectedProductIds.includes(product.id))),
    [allCapabilityGroups, selectedProductIds],
  )

  const capabilityScopes = useMemo(() => {
    const scopes = new Map<string, { key: string; label: string; productIds: string[]; product: (typeof selectedProducts)[number] }>()
    for (const product of selectedProducts) {
      const current = scopes.get(product.product_key)
      if (current) {
        current.productIds.push(product.id)
      } else {
        const group = options?.product_groups.find((item) => item.products.some((candidate) => candidate.id === product.id))
        scopes.set(product.product_key, {
          key: product.product_key,
          label: group?.label || product.name,
          productIds: [product.id],
          product,
        })
      }
    }
    return Array.from(scopes.values())
  }, [options, selectedProducts])

  const capabilityScope = capabilityScopes.find((scope) => scope.key === capabilityProductId) || capabilityScopes[0] || null

  const capabilityProduct = capabilityScope?.product || null
  const capabilityPageCount = Math.max(1, Math.ceil((capabilityProduct?.supplier_fields.length || 0) / CAPABILITY_PAGE_SIZE))
  const visibleCapabilityFields = capabilityProduct?.supplier_fields.slice(
    capabilityPage * CAPABILITY_PAGE_SIZE,
    (capabilityPage + 1) * CAPABILITY_PAGE_SIZE,
  ) || []
  const capabilityCompletedCount = capabilityProduct?.supplier_fields.filter(
    (field) => (productCapabilities[capabilityScope?.productIds[0] || capabilityProduct.id]?.[field.key] || []).length > 0,
  ).length || 0

  useEffect(() => {
    if (!selectedProducts.length) {
      setCapabilityProductId("")
      setCapabilityPage(0)
      return
    }
    if (!capabilityScopes.some((scope) => scope.key === capabilityProductId)) {
      setCapabilityProductId(capabilityScopes[0].key)
      setCapabilityPage(0)
    }
  }, [capabilityProductId, capabilityScopes, selectedProducts.length])

  const clearError = (field: keyof FieldErrors) => {
    setErrors((current) => ({ ...current, [field]: undefined, server: undefined }))
  }

  const toggleCapabilityGroup = (groupId: string) => {
    const group = options?.product_groups.find((item) => item.id === groupId)
    if (!group) return
    const productIds = group.products.filter((product) => product.schema_ready).map((product) => product.id)
    if (!productIds.length) return
    clearError("products")
    setSelectedProductIds((current) => {
      const isSelected = productIds.some((productId) => current.includes(productId))
      if (!isSelected) return [...current, ...productIds.filter((productId) => !current.includes(productId))]
      setProductCapabilities((capabilities) => {
        const next = { ...capabilities }
        for (const productId of productIds) delete next[productId]
        return next
      })
      return current.filter((id) => !productIds.includes(id))
    })
  }

  const setScopeCapabilityValues = (fieldKey: string, values: string[]) => {
    if (!capabilityScope) return
    const normalized = Array.from(new Set(values.map((value) => value.trim()).filter(Boolean)))
    setProductCapabilities((current) => {
      const next = { ...current }
      for (const productId of capabilityScope.productIds) {
        next[productId] = { ...(next[productId] || {}), [fieldKey]: normalized }
      }
      return next
    })
  }

  const toggleScopeCapabilityOption = (fieldKey: string, option: string) => {
    if (!capabilityScope) return
    const selected = productCapabilities[capabilityScope.productIds[0]]?.[fieldKey] || []
    setScopeCapabilityValues(fieldKey, selected.includes(option) ? selected.filter((value) => value !== option) : [...selected, option])
  }

  const addCity = () => {
    const value = cityInput.trim()
    if (!value || citiesServed.some((city) => city.toLowerCase() === value.toLowerCase())) return
    setCitiesServed((current) => [...current, value])
    setCityInput("")
  }

  const validateStep = (targetStep: number) => {
    const nextErrors: FieldErrors = {}
    if (targetStep === 0) {
      const digits = phone.replace(/\D/g, "")
      if (digits.length < 6 || digits.length > 14) {
        nextErrors.phone = "Enter a valid WhatsApp number"
      }
      if (options?.environment === "staging" && !selectedTesterId) {
        nextErrors.phone = "Choose an active production test identity"
      }
      if (!shopName.trim()) nextErrors.shopName = "Enter the business name"
      if (!location.trim()) nextErrors.location = "Enter the primary city"
      if (!gps) nextErrors.gps = "Pin the supplier's exact shop location"
      if (!businessType) nextErrors.businessType = "Choose the supplier type"
    }
    if (targetStep === 1 && selectedProductIds.length === 0) {
      nextErrors.products = "Select at least one capability family"
    }
    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const continueToNextStep = () => {
    if (!validateStep(step)) return
    setStep((current) => Math.min(current + 1, STEPS.length - 1))
  }

  const buildPayload = (action: CreateSupplierPayload["action"]): CreateSupplierPayload => {
    if (!options) throw new Error("Supplier catalog is still loading")
    const products = serializeSupplierProducts(options, selectedProductIds, productCapabilities)
    return {
      phone: normalizePhoneForApi(phone, countryCode),
      shop_name: shopName.trim(),
      contact_name: contactName.trim() || null,
      location: location.trim() || null,
      gps,
      service_radius_km: serviceRadiusKm,
      place: gps ? {
        ...(resolvedPlace || { provider: "manual" }),
        source_url: googleMapsUrl.trim() || resolvedPlace?.source_url || null,
        maps_url: resolvedPlace?.maps_url || null,
        display_name: shopName.trim() || resolvedPlace?.display_name || null,
        formatted_address: address.trim() || resolvedPlace?.formatted_address || null,
        area: area.trim() || null,
        city: location.trim() || null,
        state: stateName.trim() || null,
        postal_code: postalCode.trim() || null,
        country_code: placeCountryCode || null,
        latitude: gps.latitude,
        longitude: gps.longitude,
      } : null,
      business_type: businessType || null,
      gstin: gstin.trim().toUpperCase() || null,
      ...products,
      custom_products: [],
      delivery_available: deliveryAvailable,
      cities_served: deliveryAvailable ? citiesServed : [],
      notes: notes.trim() || null,
      action,
      onboarding_step: action === "activate" ? 3 : step,
    }
  }

  const submit = async (action: CreateSupplierPayload["action"]) => {
    if (!phone.trim() || !shopName.trim()) {
      setStep(0)
      setErrors({
        phone: !phone.trim() ? "Enter the supplier's WhatsApp number" : undefined,
        shopName: !shopName.trim() ? "Enter the business name" : undefined,
      })
      return
    }
    if (action === "activate") {
      if (!validateStep(0)) {
        setStep(0)
        return
      }
      if (!validateStep(1)) {
        setStep(1)
        return
      }
    }

    setLoading(true)
    setErrors({})
    try {
      const payload = buildPayload(action)
      const supplierId = editId
        ? await (async () => {
            const updatePayload: Record<string, unknown> = { ...payload }
            delete updatePayload.phone
            await api.updateSupplier(editId, {
              ...updatePayload,
              is_active: action === "activate" || Boolean(editingSupplier?.supplier.is_active),
            })
            return editId
          })()
        : (await api.createSupplier(payload)).supplier_id
      toast.success(
        action === "activate"
          ? `${shopName.trim()} is active in the sourcing network`
          : `Draft saved for ${shopName.trim()}`,
      )
      router.push(action === "save_draft" ? "/suppliers" : `/suppliers/${supplierId}`)
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not create supplier"
      setErrors({ server: message })
      toast.error(message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <PageTransition>
      <div className="flex min-h-[calc(100vh-4rem)] flex-col gap-6 p-4 pb-10 sm:p-6 lg:p-8">
        <header className="mb-7 flex items-start gap-4">
          <Button
            variant="outline"
            size="icon"
            onClick={() => router.back()}
            aria-label="Back to suppliers"
            className="mt-0.5 shrink-0"
          >
            <ArrowLeft />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-foreground">{editId ? "Edit supplier" : "Add supplier"}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {editId
                ? "Continue the same guided setup used when this supplier was added."
                : "Create an admin-managed supplier profile for fastener inquiries."}
            </p>
          </div>
        </header>

        <div className="grid min-h-0 flex-1 gap-6 xl:grid-cols-[220px_minmax(0,1fr)]">
        <nav aria-label="Supplier setup progress" className="grid grid-cols-2 overflow-hidden rounded-lg border border-border bg-zinc-950/40 sm:grid-cols-4 xl:flex xl:h-fit xl:flex-col xl:sticky xl:top-6">
          {STEPS.map((item, index) => {
            const isCurrent = index === step
            const isComplete = index < step
            const tone = STEP_TONES[index]
            return (
              <button
                key={item.title}
                type="button"
                onClick={() => index < step && setStep(index)}
                disabled={index > step || loading}
                className={cn(
                  "min-w-0 border-r border-border px-3 py-3 text-left last:border-r-0 disabled:cursor-default",
                  isCurrent && tone.surface,
                )}
              >
                <span className="flex items-center gap-2">
                  <span className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold",
                    isComplete ? "border-success bg-success text-white" : isCurrent ? `${tone.marker} text-white` : "border-border text-muted-foreground",
                  )}>
                    {isComplete ? <Check className="h-3.5 w-3.5" /> : index + 1}
                  </span>
                  <span className={cn("truncate text-sm font-semibold", isCurrent ? "text-foreground" : "text-muted-foreground")}>{item.title}</span>
                </span>
                <span className="mt-1 hidden pl-8 text-xs text-muted-foreground sm:block">{item.description}</span>
              </button>
            )
          })}
        </nav>

        <div className="min-w-0">
        {errors.server && (
          <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300" role="alert">
            {errors.server}
          </div>
        )}

        <Card className="border-border bg-card/70 shadow-xl">
          <CardContent className="p-5 sm:p-7">
            {step === 0 && (
              <section aria-labelledby="business-step-title" className="space-y-6">
                <div className="flex items-center gap-3 border-b border-border pb-4">
                  <Building2 className="h-5 w-5 text-info" />
                  <div>
                    <h2 id="business-step-title" className="text-lg font-semibold">Business details</h2>
                    <p className="text-sm text-muted-foreground">Use the number the supplier will use to access Yaar.</p>
                  </div>
                </div>

                {options?.environment === "staging" && (
                  <div className="space-y-2 rounded-lg border border-amber-500/20 bg-amber-500/5 p-4">
                    <label className="text-sm font-medium">Production test identity <span className="text-primary">*</span></label>
                    <Select
                      value={selectedTesterId}
                      onValueChange={(id) => {
                        const tester = options.test_numbers.find((item) => item.id === id)
                        if (!tester) return
                        setSelectedTesterId(id)
                        setCountryCode(tester.country_code)
                        setPhone(tester.national_number)
                        if (!contactName && tester.label) setContactName(tester.label)
                        clearError("phone")
                      }}
                      disabled={loading || Boolean(editId) || !options.test_numbers_available}
                    >
                      <SelectTrigger className="h-12 text-sm">
                        <SelectValue placeholder={options.test_numbers_available ? "Choose a tester" : "Tester directory unavailable"} />
                      </SelectTrigger>
                      <SelectContent>
                        {options.test_numbers.map((tester) => (
                          <SelectItem key={tester.id} value={tester.id} disabled={!tester.selectable}>
                            {tester.label || "Unnamed tester"} · +{tester.country_code} {tester.national_number}{tester.selectable ? "" : " · quarantined"}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {options.test_numbers_available && options.test_numbers.length === 0 && (
                      <p className="text-sm text-amber-300">No test identities are configured. Add one in production Test Routing first.</p>
                    )}
                    <p className="text-xs text-muted-foreground">Only identities managed in production Test Routing can become staging suppliers.</p>
                  </div>
                )}

                <GooglePlaceImport
                  value={googleMapsUrl}
                  onChange={setGoogleMapsUrl}
                  place={resolvedPlace}
                  disabled={loading}
                  onResolved={(place) => {
                    setResolvedPlace(place)
                    setGoogleMapsUrl(place.source_url || place.maps_url || googleMapsUrl)
                    if (!shopName.trim() && place.display_name) setShopName(place.display_name)
                    if (place.formatted_address) setAddress(place.formatted_address)
                    if (place.area) setArea(place.area)
                    if (place.city) { setLocation(place.city); clearError("location") }
                    if (place.state) setStateName(place.state)
                    if (place.postal_code) setPostalCode(place.postal_code)
                    if (place.country_code) setPlaceCountryCode(place.country_code)
                    setGps({ latitude: place.latitude, longitude: place.longitude })
                    clearError("gps")
                    clearError("shopName")
                  }}
                />

                <div className="grid gap-5 md:grid-cols-2">
                  <div className="space-y-2">
                    <label htmlFor="supplier-phone" className="text-sm font-medium">WhatsApp number <span className="text-primary">*</span></label>
                    <div className={cn("flex h-12 overflow-hidden rounded-md border bg-zinc-900/50 focus-within:border-ring focus-within:ring-1 focus-within:ring-ring", errors.phone ? "border-red-500" : "border-border")}>
                      <span className="flex items-center border-r border-border px-3 text-sm font-semibold text-muted-foreground">+{countryCode}</span>
                      <input
                        id="supplier-phone"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        value={phone}
                        onChange={(event) => {
                          const digits = event.target.value.replace(/\D/g, "")
                          setPhone(digits.slice(0, 14))
                          setSelectedTesterId("")
                          clearError("phone")
                        }}
                        placeholder="98765 43210"
                        className="min-w-0 flex-1 bg-transparent px-3 text-base text-foreground outline-none placeholder:text-muted-foreground"
                        disabled={loading || Boolean(editId)}
                        readOnly={options?.environment === "staging"}
                      />
                    </div>
                    <FieldError message={errors.phone} />
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="business-name" className="text-sm font-medium">Business name <span className="text-primary">*</span></label>
                    <Input id="business-name" value={shopName} onChange={(event) => { setShopName(event.target.value); clearError("shopName") }} placeholder="Shah Fasteners" className={cn("h-12 text-sm", errors.shopName && "border-red-500")} disabled={loading} />
                    <FieldError message={errors.shopName} />
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="contact-name" className="text-sm font-medium">Contact person <span className="text-muted-foreground">(optional)</span></label>
                    <Input id="contact-name" autoComplete="name" value={contactName} onChange={(event) => setContactName(event.target.value)} placeholder="Rajesh Shah" className="h-12 text-sm" disabled={loading} />
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <label htmlFor="shop-address" className="text-sm font-medium">Shop address</label>
                    <Input id="shop-address" autoComplete="street-address" value={address} onChange={(event) => setAddress(event.target.value)} placeholder="Building, street, industrial estate" className="h-12 text-sm" disabled={loading} />
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="shop-area" className="text-sm font-medium">Area</label>
                    <Input id="shop-area" value={area} onChange={(event) => setArea(event.target.value)} placeholder="Vatva GIDC" className="h-12 text-sm" disabled={loading} />
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="primary-city" className="text-sm font-medium">City <span className="text-primary">*</span></label>
                    <Input id="primary-city" autoComplete="address-level2" value={location} onChange={(event) => { setLocation(event.target.value); clearError("location") }} placeholder="Ahmedabad" className={cn("h-12 text-sm", errors.location && "border-red-500")} disabled={loading} />
                    <FieldError message={errors.location} />
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="shop-state" className="text-sm font-medium">State</label>
                    <Input id="shop-state" autoComplete="address-level1" value={stateName} onChange={(event) => setStateName(event.target.value)} placeholder="Gujarat" className="h-12 text-sm" disabled={loading} />
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="shop-pincode" className="text-sm font-medium">Pincode</label>
                    <Input id="shop-pincode" inputMode="numeric" autoComplete="postal-code" value={postalCode} onChange={(event) => setPostalCode(event.target.value.replace(/\D/g, "").slice(0, 10))} placeholder="382445" className="h-12 text-sm" disabled={loading} />
                  </div>

                  <div className="space-y-3 md:col-span-2">
                    <SupplierLocationPicker
                      value={gps}
                      radiusKm={serviceRadiusKm}
                      onRadiusChange={setServiceRadiusKm}
                      onChange={(coordinates) => {
                        setGps(coordinates)
                        clearError("gps")
                      }}
                      disabled={loading}
                    />
                    <FieldError message={errors.gps} />
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <span className="text-sm font-medium">Business type <span className="text-primary">*</span></span>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5" role="radiogroup" aria-label="Business type">
                      {(options?.business_types ?? []).map((type) => (
                        <button
                          key={type.id}
                          type="button"
                          role="radio"
                          aria-checked={businessType === type.id}
                          onClick={() => { setBusinessType(type.id); clearError("businessType") }}
                          className={cn(
                            "h-11 rounded-md border px-3 text-sm font-medium transition-colors",
                            businessType === type.id ? "border-primary bg-primary/10 text-primary" : "border-border bg-zinc-900/40 text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {type.label}
                        </button>
                      ))}
                    </div>
                    {optionsLoading && <p className="text-sm text-muted-foreground">Loading business types...</p>}
                    <FieldError message={errors.businessType} />
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <label htmlFor="gstin" className="text-sm font-medium">GSTIN <span className="text-muted-foreground">(optional)</span></label>
                    <Input id="gstin" value={gstin} onChange={(event) => setGstin(event.target.value.toUpperCase())} maxLength={15} placeholder="24ABCDE1234F1Z5" className="h-12 max-w-md font-mono text-sm uppercase" disabled={loading} />
                    <p className="text-xs text-muted-foreground">Useful for verification and duplicate detection. It can be added later.</p>
                  </div>
                </div>
              </section>
            )}

            {step === 1 && (
              <section aria-labelledby="products-step-title" className="space-y-5">
                <div className="flex items-center gap-3 border-b border-border pb-4">
                  <PackageSearch className="h-5 w-5 text-network" />
                  <div>
                    <h2 id="products-step-title" className="text-lg font-semibold">What can this supplier fulfil?</h2>
                    <p className="text-sm text-muted-foreground">Choose capability families. Product coverage is generated from the published fastener catalogue.</p>
                  </div>
                </div>

                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" />
                  <Input value={productSearch} onChange={(event) => setProductSearch(event.target.value)} placeholder="Search capability families, for example bolts or nuts" className="h-11 pl-10 text-sm" autoFocus />
                </div>

                {selectedCapabilityGroups.length > 0 && (
                  <div className="rounded-lg border border-network/20 bg-network/5 p-3 sm:p-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-black uppercase tracking-wide text-network">Selected capability families · {selectedCapabilityGroups.length}</p>
                        <p className="mt-1 text-xs text-muted-foreground">Each family covers its published products. Configure the actual sizes, materials and grades next.</p>
                      </div>
                      <Badge variant="network">Capability coverage</Badge>
                    </div>
                    <div className="grid gap-3 lg:grid-cols-2">
                      {selectedCapabilityGroups.map((group) => {
                        const coveredProducts = group.products.filter((product) => selectedProductIds.includes(product.id)).length
                        const scopeKeys = Array.from(new Set(group.products.map((product) => product.product_key)))
                        return (
                          <div key={group.id} className="rounded-md border border-network/20 bg-background/40 p-3">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="truncate text-sm font-bold text-foreground">{group.label}</p>
                                <p className="mt-1 text-[10px] text-muted-foreground">{coveredProducts} published products covered · {scopeKeys.length} schema {scopeKeys.length === 1 ? "family" : "families"}</p>
                              </div>
                              <button type="button" onClick={() => toggleCapabilityGroup(group.id)} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-red-500/10 hover:text-red-300" aria-label={`Remove ${group.label}`}>
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <div className="mt-3 flex flex-wrap gap-1.5">
                              {group.products.slice(0, 5).map((product) => <span key={product.id} className="rounded border border-network/20 bg-network/5 px-2 py-1 text-[10px] text-network">{product.name}</span>)}
                              {group.products.length > 5 && <span className="rounded border border-border px-2 py-1 text-[10px] text-muted-foreground">+{group.products.length - 5} more products</span>}
                            </div>
                            <Button type="button" size="sm" variant="outline" onClick={() => { setCapabilityProductId(scopeKeys[0] || ""); setCapabilityPage(0); setStep(2) }} className="mt-3 w-full normal-case tracking-normal">
                              <ListChecks /> Configure family capabilities
                            </Button>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                <div className="max-h-[430px] space-y-3 overflow-y-auto rounded-lg border border-border bg-zinc-950/30 p-3 sm:p-4">
                  {optionsLoading && <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground"><Loader2 className="animate-spin" /> Loading fastener catalogue...</div>}
                  {!optionsLoading && capabilityGroups.length === 0 && <p className="py-12 text-center text-sm text-muted-foreground">No published capability family matches. Publish its schema in Product Specs first.</p>}
                  {capabilityGroups.map((group) => {
                    const selected = group.products.some((product) => selectedProductIds.includes(product.id))
                    const fieldCount = Math.max(...group.products.map((product) => product.supplier_fields.length), 0)
                    return (
                      <button
                        key={group.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleCapabilityGroup(group.id)}
                        className={cn(
                          "flex w-full items-center gap-4 rounded-md border px-4 py-3 text-left transition-colors",
                          selected ? "border-network bg-network/10 text-foreground" : "border-border bg-zinc-900/40 text-muted-foreground hover:border-zinc-600 hover:text-foreground",
                        )}
                      >
                        <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-md border", selected ? "border-network bg-network text-white" : "border-zinc-600")}>
                          {selected && <Check className="h-4 w-4" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold">{group.label}</span>
                          <span className="mt-1 block text-xs text-muted-foreground">{group.products.length} published products · {fieldCount} capability fields</span>
                        </span>
                        <span className="hidden text-xs font-semibold text-network sm:block">{selected ? "Included" : "Add family"}</span>
                      </button>
                    )
                  })}
                </div>

                <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-4 py-3">
                  <div><p className="text-sm font-medium">Capability family not listed?</p><p className="mt-1 text-xs text-muted-foreground">Publish its global schema in Product Specs before adding it to a supplier.</p></div>
                  <Button type="button" variant="outline" onClick={() => router.push("/product-specifications")} className="shrink-0 normal-case tracking-normal"><Plus />Product Specs</Button>
                </div>
                <FieldError message={errors.products} />
              </section>
            )}

            {step === 2 && (
              <section aria-labelledby="capabilities-step-title" className="space-y-5">
                <div className="flex items-center gap-3 border-b border-border pb-4">
                  <ListChecks className="h-5 w-5 text-info" />
                  <div>
                    <h2 id="capabilities-step-title" className="text-lg font-semibold">Supplier capabilities</h2>
                    <p className="text-sm text-muted-foreground">Record the values this supplier can actually fulfil. These values are applied to every published product covered by the family.</p>
                  </div>
                </div>
                {capabilityProduct && (
                  <div className="space-y-4">
                    <div className="grid gap-3 rounded-lg border border-border bg-zinc-950/30 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Capability family to configure</label>
                        <Select value={capabilityScope?.key || ""} onValueChange={(value) => { setCapabilityProductId(value); setCapabilityPage(0) }}>
                          <SelectTrigger className="h-11 text-sm"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {capabilityScopes.map((scope) => {
                              const completed = scope.product.supplier_fields.filter((field) => (productCapabilities[scope.productIds[0]]?.[field.key] || []).length > 0).length
                              return <SelectItem key={scope.key} value={scope.key}>{scope.label} · {completed}/{scope.product.supplier_fields.length}</SelectItem>
                            })}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="min-w-36">
                        <div className="mb-2 flex items-center justify-between text-xs"><span className="text-muted-foreground">Completed</span><span className="font-semibold text-foreground">{capabilityCompletedCount}/{capabilityProduct.supplier_fields.length}</span></div>
                        <div className="h-2 overflow-hidden rounded-full bg-zinc-800"><div className="h-full bg-info transition-all" style={{ width: `${capabilityProduct.supplier_fields.length ? (capabilityCompletedCount / capabilityProduct.supplier_fields.length) * 100 : 0}%` }} /></div>
                      </div>
                    </div>

                    <section className="rounded-lg border border-border bg-zinc-950/20 p-4 sm:p-5">
                      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                        <div><h3 className="text-base font-semibold text-foreground">{capabilityScope?.label || capabilityProduct.name}</h3><p className="mt-1 text-xs text-muted-foreground">{capabilityProduct.supplier_fields.length ? `Fields ${capabilityPage * CAPABILITY_PAGE_SIZE + 1}-${Math.min((capabilityPage + 1) * CAPABILITY_PAGE_SIZE, capabilityProduct.supplier_fields.length)} of ${capabilityProduct.supplier_fields.length} · applied to ${capabilityScope?.productIds.length || 1} products` : "No capability fields configured"}</p></div>
                        <Badge variant="info">Page {capabilityPage + 1} of {capabilityPageCount}</Badge>
                      </div>
                      {capabilityProduct.supplier_fields.length === 0 ? (
                        <p className="rounded-md border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-xs text-amber-200">No supplier capability fields are available. Review this product in Product Specs.</p>
                      ) : (
                        <div className="space-y-5">
                          {visibleCapabilityFields.map((field) => {
                            const selectedValues = productCapabilities[capabilityScope?.productIds[0] || capabilityProduct.id]?.[field.key] || []
                            return (
                              <div key={field.key} className="space-y-2">
                                <div className="flex items-center justify-between gap-3">
                                  <label className="text-sm font-medium">{field.label}{field.unit_type ? ` (${field.unit_type})` : ""}</label>
                                    {field.options.length > 0 && <button type="button" onClick={() => setScopeCapabilityValues(field.key, selectedValues.length === field.options.length ? [] : field.options)} className="text-xs font-semibold text-info hover:underline">{selectedValues.length === field.options.length ? "Clear" : "Select all"}</button>}
                                </div>
                                {field.options.length > 0 ? (
                                  <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto pr-1">
                                    {field.options.map((option) => {
                                      const selected = selectedValues.includes(option)
                                       return <button key={option} type="button" aria-pressed={selected} onClick={() => toggleScopeCapabilityOption(field.key, option)} className={cn("min-h-9 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors", selected ? "border-network bg-network/10 text-network" : "border-border bg-zinc-900/40 text-muted-foreground hover:text-foreground")}>{selected && <Check className="mr-1 inline h-3 w-3" />}{option}</button>
                                    })}
                                  </div>
                                ) : (
                                  <Input value={selectedValues.join(", ")} onChange={(event) => setScopeCapabilityValues(field.key, event.target.value.split(","))} placeholder="Values or range, for example M6-M20" className="h-11 text-sm" />
                                )}
                              </div>
                            )
                          })}
                        </div>
                      )}
                      {capabilityPageCount > 1 && (
                        <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
                          <Button type="button" variant="outline" onClick={() => setCapabilityPage((current) => Math.max(0, current - 1))} disabled={capabilityPage === 0}><ChevronLeft />Previous fields</Button>
                          <Button type="button" variant="outline" onClick={() => setCapabilityPage((current) => Math.min(capabilityPageCount - 1, current + 1))} disabled={capabilityPage >= capabilityPageCount - 1}>Next fields<ChevronRight /></Button>
                        </div>
                      )}
                    </section>
                  </div>
                )}
              </section>
            )}

            {step === 3 && (
              <section aria-labelledby="review-step-title" className="space-y-6">
                <div className="flex items-center gap-3 border-b border-border pb-4">
                  <Send className="h-5 w-5 text-success" />
                  <div>
                    <h2 id="review-step-title" className="text-lg font-semibold">Review and activate</h2>
                    <p className="text-sm text-muted-foreground">Confirm what Yaar will use when routing fastener inquiries.</p>
                  </div>
                </div>

                <dl className="grid gap-3 rounded-lg border border-border bg-zinc-950/30 p-4 sm:grid-cols-2">
                  <div><dt className="text-xs text-muted-foreground">Business</dt><dd className="mt-1 text-sm font-semibold">{shopName}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">WhatsApp</dt><dd className="mt-1 text-sm font-semibold">{normalizePhoneForApi(phone, countryCode)}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Shop area</dt><dd className="mt-1 flex items-center gap-1 text-sm font-semibold"><MapPin className="h-3.5 w-3.5 text-network" />{[area, location, postalCode].filter(Boolean).join(", ")}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Verified shop pin</dt><dd className="mt-1 text-sm font-semibold">{gps ? `${gps.latitude.toFixed(5)}, ${gps.longitude.toFixed(5)}` : "Not selected"}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Matching radius</dt><dd className="mt-1 text-sm font-semibold">{serviceRadiusKm} km</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Business type</dt><dd className="mt-1 text-sm font-semibold capitalize">{businessType}</dd></div>
                  <div className="sm:col-span-2"><dt className="text-xs text-muted-foreground">Capability coverage</dt><dd className="mt-2 flex flex-wrap gap-2">{selectedCapabilityGroups.map((group) => <Badge key={group.id} variant="network" className="normal-case tracking-normal">{group.label} · {group.products.length} products</Badge>)}</dd></div>
                </dl>

                <div className="space-y-3">
                  <span className="text-sm font-medium">Delivery available</span>
                  <div className="inline-grid grid-cols-2 overflow-hidden rounded-md border border-border" role="radiogroup" aria-label="Delivery available">
                    {[true, false].map((value) => (
                      <button key={String(value)} type="button" role="radio" aria-checked={deliveryAvailable === value} onClick={() => setDeliveryAvailable(value)} className={cn("h-11 min-w-28 border-r border-border px-4 text-sm font-medium last:border-r-0", deliveryAvailable === value ? "bg-network text-white" : "bg-zinc-900/40 text-muted-foreground")}>{value ? "Yes" : "No"}</button>
                    ))}
                  </div>
                </div>

                {deliveryAvailable && (
                  <div className="space-y-5">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <label htmlFor="service-radius" className="text-sm font-medium">Service radius</label>
                        <span className="text-sm font-semibold text-network">{serviceRadiusKm} km</span>
                      </div>
                      <input
                        id="service-radius"
                        type="range"
                        min="5"
                        max="200"
                        step="5"
                        value={serviceRadiusKm}
                        onChange={(event) => setServiceRadiusKm(Number(event.target.value))}
                        className="w-full accent-teal-500"
                      />
                      <p className="text-xs text-muted-foreground">Only buyers inside this distance from the verified shop pin are eligible.</p>
                    </div>
                    <div className="space-y-2">
                    <label htmlFor="service-city" className="text-sm font-medium">Additional cities served <span className="text-muted-foreground">(optional)</span></label>
                    <div className="flex gap-2">
                      <Input id="service-city" value={cityInput} onChange={(event) => setCityInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === ",") { event.preventDefault(); addCity() } }} placeholder="Add a city" className="h-11 text-sm" />
                      <Button type="button" variant="outline" onClick={addCity} className="h-11 normal-case tracking-normal"><Plus /> Add</Button>
                    </div>
                    {citiesServed.length > 0 && <div className="flex flex-wrap gap-2 pt-1">{citiesServed.map((city) => <Badge key={city} variant="outline" className="gap-1 normal-case tracking-normal">{city}<button type="button" onClick={() => setCitiesServed((current) => current.filter((item) => item !== city))} aria-label={`Remove ${city}`}><X className="h-3 w-3" /></button></Badge>)}</div>}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <label htmlFor="internal-notes" className="text-sm font-medium">Internal notes <span className="text-muted-foreground">(optional)</span></label>
                  <textarea id="internal-notes" value={notes} onChange={(event) => setNotes(event.target.value)} rows={4} placeholder="Verification context or anything the sourcing team should know" className="w-full rounded-md border border-border bg-zinc-900/50 px-3 py-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-ring focus:ring-1 focus:ring-ring" disabled={loading} />
                </div>

                <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-4 py-3">
                  <p className="text-sm font-medium text-emerald-300">Ready for routing</p>
                  <p className="mt-1 text-xs text-muted-foreground">Activation makes this supplier eligible for matching immediately. Save as draft if verification is still pending.</p>
                </div>
              </section>
            )}
          </CardContent>

          <footer className="flex flex-col-reverse gap-3 border-t border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
            <Button type="button" variant="ghost" onClick={() => submit("save_draft")} disabled={loading} className="h-11 normal-case tracking-normal sm:w-auto">
              {loading ? <Loader2 className="animate-spin" /> : <Save />}
              {editingSupplier?.supplier.is_active ? "Save changes" : "Save draft"}
            </Button>
            <div className="flex gap-2">
              {step > 0 && <Button type="button" variant="outline" onClick={() => { setErrors({}); setStep((current) => current - 1) }} disabled={loading} className="h-11 flex-1 normal-case tracking-normal sm:flex-none"><ChevronLeft /> Back</Button>}
              {step < STEPS.length - 1 ? (
                <Button type="button" variant="orange" onClick={continueToNextStep} disabled={loading || optionsLoading} className="h-11 flex-1 normal-case tracking-normal sm:flex-none">Continue <ChevronRight /></Button>
              ) : (
                <Button type="button" variant="orange" onClick={() => submit("activate")} disabled={loading} className="h-11 flex-1 normal-case tracking-normal sm:flex-none">{loading ? <Loader2 className="animate-spin" /> : <Send />} {editId ? "Save and activate" : "Create and activate"}</Button>
              )}
            </div>
          </footer>
        </Card>
        </div>
        </div>
      </div>
    </PageTransition>
  )
}
