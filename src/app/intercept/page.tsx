"use client"

import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Play, Download, Terminal, CheckCircle2, AlertTriangle, HelpCircle, MapPin, Building2, ShieldCheck, ChevronRight } from "lucide-react"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell
} from "@/components/ui/table"

const CITY_GIDC_MAP: Record<string, string[]> = {
  Ahmedabad: ["Vatva GIDC", "Odhav GIDC", "Naroda GIDC", "Kathwada GIDC"],
  Surat: ["Sachin GIDC", "Ichchhapor", "Pandesara"],
  Rajkot: ["Aji GIDC", "Metoda GIDC", "Shapar Veraval"]
}

export default function InterceptPage() {
  const [targetCity, setTargetCity] = useState("Ahmedabad")
  const [running, setRunning] = useState(false)
  const [logs, setLogs] = useState<string[]>([])
  const [leads, setLeads] = useState<any[]>([])
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null)

  const handleRun = async () => {
    setRunning(true)
    setLogs([`[INIT] Launching Intercept pipeline targeting ${targetCity}...`])
    setLeads([])
    setDownloadUrl(null)

    try {
      const response = await fetch("/api/intercept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ city: targetCity })
      })
      const data = await response.json()
      
      if (data.success) {
        setLogs(data.logs)
        setLeads(data.leads)
        setDownloadUrl(data.downloadUrl)
      } else {
        setLogs((prev) => [...prev, `[ERROR] Pipeline failed: ${data.error}`])
      }
    } catch (err: any) {
      setLogs((prev) => [...prev, `[ERROR] Network error: ${err.message}`])
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-zinc-100 uppercase bg-gradient-to-r from-white to-zinc-400 bg-clip-text text-transparent">B2B Intercept Pipeline</h1>
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-400 mt-1.5">Geographical scoping, boundary verification, and supplier lead mining.</p>
        </div>
      </div>

      <Separator className="bg-white/5" />

      {/* Main Scoping Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Scope Settings */}
        <Card className="glass-panel border-white/5 bg-zinc-950/45 shadow-2xl">
          <CardHeader className="pb-4">
            <CardTitle className="text-zinc-100 text-sm font-black uppercase tracking-wider flex items-center gap-2">
              <MapPin className="text-primary animate-pulse" size={16} />
              Geographic Scope Config
            </CardTitle>
            <CardDescription className="text-xs text-zinc-450">Select boundary constraints and cluster mappings.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Target City Selector */}
            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Target City</label>
              <div className="grid grid-cols-3 gap-2">
                {Object.keys(CITY_GIDC_MAP).map((city) => (
                  <button
                    key={city}
                    onClick={() => setTargetCity(city)}
                    disabled={running}
                    className={`py-2 px-3 text-xs font-bold border rounded-lg transition-all cursor-pointer ${
                      targetCity === city
                        ? "bg-primary border-primary text-white shadow-lg shadow-orange-500/20"
                        : "bg-zinc-900/30 border-white/5 text-zinc-400 hover:border-zinc-700 hover:text-white"
                    }`}
                  >
                    {city}
                  </button>
                ))}
              </div>
            </div>

            {/* Target Hub Corridors */}
            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Active GIDC Hub Corridors</label>
              <div className="space-y-1.5">
                {CITY_GIDC_MAP[targetCity].map((zone) => (
                  <div key={zone} className="flex items-center gap-2 px-3 py-2 border border-white/5 rounded-lg bg-zinc-900/50 text-xs text-zinc-300">
                    <Building2 size={12} className="text-zinc-500" />
                    <span>{zone}</span>
                    <Badge variant="secondary" className="ml-auto text-[9px] font-black bg-zinc-800 text-zinc-300 border border-white/5">
                      Isolated
                    </Badge>
                  </div>
                ))}
              </div>
            </div>

            <Button
              onClick={handleRun}
              disabled={running}
              variant="orange"
              className="w-full flex items-center justify-center gap-2"
            >
              <Play size={14} className={running ? "animate-pulse" : ""} />
              <span>{running ? "Running Intercept..." : "Dispatch Pipeline"}</span>
            </Button>
          </CardContent>
        </Card>

        {/* Right Column: Logging Output Terminal (Span 2) */}
        <Card className="glass-panel border-white/5 bg-zinc-950/45 shadow-2xl lg:col-span-2 flex flex-col justify-between">
          <CardHeader className="pb-2">
            <CardTitle className="text-zinc-100 text-sm font-black uppercase tracking-wider flex items-center gap-2">
              <Terminal className="text-primary animate-pulse" size={16} />
              Real-Time Transactional Log
            </CardTitle>
            <CardDescription className="text-xs text-zinc-450">Console feedback showing double-entry validation and filter logs.</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col min-h-[220px]">
            <div className="flex-1 w-full bg-black/80 text-zinc-300 font-mono text-[11px] p-4 rounded-xl border border-white/5 overflow-y-auto max-h-[260px] space-y-1 select-text shadow-inner">
              {logs.length === 0 ? (
                <div className="text-zinc-600 flex items-center justify-center h-full pt-16">
                  Ready to dispatch. Select a city and click "Dispatch Pipeline".
                </div>
              ) : (
                logs.map((log, i) => (
                  <div
                    key={i}
                    className={
                      log.startsWith("[ERROR]")
                        ? "text-rose-400"
                        : log.startsWith("[SUCCESS]")
                        ? "text-emerald-400 font-bold"
                        : log.includes("[WARN]")
                        ? "text-amber-400"
                        : log.includes("[LOG]")
                        ? "text-primary font-bold"
                        : ""
                    }
                  >
                    {log}
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Captured Leads Grid & Tables */}
      <AnimatePresence mode="wait">
        {leads.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            <Card className="glass-panel border-white/5 bg-zinc-950/45 shadow-2xl">
              <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4">
                <div>
                  <CardTitle className="text-zinc-100 text-sm font-black uppercase tracking-wider flex items-center gap-2">
                    <ShieldCheck className="text-emerald-400 animate-pulse" size={16} />
                    Verified Lead Intercepts ({leads.length})
                  </CardTitle>
                  <CardDescription className="text-xs text-zinc-450">Double-entry validated profiles mapped to engineering filters.</CardDescription>
                </div>
                {downloadUrl && (
                  <a
                    href={downloadUrl}
                    download
                    className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-xs font-black uppercase tracking-wider transition-colors border border-white/5 bg-zinc-900/30 text-zinc-300 shadow-sm hover:bg-white/5 hover:text-white duration-150 h-9 px-4 py-2 cursor-pointer"
                  >
                    <Download size={14} />
                    <span>Download CSV Payload</span>
                  </a>
                )}
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader className="border-b border-white/5 bg-zinc-900/40">
                    <TableRow className="border-b border-white/5 hover:bg-transparent">
                      <TableHead className="text-zinc-400 font-bold uppercase tracking-wider text-[10px]">Business Name</TableHead>
                      <TableHead className="text-zinc-400 font-bold uppercase tracking-wider text-[10px]">GIDC Area</TableHead>
                      <TableHead className="text-zinc-400 font-bold uppercase tracking-wider text-[10px]">Phone</TableHead>
                      <TableHead className="text-zinc-400 font-bold uppercase tracking-wider text-[10px] text-center">Rating</TableHead>
                      <TableHead className="text-zinc-400 font-bold uppercase tracking-wider text-[10px] text-center">Reviews</TableHead>
                      <TableHead className="text-zinc-400 font-bold uppercase tracking-wider text-[10px] text-right">Engineering Profile</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {leads.map((lead, i) => (
                      <TableRow key={i} className="hover:bg-white/5 border-b border-white/5 transition-all text-xs text-zinc-300">
                        <TableCell className="font-semibold text-zinc-100">{lead.business_name}</TableCell>
                        <TableCell className="text-xs text-zinc-400">{lead.gidc_zone}</TableCell>
                        <TableCell className="text-xs font-mono text-zinc-300">{lead.phone}</TableCell>
                        <TableCell className="text-xs text-center font-bold text-amber-400">{lead.rating} ★</TableCell>
                        <TableCell className="text-xs text-center text-zinc-400">{lead.reviews_count}</TableCell>
                        <TableCell className="text-right">
                          {lead.is_engineering_profile === "TRUE" ? (
                            <Badge className="bg-primary text-white hover:bg-primary/95 font-black text-[9px] shadow-md shadow-orange-500/10">
                              Active Engineering
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-zinc-400 border-white/10 font-semibold text-[9px]">
                              Standard Supplier
                            </Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
