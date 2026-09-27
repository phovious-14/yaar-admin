"use client"

import dynamic from "next/dynamic"
import { useMemo, useState } from "react"
import { Check, Clipboard, Download, ExternalLink, LocateFixed, Phone, Radar, RotateCcw, Search, ShieldCheck } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { api, type SupplierDiscoveryResult } from "@/lib/api"

const SupplierDiscoveryMap = dynamic(() => import("@/components/supplier-discovery-map"), { ssr: false })

const DEFAULT_CENTER = { latitude: 23.0225, longitude: 72.5714 }

function csvCell(value: string) {
  return `"${value.replaceAll('"', '""')}"`
}

export default function SupplierDiscoveryPage() {
  const [center, setCenter] = useState(DEFAULT_CENTER)
  const [radiusKm, setRadiusKm] = useState(10)
  const [query, setQuery] = useState("fastener suppliers")
  const [results, setResults] = useState<SupplierDiscoveryResult[]>([])
  const [searching, setSearching] = useState(false)
  const [locating, setLocating] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [withPhoneOnly, setWithPhoneOnly] = useState(false)

  const phoneCount = useMemo(() => results.filter((result) => result.phone_number).length, [results])
  const visibleResults = useMemo(
    () => withPhoneOnly ? results.filter((result) => result.phone_number) : results,
    [results, withPhoneOnly],
  )

  const locate = () => {
    if (!navigator.geolocation) {
      toast.error("Location is not available in this browser")
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCenter({ latitude: position.coords.latitude, longitude: position.coords.longitude })
        setLocating(false)
      },
      () => {
        toast.error("Could not read this device location")
        setLocating(false)
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    )
  }

  const search = async () => {
    if (query.trim().length < 2) {
      toast.error("Enter a supplier type to search")
      return
    }
    setSearching(true)
    try {
      const response = await api.discoverSupplierPlaces({
        ...center,
        radius_km: radiusKm,
        query: query.trim(),
        max_results: 20,
      })
      setResults(response.items)
      toast.success(`${response.count} suppliers found inside ${radiusKm} km`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Supplier search failed")
    } finally {
      setSearching(false)
    }
  }

  const copyPhone = async (result: SupplierDiscoveryResult) => {
    if (!result.phone_number) return
    await navigator.clipboard.writeText(result.phone_number)
    setCopiedId(result.place_id)
    window.setTimeout(() => setCopiedId(null), 1600)
  }

  const clearResults = () => {
    setResults([])
    setCopiedId(null)
    setWithPhoneOnly(false)
  }

  const downloadLeadWorklist = () => {
    const rows = [
      ["google_place_id", "google_maps_url", "contact_status", "owner", "notes"],
      ...visibleResults.map((result) => [
        result.place_id,
        `https://www.google.com/maps/search/?api=1&query=place&query_place_id=${encodeURIComponent(result.place_id)}`,
        "not_contacted",
        "",
        "",
      ]),
    ]
    const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n")
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }))
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = `supplier-lead-worklist-${new Date().toISOString().slice(0, 10)}.csv`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6">
      <header className="flex flex-col justify-between gap-4 border-b border-border pb-5 lg:flex-row lg:items-end">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase text-network"><Radar className="h-4 w-4" /> Supplier lead discovery</div>
          <h1 className="text-3xl font-black text-foreground">Extract Supplier Numbers</h1>
          <p className="mt-2 max-w-3xl text-sm text-muted-foreground">Pin an area, set the radius, and find relevant supplier phone numbers. Business details stay only in this browser session and are never written to Yaar&apos;s database.</p>
        </div>
        <div className="flex items-center gap-2 rounded-md border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-xs text-emerald-300">
          <ShieldCheck className="h-4 w-4" /> Temporary session data
        </div>
      </header>

      <section className="grid overflow-hidden rounded-lg border border-border bg-card/40 lg:grid-cols-[370px_minmax(0,1fr)]">
        <div className="space-y-5 border-b border-border p-5 lg:border-b-0 lg:border-r">
          <div>
            <label htmlFor="supplier-query" className="text-sm font-semibold">Business search</label>
            <p className="mt-1 text-xs text-muted-foreground">Use a focused category, such as fastener suppliers or industrial hardware stores.</p>
            <Input id="supplier-query" value={query} onChange={(event) => setQuery(event.target.value)} className="mt-3" placeholder="fastener suppliers" />
          </div>

          <div>
            <div className="flex items-center justify-between gap-4">
              <label htmlFor="supplier-radius" className="text-sm font-semibold">Search radius</label>
              <span className="font-mono text-sm text-network">{radiusKm} km</span>
            </div>
            <input id="supplier-radius" type="range" min="1" max="50" value={radiusKm} onChange={(event) => setRadiusKm(Number(event.target.value))} className="mt-3 h-2 w-full accent-teal-500" />
            <div className="mt-2 flex justify-between text-[10px] text-muted-foreground"><span>1 km</span><span>50 km max</span></div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs text-muted-foreground">Latitude<Input type="number" value={center.latitude} onChange={(event) => setCenter((current) => ({ ...current, latitude: Number(event.target.value) }))} className="mt-1 font-mono" /></label>
            <label className="text-xs text-muted-foreground">Longitude<Input type="number" value={center.longitude} onChange={(event) => setCenter((current) => ({ ...current, longitude: Number(event.target.value) }))} className="mt-1 font-mono" /></label>
          </div>

          <Button type="button" variant="outline" onClick={locate} disabled={locating} className="w-full"><LocateFixed />{locating ? "Locating..." : "Use this device"}</Button>
          <Button type="button" onClick={search} disabled={searching} className="w-full"><Search />{searching ? "Searching..." : "Find suppliers"}</Button>
          <p className="text-xs leading-5 text-muted-foreground">Search returns at most 20 Google Places results. Yaar applies a hard distance check after Google&apos;s location-biased search.</p>
        </div>

        <div className="h-[440px] min-w-0 bg-zinc-950">
          <SupplierDiscoveryMap center={center} radiusKm={radiusKm} onChange={setCenter} />
        </div>
      </section>

      <section className="overflow-hidden rounded-lg border border-border bg-card/40">
        <div className="flex flex-col justify-between gap-3 border-b border-border p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-bold">Temporary results</h2>
            <p className="mt-1 text-xs text-muted-foreground">{visibleResults.length} shown · {phoneCount} of {results.length} have a listed phone number</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border border-border px-3 text-xs font-semibold text-muted-foreground hover:text-foreground">
              <input type="checkbox" checked={withPhoneOnly} onChange={(event) => setWithPhoneOnly(event.target.checked)} className="accent-teal-500" />
              <Phone className="h-3.5 w-3.5" /> With phone only
            </label>
            <Button type="button" variant="outline" onClick={clearResults} disabled={!results.length}><RotateCcw />Clear</Button>
            <Button type="button" variant="outline" onClick={downloadLeadWorklist} disabled={!visibleResults.length} title="Exports reusable Place IDs and Maps links without storing restricted Google business details"><Download />Download lead worklist</Button>
          </div>
        </div>

        {visibleResults.length ? (
          <Table>
            <TableHeader><TableRow><TableHead>Supplier</TableHead><TableHead>Phone number</TableHead><TableHead>Address</TableHead><TableHead>Distance</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
            <TableBody>
              {visibleResults.map((result) => (
                <TableRow key={result.place_id}>
                  <TableCell><p className="font-semibold">{result.supplier_name}</p><p className="mt-1 font-mono text-[10px] text-muted-foreground">{result.place_id}</p></TableCell>
                  <TableCell>{result.phone_number ? <button type="button" onClick={() => copyPhone(result)} className="inline-flex items-center gap-2 font-mono text-network hover:underline">{result.phone_number}{copiedId === result.place_id ? <Check className="h-3.5 w-3.5" /> : <Clipboard className="h-3.5 w-3.5" />}</button> : <span className="text-muted-foreground">Not listed</span>}</TableCell>
                  <TableCell className="max-w-sm text-muted-foreground">{result.formatted_address || "Address unavailable"}</TableCell>
                  <TableCell className="font-mono">{result.distance_km.toFixed(1)} km</TableCell>
                  <TableCell className="text-right">{result.location_link ? <Button type="button" size="sm" variant="outline" onClick={() => window.open(result.location_link!, "_blank", "noopener,noreferrer")}>Open Maps<ExternalLink /></Button> : null}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <div className="flex min-h-52 flex-col items-center justify-center px-6 text-center">
            <Radar className="h-8 w-8 text-muted-foreground" />
            <p className="mt-3 font-semibold">{results.length ? "No listed phone numbers in these results" : "Choose an area and run a search"}</p>
            <p className="mt-1 text-sm text-muted-foreground">{results.length ? "Turn off the phone filter to review every matching place." : "Results disappear when this page is refreshed or closed."}</p>
          </div>
        )}
        <div className="flex flex-col justify-between gap-2 border-t border-border bg-blue-500/5 px-5 py-3 text-xs leading-5 text-blue-200 sm:flex-row sm:items-center">
          <span>Names, phone numbers, and addresses are displayed only for this session. The worklist exports reusable Place IDs and Maps links; Google business details are not bulk-stored.</span>
          <span translate="no" className="shrink-0 whitespace-nowrap font-sans text-[12px] font-normal tracking-normal text-[#5e5e5e]">Google Maps</span>
        </div>
      </section>
    </div>
  )
}
