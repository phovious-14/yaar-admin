"use client"

import { Fragment, useEffect, useMemo, useState } from "react"
import L from "leaflet"
import { ExternalLink, MapPin, Search } from "lucide-react"
import { Circle, MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet"

import { Input } from "@/components/ui/input"
import type { SupplierNetwork } from "@/lib/api"
import { cn } from "@/lib/utils"

const DEFAULT_CENTER: [number, number] = [23.0225, 72.5714]

function FitVisibleSuppliers({ suppliers }: { suppliers: SupplierNetwork["suppliers"] }) {
  const map = useMap()
  useEffect(() => {
    if (!suppliers.length) return
    const bounds = L.latLngBounds(suppliers.map((supplier) => [supplier.place.latitude, supplier.place.longitude]))
    if (suppliers.length === 1) map.setView(bounds.getCenter(), 12)
    else map.fitBounds(bounds.pad(0.2), { maxZoom: 13 })
  }, [map, suppliers])
  return null
}

function supplierIcon(active: boolean, approved: boolean) {
  const color = !approved ? "#f59e0b" : active ? "#10b981" : "#71717a"
  return L.divIcon({
    className: "yaar-network-marker",
    html: `<span style="background:${color}"><i></i></span>`,
    iconAnchor: [14, 28],
    iconSize: [28, 28],
  })
}

export default function SupplierNetworkMap({ network }: { network: SupplierNetwork }) {
  const [query, setQuery] = useState("")
  const [status, setStatus] = useState<"all" | "active" | "inactive">("all")
  const visibleSuppliers = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    return network.suppliers.filter((supplier) => {
      if (status === "active" && !supplier.is_active) return false
      if (status === "inactive" && supplier.is_active) return false
      if (!normalizedQuery) return true
      const place = supplier.place
      return [supplier.shop_name, place.area, place.city, place.postal_code, place.formatted_address]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(normalizedQuery))
    })
  }, [network.suppliers, query, status])

  return (
    <div>
      <div className="grid gap-px overflow-hidden border-y border-border bg-border sm:grid-cols-4">
        {[
          ["Mapped", network.summary.mapped_suppliers],
          ["Active coverage", network.summary.active_mapped_suppliers],
          ["Missing pins", network.summary.unmapped_suppliers],
          ["Average radius", `${network.summary.average_radius_km} km`],
        ].map(([label, value]) => (
          <div key={label} className="bg-card px-4 py-3">
            <p className="text-[10px] font-semibold uppercase text-muted-foreground">{label}</p>
            <p className="mt-1 text-lg font-bold text-foreground">{value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3 border-b border-border px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search shop, area, city, pincode" className="h-10 pl-9" />
        </div>
        <div className="inline-flex self-start rounded-md border border-border p-1" aria-label="Supplier map status filter">
          {(["all", "active", "inactive"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setStatus(option)}
              className={cn(
                "h-8 px-3 text-xs font-semibold capitalize",
                status === option ? "bg-zinc-800 text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      <div className="relative h-[520px] min-h-[420px] bg-zinc-950">
        <MapContainer center={DEFAULT_CENTER} zoom={10} className="h-full w-full" scrollWheelZoom>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FitVisibleSuppliers suppliers={visibleSuppliers} />
          {visibleSuppliers.map((supplier) => {
            const approved = supplier.verification_status === "approved"
            const color = !approved ? "#f59e0b" : supplier.is_active ? "#10b981" : "#71717a"
            return (
              <Fragment key={supplier.id}>
                <Circle
                  center={[supplier.place.latitude, supplier.place.longitude]}
                  radius={(supplier.place.service_radius_km || 50) * 1000}
                  pathOptions={{ color, fillColor: color, fillOpacity: supplier.is_active ? 0.09 : 0.035, weight: 1.5 }}
                />
                <Marker
                  position={[supplier.place.latitude, supplier.place.longitude]}
                  icon={supplierIcon(supplier.is_active, approved)}
                >
                  <Popup minWidth={240}>
                    <div className="space-y-2 text-zinc-900">
                      <div>
                        <p className="text-sm font-bold">{supplier.shop_name}</p>
                        <p className="mt-1 text-xs leading-4 text-zinc-600">{supplier.place.formatted_address || [supplier.place.area, supplier.place.city, supplier.place.postal_code].filter(Boolean).join(", ")}</p>
                      </div>
                      <div className="grid grid-cols-2 gap-2 border-y border-zinc-200 py-2 text-xs">
                        <span><b>{supplier.place.service_radius_km} km</b><br />service radius</span>
                        <span><b>{supplier.product_count}</b><br />products</span>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <a href={`/suppliers/${supplier.id}`} className="font-semibold text-orange-600">Supplier profile</a>
                        {supplier.place.maps_url ? <a href={supplier.place.maps_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-zinc-600">Maps <ExternalLink className="h-3 w-3" /></a> : null}
                      </div>
                    </div>
                  </Popup>
                </Marker>
              </Fragment>
            )
          })}
        </MapContainer>
        <div className="pointer-events-none absolute bottom-4 left-4 z-[500] border border-border bg-zinc-950/90 px-3 py-2 text-[10px] text-zinc-300 shadow-lg backdrop-blur">
          <p className="mb-1.5 flex items-center gap-1.5 font-semibold"><MapPin className="h-3 w-3 text-primary" /> Supplier coverage</p>
          <div className="flex gap-3"><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-emerald-500" />Active</span><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-amber-500" />Pending</span><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-zinc-500" />Inactive</span></div>
        </div>
        {visibleSuppliers.length === 0 ? (
          <div className="pointer-events-none absolute inset-0 z-[500] flex items-center justify-center bg-zinc-950/50">
            <p className="border border-border bg-zinc-950 px-4 py-3 text-sm text-zinc-300">No mapped suppliers match this filter.</p>
          </div>
        ) : null}
      </div>
    </div>
  )
}
