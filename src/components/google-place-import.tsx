"use client"

import { useState } from "react"
import { ExternalLink, Link2, Loader2, MapPinned } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { api, type SupplierPlace } from "@/lib/api"

type Props = {
  value: string
  onChange: (value: string) => void
  onResolved: (place: SupplierPlace) => void
  place?: SupplierPlace | null
  disabled?: boolean
}

export default function GooglePlaceImport({ value, onChange, onResolved, place, disabled }: Props) {
  const [resolving, setResolving] = useState(false)

  const resolve = async () => {
    if (!value.trim()) {
      toast.error("Paste the supplier's Google Maps shop link")
      return
    }
    setResolving(true)
    try {
      const result = await api.resolveGoogleMapsPlace(value.trim())
      onResolved(result)
      toast.success(result.resolved_by === "places_api" ? "Shop details imported" : "Shop pin imported")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not import this Maps link")
    } finally {
      setResolving(false)
    }
  }

  return (
    <div className="space-y-3">
      <div>
        <label htmlFor="google-shop-link" className="text-sm font-medium">Google Maps shop link</label>
        <p className="mt-1 text-xs text-muted-foreground">Paste the business listing, not a generic area pin.</p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <Link2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="google-shop-link"
            type="url"
            inputMode="url"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder="https://maps.app.goo.gl/..."
            className="h-11 pl-9"
            disabled={disabled || resolving}
          />
        </div>
        <Button type="button" variant="outline" onClick={resolve} disabled={disabled || resolving || !value.trim()} className="h-11">
          {resolving ? <Loader2 className="animate-spin" /> : <MapPinned />}
          Import shop
        </Button>
      </div>
      {place ? (
        <div className="flex flex-col gap-3 border-l-2 border-emerald-500 bg-emerald-500/5 px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">{place.display_name || "Shop pin imported"}</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">{place.formatted_address || `${place.latitude.toFixed(6)}, ${place.longitude.toFixed(6)}`}</p>
            <p className="mt-1 text-[11px] text-emerald-400">
              {place.resolved_by === "places_api" ? "Verified from Google Places" : "Coordinates read from the Maps link; review address fields"}
            </p>
          </div>
          {place.maps_url ? (
            <a href={place.maps_url} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-primary hover:underline">
              Open listing <ExternalLink className="h-3.5 w-3.5" />
            </a>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
