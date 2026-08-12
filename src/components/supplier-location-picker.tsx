"use client"

import { useEffect, useMemo, useState } from "react"
import L from "leaflet"
import { LocateFixed } from "lucide-react"
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet"

export type SupplierCoordinates = {
  latitude: number
  longitude: number
  accuracy?: number
}

type Props = {
  value: SupplierCoordinates | null
  onChange: (coordinates: SupplierCoordinates) => void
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

function MapPositionSync({ value }: { value: SupplierCoordinates | null }) {
  const map = useMap()
  useEffect(() => {
    if (value) map.setView([value.latitude, value.longitude], Math.max(map.getZoom(), 15))
  }, [map, value])
  return null
}

export default function SupplierLocationPicker({ value, onChange, disabled }: Props) {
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
          <MapPositionSync value={value} />
          {value ? (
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
    </div>
  )
}
