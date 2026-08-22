"use client"

import { useEffect, useMemo, useState } from "react"
import L from "leaflet"
import { LocateFixed } from "lucide-react"
import { Circle, MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet"

export type SupplierCoordinates = {
  latitude: number
  longitude: number
  accuracy?: number
}

type Props = {
  value: SupplierCoordinates | null
  onChange: (coordinates: SupplierCoordinates) => void
  radiusKm?: number
  onRadiusChange?: (radiusKm: number) => void
  disabled?: boolean
}

const DEFAULT_CENTER: [number, number] = [23.0225, 72.5714]

function MapClickHandler({ onChange }: Pick<Props, "onChange">) {
  useMapEvents({
    click(event) {
      onChange({ latitude: event.latlng.lat, longitude: event.latlng.lng })
    },
  })
  return null
}

function MapPositionSync({ value, radiusKm }: { value: SupplierCoordinates | null; radiusKm: number }) {
  const map = useMap()
  useEffect(() => {
    if (!value) return
    const bounds = L.latLng(value.latitude, value.longitude).toBounds(Math.max(500, radiusKm * 2000))
    map.fitBounds(bounds, { padding: [24, 24], maxZoom: 15 })
  }, [map, radiusKm, value])
  return null
}

export default function SupplierLocationPicker({ value, onChange, radiusKm = 50, onRadiusChange, disabled }: Props) {
  const [locating, setLocating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const markerIcon = useMemo(
    () => L.divIcon({
      className: "yaar-map-pin",
      html: '<span aria-hidden="true"></span>',
      iconAnchor: [14, 28],
      iconSize: [28, 28],
    }),
    [],
  )

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError("This browser cannot access location. Click the shop position on the map instead.")
      return
    }
    setLocating(true)
    setError(null)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        onChange({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
        })
        setLocating(false)
      },
      () => {
        setError("Location was unavailable. Search visually and click the exact shop position on the map.")
        setLocating(false)
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium">Verified shop pin <span className="text-primary">*</span></p>
          <p className="mt-1 text-xs text-muted-foreground">Click the map or drag the pin to the supplier&apos;s exact shop entrance.</p>
        </div>
        <button
          type="button"
          onClick={useCurrentLocation}
          disabled={disabled || locating}
          className="inline-flex h-10 items-center gap-2 rounded-md border border-border px-3 text-sm font-medium text-foreground transition-colors hover:border-primary disabled:opacity-50"
        >
          <LocateFixed className="h-4 w-4 text-primary" />
          {locating ? "Locating..." : "Use this device"}
        </button>
      </div>
      <div className="h-72 overflow-hidden rounded-md border border-border bg-zinc-950">
        <MapContainer center={value ? [value.latitude, value.longitude] : DEFAULT_CENTER} zoom={value ? 15 : 11} className="h-full w-full" scrollWheelZoom>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapClickHandler onChange={onChange} />
          <MapPositionSync value={value} radiusKm={radiusKm} />
          {value ? (
            <>
              <Circle
                center={[value.latitude, value.longitude]}
                radius={radiusKm * 1000}
                pathOptions={{ color: "#f97316", fillColor: "#f97316", fillOpacity: 0.11, weight: 2 }}
              />
              <Marker
                position={[value.latitude, value.longitude]}
                icon={markerIcon}
                draggable={!disabled}
                eventHandlers={{
                  dragend(event) {
                    const position = event.target.getLatLng()
                    onChange({ latitude: position.lat, longitude: position.lng })
                  },
                }}
              />
            </>
          ) : null}
        </MapContainer>
      </div>
      <div className="flex min-h-5 items-center justify-between gap-3 text-xs">
        <span className={value ? "text-emerald-400" : "text-muted-foreground"}>
          {value ? "Shop location confirmed" : "No shop location selected"}
        </span>
        {value ? <span className="font-mono text-muted-foreground">{value.latitude.toFixed(6)}, {value.longitude.toFixed(6)}</span> : null}
      </div>
      {error ? <p className="text-sm text-red-400" role="alert">{error}</p> : null}
      {onRadiusChange ? (
        <div className="grid gap-3 border-t border-border pt-3 sm:grid-cols-[1fr_110px] sm:items-end">
          <label className="block">
            <span className="flex items-center justify-between gap-3 text-sm font-medium">
              Service radius
              <span className="text-xs font-semibold text-primary">{radiusKm} km</span>
            </span>
            <input
              type="range"
              min="1"
              max="200"
              step="1"
              value={radiusKm}
              onChange={(event) => onRadiusChange(Number(event.target.value))}
              disabled={disabled}
              className="mt-3 h-2 w-full cursor-pointer accent-[#f97316] disabled:opacity-50"
              aria-label="Supplier service radius in kilometres"
            />
          </label>
          <label className="text-xs text-muted-foreground">
            Exact radius
            <div className="mt-1 flex h-10 overflow-hidden rounded-md border border-border bg-zinc-900/40">
              <input
                type="number"
                min="1"
                max="500"
                value={radiusKm}
                onChange={(event) => onRadiusChange(Math.max(1, Math.min(500, Number(event.target.value) || 1)))}
                disabled={disabled}
                className="min-w-0 flex-1 bg-transparent px-3 text-sm text-foreground outline-none"
              />
              <span className="flex items-center border-l border-border px-2 text-xs">km</span>
            </div>
          </label>
        </div>
      ) : null}
    </div>
  )
}
