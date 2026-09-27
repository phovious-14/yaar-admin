"use client"

import { useEffect, useMemo } from "react"
import L from "leaflet"
import { Circle, MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet"

export type DiscoveryCenter = { latitude: number; longitude: number }

function ClickHandler({ onChange }: { onChange: (center: DiscoveryCenter) => void }) {
  useMapEvents({
    click(event) {
      onChange({ latitude: event.latlng.lat, longitude: event.latlng.lng })
    },
  })
  return null
}

function ViewSync({ center, radiusKm }: { center: DiscoveryCenter; radiusKm: number }) {
  const map = useMap()
  useEffect(() => {
    map.fitBounds(L.latLng(center.latitude, center.longitude).toBounds(Math.max(1500, radiusKm * 2200)), {
      padding: [28, 28],
      maxZoom: 14,
    })
  }, [center, map, radiusKm])
  return null
}

export default function SupplierDiscoveryMap({
  center,
  radiusKm,
  onChange,
}: {
  center: DiscoveryCenter
  radiusKm: number
  onChange: (center: DiscoveryCenter) => void
}) {
  const markerIcon = useMemo(
    () => L.divIcon({
      className: "yaar-map-pin",
      html: '<span aria-hidden="true"></span>',
      iconAnchor: [14, 28],
      iconSize: [28, 28],
    }),
    [],
  )

  return (
    <MapContainer center={[center.latitude, center.longitude]} zoom={11} className="h-full w-full" scrollWheelZoom>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <ClickHandler onChange={onChange} />
      <ViewSync center={center} radiusKm={radiusKm} />
      <Circle
        center={[center.latitude, center.longitude]}
        radius={radiusKm * 1000}
        pathOptions={{ color: "#14b8a6", fillColor: "#14b8a6", fillOpacity: 0.12, weight: 2 }}
      />
      <Marker
        position={[center.latitude, center.longitude]}
        icon={markerIcon}
        draggable
        eventHandlers={{
          dragend(event) {
            const position = event.target.getLatLng()
            onChange({ latitude: position.lat, longitude: position.lng })
          },
        }}
      />
    </MapContainer>
  )
}
