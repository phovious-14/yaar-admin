"use client"

import { useEffect, useMemo, useState } from "react"
import { CalendarPlus, CheckCircle2, CircleOff, GitBranch, Loader2, Plus, RefreshCw, Route, Search, ShieldAlert, Trash2 } from "lucide-react"
import { toast } from "sonner"

import PageTransition from "@/components/page-transition"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { api, WhatsAppRoutingRule, WhatsAppRoutingSettings } from "@/lib/api"

const countryCodes = ["91", "1", "44", "971", "65"]

function defaultExpiry() {
  const value = new Date()
  value.setDate(value.getDate() + 30)
  value.setMinutes(value.getMinutes() - value.getTimezoneOffset())
  return value.toISOString().slice(0, 16)
}

function formatPhone(rule: WhatsAppRoutingRule) {
  return `+${rule.country_code} ${rule.national_number}`
}

function formatDate(value: string | null) {
  if (!value) return "No expiry"
  return new Date(value).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
}

export default function WhatsAppRoutingPage() {
  const [settings, setSettings] = useState<WhatsAppRoutingSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [query, setQuery] = useState("")
  const [addOpen, setAddOpen] = useState(false)
  const [bulkMode, setBulkMode] = useState(false)
  const [countryCode, setCountryCode] = useState("91")
  const [number, setNumber] = useState("")
  const [bulkNumbers, setBulkNumbers] = useState("")
  const [label, setLabel] = useState("")
  const [notes, setNotes] = useState("")
  const [expiresAt, setExpiresAt] = useState(defaultExpiry)
  const [removeRule, setRemoveRule] = useState<WhatsAppRoutingRule | null>(null)
  const [checkCountryCode, setCheckCountryCode] = useState("91")
  const [checkNumber, setCheckNumber] = useState("")
  const [checkResult, setCheckResult] = useState<{ phone_e164: string; target_environment: "staging" | "production" } | null>(null)
  const [checking, setChecking] = useState(false)

  const load = async (notify = false) => {
    try {
      const data = await api.getWhatsAppRoutingSettings()
      setSettings(data)
      if (notify) toast.success("Routing registry refreshed")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load routing registry")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const filteredRules = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    if (!normalized) return settings?.items || []
    return (settings?.items || []).filter((rule) => [rule.phone_e164, rule.label, rule.notes].filter(Boolean).some((value) => String(value).toLowerCase().includes(normalized)))
  }, [query, settings])

  const resetAddForm = () => {
    setNumber("")
    setBulkNumbers("")
    setLabel("")
    setNotes("")
    setExpiresAt(defaultExpiry())
    setBulkMode(false)
  }

  const submitNumbers = async () => {
    const numbers = bulkNumbers.split(/[\n,;]+/).map((value) => value.trim()).filter(Boolean)
    if (!label.trim()) return toast.error("Add a tester label so the routing change is identifiable")
    if (bulkMode ? numbers.length === 0 : !number.trim()) return toast.error("Enter at least one WhatsApp number")
    setSaving(true)
    try {
      const expiry = expiresAt ? new Date(expiresAt).toISOString() : null
      if (bulkMode) {
        const result = await api.addWhatsAppRoutingNumbersBulk({ country_code: countryCode, numbers, label: label.trim(), expires_at: expiry })
        toast.success(`${result.count} test number${result.count === 1 ? "" : "s"} routed to staging`)
      } else {
        await api.addWhatsAppRoutingNumber({ country_code: countryCode, national_number: number, label: label.trim(), notes: notes.trim() || undefined, expires_at: expiry })
        toast.success("Test number routed to staging")
      }
      setAddOpen(false)
      resetAddForm()
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update routing")
    } finally {
      setSaving(false)
    }
  }

  const toggleRule = async (rule: WhatsAppRoutingRule) => {
    try {
      await api.updateWhatsAppRoutingNumber(rule.id, { enabled: !rule.enabled })
      toast.success(rule.enabled ? "Staging routing disabled" : "Staging routing enabled")
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not change routing")
    }
  }

  const extendRule = async (rule: WhatsAppRoutingRule) => {
    const base = rule.expires_at && new Date(rule.expires_at) > new Date() ? new Date(rule.expires_at) : new Date()
    base.setDate(base.getDate() + 30)
    try {
      await api.updateWhatsAppRoutingNumber(rule.id, { expires_at: base.toISOString(), enabled: true })
      toast.success("Routing extended by 30 days")
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not extend routing")
    }
  }

  const confirmRemove = async () => {
    if (!removeRule) return
    setSaving(true)
    try {
      await api.removeWhatsAppRoutingNumber(removeRule.id)
      toast.success("Test number removed from staging routing")
      setRemoveRule(null)
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not remove routing")
    } finally {
      setSaving(false)
    }
  }

  const checkRouting = async () => {
    if (!checkNumber.trim()) return
    setChecking(true)
    try {
      setCheckResult(await api.checkWhatsAppRoutingNumber(checkCountryCode, checkNumber))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not check routing")
    } finally {
      setChecking(false)
    }
  }

  return (
    <PageTransition>
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-7">
        <div>
          <div className="flex items-center gap-2 mb-2"><Badge variant="destructive">Production ingress</Badge><Badge variant="orange">Routes to staging</Badge></div>
          <h1 className="text-2xl font-black text-foreground uppercase tracking-wider">WhatsApp Test Routing</h1>
          <p className="text-xs text-muted-foreground mt-1.5">Control which WhatsApp identities bypass production and run against staging.</p>
        </div>
        <div className="flex gap-2"><Button variant="outline" onClick={() => load(true)} disabled={loading} aria-label="Refresh routing registry"><RefreshCw className={loading ? "animate-spin" : ""} /> Refresh</Button><Button onClick={() => setAddOpen(true)}><Plus /> Add testers</Button></div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card className="p-5"><p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">Active test numbers</p><p className="text-3xl font-black text-foreground mt-2">{settings?.active_count ?? 0}</p></Card>
        <Card className="p-5"><p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">Propagation</p><p className="text-lg font-black text-foreground mt-2">Up to {settings?.cache_ttl_seconds ?? 30}s</p></Card>
        <Card className="p-5"><p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">Staging destination</p><div className="flex items-center gap-2 mt-2">{settings?.staging_webhook_configured ? <CheckCircle2 className="text-emerald-400" size={18} /> : <ShieldAlert className="text-red-400" size={18} />}<p className="text-sm font-black text-foreground">{settings?.staging_webhook_configured ? "Configured" : "Missing URL"}</p></div></Card>
      </div>

      <Card className="p-5 mb-6">
        <div className="flex items-center gap-2 mb-4"><Route size={16} className="text-primary" /><h2 className="text-xs font-black text-foreground uppercase tracking-wider">Check a number</h2></div>
        <div className="flex flex-col sm:flex-row gap-2">
          <select value={checkCountryCode} onChange={(event) => setCheckCountryCode(event.target.value)} className="h-9 rounded-md border border-border bg-zinc-900 px-3 text-xs font-bold text-foreground sm:w-24">{countryCodes.map((code) => <option key={code} value={code}>+{code}</option>)}</select>
          <Input value={checkNumber} onChange={(event) => { setCheckNumber(event.target.value); setCheckResult(null) }} placeholder="Mobile number" inputMode="tel" className="sm:max-w-xs" />
          <Button variant="outline" onClick={checkRouting} disabled={!checkNumber.trim() || checking}>{checking ? <Loader2 className="animate-spin" /> : <GitBranch />} Check route</Button>
          {checkResult ? <div className={`min-h-9 px-3 rounded-md border flex items-center text-xs font-black uppercase ${checkResult.target_environment === "staging" ? "border-amber-500/30 bg-amber-500/10 text-amber-300" : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"}`}>+{checkResult.phone_e164} → {checkResult.target_environment}</div> : null}
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="p-5 border-b border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"><div><h2 className="text-sm font-black text-foreground uppercase tracking-wider">Routing registry</h2><p className="text-[10px] text-muted-foreground mt-1">Every edit is audited. Removed records can be safely re-added later.</p></div><div className="relative sm:w-72"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search number or tester" className="pl-9" /></div></div>
        {loading ? <div className="h-56 flex items-center justify-center"><Loader2 className="animate-spin text-primary" /></div> : filteredRules.length === 0 ? <div className="h-56 flex flex-col items-center justify-center text-center px-6"><CircleOff size={28} className="text-muted-foreground mb-3" /><p className="font-black text-foreground">No routing numbers found</p><p className="text-xs text-muted-foreground mt-1">Add a tester to send their WhatsApp traffic to staging.</p></div> : (
          <Table><TableHeader><TableRow><TableHead>Tester</TableHead><TableHead>Status</TableHead><TableHead>Expiry</TableHead><TableHead>Destination</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader><TableBody>{filteredRules.map((rule) => <TableRow key={rule.id}><TableCell><p className="font-black text-foreground text-sm">{formatPhone(rule)}</p><p className="text-[10px] text-muted-foreground mt-1">{rule.label || "Unlabelled tester"}</p></TableCell><TableCell><Badge variant={rule.effective ? "default" : rule.expired ? "destructive" : "zinc"}>{rule.effective ? "Active" : rule.expired ? "Expired" : "Disabled"}</Badge></TableCell><TableCell className="text-[11px] text-muted-foreground">{formatDate(rule.expires_at)}</TableCell><TableCell><Badge variant="orange">Staging</Badge></TableCell><TableCell><div className="flex justify-end gap-1.5"><Button size="sm" variant="outline" onClick={() => toggleRule(rule)}>{rule.enabled ? <CircleOff /> : <CheckCircle2 />}{rule.enabled ? "Disable" : "Enable"}</Button><Button size="sm" variant="outline" onClick={() => extendRule(rule)}><CalendarPlus />30 days</Button><Button size="icon" variant="ghost" onClick={() => setRemoveRule(rule)} aria-label={`Remove ${formatPhone(rule)}`}><Trash2 className="text-red-400" /></Button></div></TableCell></TableRow>)}</TableBody></Table>
        )}
      </Card>

      <Dialog open={addOpen} onOpenChange={(open) => { setAddOpen(open); if (!open) resetAddForm() }}>
        <DialogContent><DialogHeader><DialogTitle>Add staging testers</DialogTitle><DialogDescription>Messages, statuses, and contact identifiers for these numbers will be processed by staging.</DialogDescription></DialogHeader>
          <div className="grid grid-cols-2 gap-2"><Button variant={!bulkMode ? "default" : "outline"} onClick={() => setBulkMode(false)}>Single number</Button><Button variant={bulkMode ? "default" : "outline"} onClick={() => setBulkMode(true)}>Bulk paste</Button></div>
          <div><label className="text-[10px] font-black text-muted-foreground uppercase tracking-wider">Tester label</label><Input value={label} onChange={(event) => setLabel(event.target.value)} placeholder="Example: Android QA team" className="mt-2" /></div>
          <div><label className="text-[10px] font-black text-muted-foreground uppercase tracking-wider">WhatsApp number{bulkMode ? "s" : ""}</label><div className="flex gap-2 mt-2"><select value={countryCode} onChange={(event) => setCountryCode(event.target.value)} className="h-9 w-24 rounded-md border border-border bg-zinc-900 px-3 text-xs font-bold text-foreground">{countryCodes.map((code) => <option key={code} value={code}>+{code}</option>)}</select>{bulkMode ? <textarea value={bulkNumbers} onChange={(event) => setBulkNumbers(event.target.value)} placeholder={"9876543210\n9123456780"} rows={5} className="flex-1 rounded-md border border-border bg-zinc-900/50 px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring" /> : <Input value={number} onChange={(event) => setNumber(event.target.value)} placeholder="9876543210" inputMode="tel" />}</div></div>
          {!bulkMode ? <div><label className="text-[10px] font-black text-muted-foreground uppercase tracking-wider">Internal notes</label><Input value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Device, workflow, or owner" className="mt-2" /></div> : null}
          <div><label className="text-[10px] font-black text-muted-foreground uppercase tracking-wider">Automatic expiry</label><Input type="datetime-local" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} className="mt-2" /><button type="button" onClick={() => setExpiresAt("")} className="text-[10px] font-bold text-muted-foreground hover:text-foreground mt-2">Clear expiry</button></div>
          <DialogFooter><Button variant="outline" onClick={() => setAddOpen(false)} disabled={saving}>Cancel</Button><Button onClick={submitNumbers} disabled={saving}>{saving ? <Loader2 className="animate-spin" /> : <Plus />}Route to staging</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!removeRule} onOpenChange={(open) => { if (!open) setRemoveRule(null) }}>
        <DialogContent><DialogHeader><DialogTitle>Remove staging route?</DialogTitle><DialogDescription>{removeRule ? `${formatPhone(removeRule)} will return to production routing after the cache refreshes.` : ""}</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" onClick={() => setRemoveRule(null)} disabled={saving}>Cancel</Button><Button variant="destructive" onClick={confirmRemove} disabled={saving}>{saving ? <Loader2 className="animate-spin" /> : <Trash2 />}Remove route</Button></DialogFooter></DialogContent>
      </Dialog>
    </PageTransition>
  )
}
