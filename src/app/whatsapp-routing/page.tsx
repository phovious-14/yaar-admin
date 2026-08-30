"use client"

import { useEffect, useMemo, useState } from "react"
import { AlertTriangle, CalendarPlus, CheckCircle2, CircleOff, GitBranch, Loader2, LockKeyhole, LogOut, MapPin, PackageCheck, Plus, RefreshCw, RotateCcw, Route, Search, ShieldAlert, Trash2, UserCheck, XCircle } from "lucide-react"
import { toast } from "sonner"

import PageTransition from "@/components/page-transition"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { api, BuyerPromotionPreview, SupplierPromotionPreview, TestRollbackPreview, WhatsAppRoutingRule, WhatsAppRoutingSettings } from "@/lib/api"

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

function identityLabel(rule: WhatsAppRoutingRule) {
  const identity = rule.staging_identity
  if (identity.type === "supplier") return identity.supplier_shop_name || "Supplier"
  if (identity.type === "buyer") return "Buyer"
  if (identity.type === "both") return identity.supplier_shop_name || "Buyer + supplier"
  if (identity.type === "registered") return "Registered user"
  if (identity.type === "unavailable") return "Lookup unavailable"
  return "Tester only"
}

function productReleaseLabel(state: SupplierPromotionPreview["profile"]["product_releases"][number]["state"]) {
  if (state === "ready") return "Ready"
  if (state === "needs_candidate") return "Create candidate"
  if (state === "needs_activation") return "Activate candidate"
  return "Fix staging data"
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
  const [confirmedIdentity, setConfirmedIdentity] = useState(false)
  const [removeRule, setRemoveRule] = useState<WhatsAppRoutingRule | null>(null)
  const [releaseRule, setReleaseRule] = useState<WhatsAppRoutingRule | null>(null)
  const [releaseNotes, setReleaseNotes] = useState("")
  const [releaseConfirmed, setReleaseConfirmed] = useState(false)
  const [releasePreview, setReleasePreview] = useState<SupplierPromotionPreview | null>(null)
  const [previewingRelease, setPreviewingRelease] = useState(false)
  const [schemaSyncing, setSchemaSyncing] = useState(false)
  const [buyerRule, setBuyerRule] = useState<WhatsAppRoutingRule | null>(null)
  const [buyerPreview, setBuyerPreview] = useState<BuyerPromotionPreview | null>(null)
  const [buyerConfirmed, setBuyerConfirmed] = useState(false)
  const [buyerNotes, setBuyerNotes] = useState("")
  const [previewingBuyer, setPreviewingBuyer] = useState(false)
  const [identityReleaseRule, setIdentityReleaseRule] = useState<WhatsAppRoutingRule | null>(null)
  const [identityReleaseConfirmed, setIdentityReleaseConfirmed] = useState(false)
  const [rollbackRule, setRollbackRule] = useState<WhatsAppRoutingRule | null>(null)
  const [rollbackPreview, setRollbackPreview] = useState<TestRollbackPreview | null>(null)
  const [rollbackConfirmed, setRollbackConfirmed] = useState(false)
  const [rollbackNotes, setRollbackNotes] = useState("")
  const [previewingRollback, setPreviewingRollback] = useState(false)
  const [checkCountryCode, setCheckCountryCode] = useState("91")
  const [checkNumber, setCheckNumber] = useState("")
  const [checkResult, setCheckResult] = useState<{ phone_e164: string; target_environment: "staging" | "quarantined" | "production" } | null>(null)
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
    return (settings?.items || []).filter((rule) => [
      rule.phone_e164,
      rule.label,
      rule.notes,
      rule.staging_identity.display_name,
      rule.staging_identity.supplier_shop_name,
      rule.staging_identity.type,
    ].filter(Boolean).some((value) => String(value).toLowerCase().includes(normalized)))
  }, [query, settings])

  const resetAddForm = () => {
    setNumber("")
    setBulkNumbers("")
    setLabel("")
    setNotes("")
    setExpiresAt(defaultExpiry())
    setConfirmedIdentity(false)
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
        const result = await api.addWhatsAppRoutingNumbersBulk({ country_code: countryCode, numbers, label: label.trim(), expires_at: expiry, confirm_staging_identity: confirmedIdentity })
        toast.success(`${result.count} test number${result.count === 1 ? "" : "s"} routed to staging`)
      } else {
        await api.addWhatsAppRoutingNumber({ country_code: countryCode, national_number: number, label: label.trim(), notes: notes.trim() || undefined, expires_at: expiry, confirm_staging_identity: confirmedIdentity })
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
      toast.success("Test number quarantined. It will not enter production workflows.")
      setRemoveRule(null)
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not remove routing")
    } finally {
      setSaving(false)
    }
  }

  const openRelease = async (rule: WhatsAppRoutingRule) => {
    if (!rule.staging_identity.can_preview_supplier_release) {
      toast.error(rule.staging_identity.supplier_release_block_reason || "This test number is not a staging supplier")
      return
    }
    setReleaseRule(rule)
    setReleasePreview(null)
    setReleaseConfirmed(false)
    setPreviewingRelease(true)
    setSchemaSyncing(false)
    try {
      setReleasePreview(await api.previewWhatsAppSupplierPromotion(rule.id))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not inspect the staging supplier")
    } finally {
      setPreviewingRelease(false)
    }
  }

  const pushRequiredSchemas = async () => {
    if (!releaseRule) return
    setSchemaSyncing(true)
    setReleaseConfirmed(false)
    try {
      const result = await api.pushWhatsAppSupplierReleaseSchemas(releaseRule.id, {
        confirm_tested: true,
        notes: releaseNotes.trim() || undefined,
      })
      toast.success(result.release_count === 1 ? "Production candidate created" : `${result.release_count} production candidates created`)
      if (result.promotion) {
        setReleasePreview(result.promotion)
      } else {
        setReleasePreview(await api.previewWhatsAppSupplierPromotion(releaseRule.id))
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not sync product schemas")
    } finally {
      setSchemaSyncing(false)
    }
  }

  const activateRequiredSchemas = async () => {
    if (!releaseRule) return
    setSchemaSyncing(true)
    setReleaseConfirmed(false)
    try {
      const result = await api.activateWhatsAppSupplierReleaseSchemas(releaseRule.id, {
        confirm_tested: true,
        notes: releaseNotes.trim() || undefined,
      })
      toast.success(result.release_count === 1 ? "Production schema activated" : `${result.release_count} production schemas activated`)
      if (result.promotion) {
        setReleasePreview(result.promotion)
      } else {
        setReleasePreview(await api.previewWhatsAppSupplierPromotion(releaseRule.id))
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not activate product schemas")
    } finally {
      setSchemaSyncing(false)
    }
  }

  const confirmRelease = async () => {
    if (!releaseRule || !releasePreview?.ready || !releaseConfirmed) return
    setSaving(true)
    try {
      const result = await api.releaseWhatsAppRoutingNumber(releaseRule.id, {
        promotion_id: releasePreview.promotion_id,
        confirm_profile_transfer: true,
        notes: releaseNotes.trim() || undefined,
      })
      toast.success(result.staging_acknowledged ? "Supplier moved to production" : "Supplier is live in production; retry staging cleanup from this row")
      setReleaseRule(null)
      setReleasePreview(null)
      setReleaseNotes("")
      setReleaseConfirmed(false)
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not release the route")
    } finally {
      setSaving(false)
    }
  }

  const retryStagingCleanup = async (rule: WhatsAppRoutingRule) => {
    setSaving(true)
    try {
      await api.retryWhatsAppSupplierCleanup(rule.id)
      toast.success("Staging supplier retired successfully")
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Staging cleanup is still unavailable")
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

  const openBuyerRelease = async (rule: WhatsAppRoutingRule) => {
    if (!rule.staging_identity.can_preview_buyer_release) {
      toast.error(rule.staging_identity.buyer_release_block_reason || "This test number is not an active staging buyer")
      return
    }
    setBuyerRule(rule)
    setBuyerPreview(null)
    setBuyerConfirmed(false)
    setBuyerNotes("")
    setPreviewingBuyer(true)
    try {
      setBuyerPreview(await api.previewWhatsAppBuyerPromotion(rule.id))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not inspect the staging buyer")
    } finally {
      setPreviewingBuyer(false)
    }
  }

  const confirmBuyerRelease = async () => {
    if (!buyerRule || !buyerPreview?.ready || !buyerConfirmed) return
    setSaving(true)
    try {
      const result = await api.releaseWhatsAppBuyer(buyerRule.id, {
        source_revision: buyerPreview.source_revision,
        confirm_profile_transfer: true,
        notes: buyerNotes.trim() || undefined,
      })
      toast.success(result.staging_acknowledged ? "Buyer moved to production" : "Buyer is live in production; staging retirement is pending")
      setBuyerRule(null)
      setBuyerPreview(null)
      setBuyerConfirmed(false)
      setBuyerNotes("")
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not move the buyer to production")
    } finally {
      setSaving(false)
    }
  }

  const confirmIdentityRelease = async () => {
    if (!identityReleaseRule || !identityReleaseConfirmed) return
    setSaving(true)
    try {
      await api.releaseWhatsAppTestIdentity(identityReleaseRule.id, { confirm_release: true })
      toast.success("Test ended. Future activity will use production.")
      setIdentityReleaseRule(null)
      setIdentityReleaseConfirmed(false)
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not end the staging test")
    } finally {
      setSaving(false)
    }
  }

  const openRollback = async (rule: WhatsAppRoutingRule) => {
    setRollbackRule(rule)
    setRollbackPreview(null)
    setRollbackConfirmed(false)
    setRollbackNotes("")
    setPreviewingRollback(true)
    try {
      setRollbackPreview(await api.previewWhatsAppTestRollback(rule.id))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not inspect this production test")
    } finally {
      setPreviewingRollback(false)
    }
  }

  const confirmRollback = async () => {
    if (!rollbackRule || !rollbackPreview?.ready || !rollbackConfirmed) return
    setSaving(true)
    try {
      await api.rollbackWhatsAppTestToStaging(rollbackRule.id, {
        source_revision: rollbackPreview.source_revision,
        confirm_rollback: true,
        expires_in_days: 30,
        notes: rollbackNotes.trim() || undefined,
      })
      toast.success("Test identity returned to staging for 30 days")
      setRollbackRule(null)
      setRollbackPreview(null)
      setRollbackConfirmed(false)
      setRollbackNotes("")
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not return this test to staging")
    } finally {
      setSaving(false)
    }
  }

  const productionAction = (rule: WhatsAppRoutingRule) => {
    const identity = rule.staging_identity
    if (identity.can_preview_supplier_release) {
      return <Button size="sm" variant="outline" onClick={() => openRelease(rule)}><LockKeyhole />Move supplier</Button>
    }
    if (identity.can_preview_buyer_release) {
      return <Button size="sm" variant="outline" onClick={() => openBuyerRelease(rule)}><UserCheck />Move buyer</Button>
    }
    if (identity.can_release_test_identity) {
      return <Button size="sm" variant="outline" onClick={() => { setIdentityReleaseRule(rule); setIdentityReleaseConfirmed(false) }}><LogOut />End test</Button>
    }
    return <span className="inline-flex h-8 items-center px-2 text-[10px] text-muted-foreground" title={identity.supplier_release_block_reason || identity.buyer_release_block_reason || undefined}>Resolve role</span>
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

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <Card className="p-5"><p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">Active test numbers</p><p className="text-3xl font-black text-foreground mt-2">{settings?.active_count ?? 0}</p></Card>
        <Card className="p-5"><p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">Quarantined</p><p className="text-3xl font-black text-foreground mt-2">{settings?.quarantined_count ?? 0}</p><p className="text-[10px] text-muted-foreground mt-1">{settings?.expiring_soon_count ?? 0} expire within 3 days</p></Card>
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
        {settings && !settings.identity_directory_available ? <div className="border-b border-amber-500/20 bg-amber-500/10 px-5 py-3 text-xs text-amber-200">Staging identity lookup is unavailable. Supplier release actions are paused; WhatsApp test routing is unchanged.</div> : null}
        {loading ? <div className="h-56 flex items-center justify-center"><Loader2 className="animate-spin text-primary" /></div> : filteredRules.length === 0 ? <div className="h-56 flex flex-col items-center justify-center text-center px-6"><CircleOff size={28} className="text-muted-foreground mb-3" /><p className="font-black text-foreground">No routing numbers found</p><p className="text-xs text-muted-foreground mt-1">Add a tester to send their WhatsApp traffic to staging.</p></div> : (
          <Table>
            <TableHeader><TableRow><TableHead>Tester</TableHead><TableHead>Staging identity</TableHead><TableHead>Status</TableHead><TableHead>Expiry</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
            <TableBody>{filteredRules.map((rule) => (
              <TableRow key={rule.id}>
                <TableCell><p className="font-black text-foreground text-sm">{formatPhone(rule)}</p><p className="text-[10px] text-muted-foreground mt-1">{rule.label || "Unlabelled tester"}</p></TableCell>
                <TableCell><Badge variant={rule.staging_identity.type === "supplier" || rule.staging_identity.type === "both" ? "success" : rule.staging_identity.type === "buyer" ? "info" : "zinc"}>{identityLabel(rule)}</Badge><p className="mt-1 text-[9px] capitalize text-muted-foreground">{rule.staging_identity.type}</p></TableCell>
                <TableCell><Badge variant={rule.routing_state === "staging" ? "default" : rule.routing_state === "quarantined" ? "destructive" : "zinc"}>{rule.routing_state}</Badge></TableCell>
                <TableCell className="text-[11px] text-muted-foreground">{formatDate(rule.expires_at)}</TableCell>
                <TableCell><div className="flex flex-wrap items-center justify-end gap-1.5">{rule.routing_state !== "production" ? <><Button size="sm" variant="outline" onClick={() => toggleRule(rule)}>{rule.enabled ? <CircleOff /> : <CheckCircle2 />}{rule.enabled ? "Quarantine" : "Enable"}</Button><Button size="sm" variant="outline" onClick={() => extendRule(rule)}><CalendarPlus />30 days</Button>{productionAction(rule)}<Button size="icon" variant="ghost" onClick={() => setRemoveRule(rule)} aria-label={`Quarantine ${formatPhone(rule)}`}><Trash2 className="text-red-400" /></Button></> : <><span className="text-[10px] text-muted-foreground">Released {formatDate(rule.released_at)}</span>{rule.staging_cleanup_pending ? <Button size="sm" variant="outline" onClick={() => retryStagingCleanup(rule)} disabled={saving}><RefreshCw />Retry cleanup</Button> : null}<Button size="sm" variant="outline" onClick={() => openRollback(rule)} disabled={saving}><RotateCcw />Return to staging</Button></>}</div></TableCell>
              </TableRow>
            ))}</TableBody>
          </Table>
        )}
      </Card>

      <Dialog open={addOpen} onOpenChange={(open) => { setAddOpen(open); if (!open) resetAddForm() }}>
        <DialogContent><DialogHeader><DialogTitle>Add staging testers</DialogTitle><DialogDescription>Messages, statuses, and contact identifiers for these numbers will be processed by staging.</DialogDescription></DialogHeader>
          <div className="grid grid-cols-2 gap-2"><Button variant={!bulkMode ? "default" : "outline"} onClick={() => setBulkMode(false)}>Single number</Button><Button variant={bulkMode ? "default" : "outline"} onClick={() => setBulkMode(true)}>Bulk paste</Button></div>
          <div><label className="text-[10px] font-black text-muted-foreground uppercase tracking-wider">Tester label</label><Input value={label} onChange={(event) => setLabel(event.target.value)} placeholder="Example: Android QA team" className="mt-2" /></div>
          <div><label className="text-[10px] font-black text-muted-foreground uppercase tracking-wider">WhatsApp number{bulkMode ? "s" : ""}</label><div className="flex gap-2 mt-2"><select value={countryCode} onChange={(event) => setCountryCode(event.target.value)} className="h-9 w-24 rounded-md border border-border bg-zinc-900 px-3 text-xs font-bold text-foreground">{countryCodes.map((code) => <option key={code} value={code}>+{code}</option>)}</select>{bulkMode ? <textarea value={bulkNumbers} onChange={(event) => setBulkNumbers(event.target.value)} placeholder={"9876543210\n9123456780"} rows={5} className="flex-1 rounded-md border border-border bg-zinc-900/50 px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring" /> : <Input value={number} onChange={(event) => setNumber(event.target.value)} placeholder="9876543210" inputMode="tel" />}</div></div>
          {!bulkMode ? <div><label className="text-[10px] font-black text-muted-foreground uppercase tracking-wider">Internal notes</label><Input value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Device, workflow, or owner" className="mt-2" /></div> : null}
          <div><label className="text-[10px] font-black text-muted-foreground uppercase tracking-wider">Automatic expiry</label><Input type="datetime-local" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} className="mt-2" /><button type="button" onClick={() => setExpiresAt("")} className="text-[10px] font-bold text-muted-foreground hover:text-foreground mt-2">Clear expiry</button></div>
          <label className="flex items-start gap-3 rounded-md border border-border p-3 text-xs text-muted-foreground"><input type="checkbox" checked={confirmedIdentity} onChange={(event) => setConfirmedIdentity(event.target.checked)} className="mt-0.5" /><span>I confirmed these numbers belong to approved staging test identities and do not conflict with production accounts.</span></label>
          <DialogFooter><Button variant="outline" onClick={() => setAddOpen(false)} disabled={saving}>Cancel</Button><Button onClick={submitNumbers} disabled={saving || !confirmedIdentity}>{saving ? <Loader2 className="animate-spin" /> : <Plus />}Route to staging</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!removeRule} onOpenChange={(open) => { if (!open) setRemoveRule(null) }}>
        <DialogContent><DialogHeader><DialogTitle>Quarantine test number?</DialogTitle><DialogDescription>{removeRule ? `${formatPhone(removeRule)} will stop reaching staging and will not enter production workflows.` : ""}</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" onClick={() => setRemoveRule(null)} disabled={saving}>Cancel</Button><Button variant="destructive" onClick={confirmRemove} disabled={saving}>{saving ? <Loader2 className="animate-spin" /> : <Trash2 />}Quarantine</Button></DialogFooter></DialogContent>
      </Dialog>

      <Dialog open={!!identityReleaseRule} onOpenChange={(open) => { if (!open) { setIdentityReleaseRule(null); setIdentityReleaseConfirmed(false) } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>End staging test?</DialogTitle><DialogDescription>{identityReleaseRule ? `${formatPhone(identityReleaseRule)} will use production for future WhatsApp and app activity. No staging profile or history will be copied.` : ""}</DialogDescription></DialogHeader>
          <div className="rounded-md border border-emerald-500/20 bg-emerald-500/5 p-3 text-xs text-emerald-100">A production account will be created naturally after the user sends their next message or signs in.</div>
          <label className="flex items-start gap-3 rounded-md border border-border p-3 text-xs text-muted-foreground"><input type="checkbox" checked={identityReleaseConfirmed} onChange={(event) => setIdentityReleaseConfirmed(event.target.checked)} className="mt-0.5" /><span>I confirm this is a tester-only identity and staging history should remain isolated.</span></label>
          <DialogFooter><Button variant="outline" onClick={() => setIdentityReleaseRule(null)} disabled={saving}>Cancel</Button><Button onClick={confirmIdentityRelease} disabled={saving || !identityReleaseConfirmed}>{saving ? <Loader2 className="animate-spin" /> : <LogOut />}End test</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!buyerRule} onOpenChange={(open) => { if (!open) { setBuyerRule(null); setBuyerPreview(null); setBuyerNotes(""); setBuyerConfirmed(false) } }}>
        <DialogContent className="max-w-xl max-h-[88vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Move buyer to production</DialogTitle><DialogDescription>Copy the minimal buyer identity, then route future activity to production. Test transactions stay in staging.</DialogDescription></DialogHeader>
          {previewingBuyer ? <div className="min-h-40 flex flex-col items-center justify-center gap-3 text-sm text-muted-foreground"><Loader2 className="animate-spin text-primary" /><span>Checking buyer identity and active requests</span></div> : buyerPreview ? <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-md border border-cyan-500/20 bg-cyan-500/5 p-4"><p className="text-[10px] font-black uppercase tracking-wider text-cyan-300">Buyer identity</p><p className="mt-3 text-sm font-bold text-foreground">{buyerPreview.profile.business_name || buyerPreview.profile.display_name || "Buyer"}</p><p className="mt-1 text-xs text-muted-foreground">+{buyerPreview.profile.phone_e164}</p><p className="mt-2 text-xs text-muted-foreground">{buyerPreview.profile.location || "No saved buyer location"}</p></div>
              <div className="rounded-md border border-emerald-500/20 bg-emerald-500/5 p-4"><p className="text-[10px] font-black uppercase tracking-wider text-emerald-300">Transfer boundary</p><p className="mt-3 text-sm font-bold text-foreground">Minimal profile only</p><p className="mt-2 text-xs text-muted-foreground">{buyerPreview.profile.consent_recorded ? "Consent record available" : "No staging consent timestamp"}</p></div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><p className="mb-2 text-[10px] font-black uppercase tracking-wider text-muted-foreground">Copied</p><div className="space-y-2">{buyerPreview.transfer_scope.map((item) => <div key={item} className="flex items-start gap-2 text-xs text-foreground"><CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-400" />{item}</div>)}</div></div>
              <div><p className="mb-2 text-[10px] font-black uppercase tracking-wider text-muted-foreground">Stays in staging</p><div className="space-y-2">{buyerPreview.excluded_scope.map((item) => <div key={item} className="flex items-start gap-2 text-xs text-muted-foreground"><CircleOff size={14} className="mt-0.5 shrink-0" />{item}</div>)}</div></div>
            </div>
            <div><p className="mb-2 text-[10px] font-black uppercase tracking-wider text-muted-foreground">Release checks</p><div className="divide-y divide-border rounded-md border border-border">{buyerPreview.checks.map((check) => <div key={check.key} className="flex items-start gap-3 p-3">{check.ok ? <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-400" size={16} /> : <XCircle className="mt-0.5 shrink-0 text-red-400" size={16} />}<div><p className="text-xs font-bold text-foreground">{check.label}</p>{!check.ok ? <p className="mt-1 text-[11px] text-red-300">{check.detail}</p> : null}</div></div>)}</div></div>
            {buyerPreview.conflicts.length ? <div className="rounded-md border border-red-500/30 bg-red-500/10 p-3"><div className="flex items-center gap-2 text-red-300"><AlertTriangle size={16} /><p className="text-xs font-black">Production conflicts</p></div>{buyerPreview.conflicts.map((conflict) => <p key={conflict.key} className="mt-2 text-xs text-red-200">{conflict.message}</p>)}</div> : null}
            <Input value={buyerNotes} onChange={(event) => setBuyerNotes(event.target.value)} placeholder="Internal release note (optional)" />
            <label className={`flex items-start gap-3 rounded-md border p-3 text-xs ${buyerPreview.ready ? "border-emerald-500/30 bg-emerald-500/5 text-foreground" : "border-border text-muted-foreground opacity-60"}`}><input type="checkbox" checked={buyerConfirmed} disabled={!buyerPreview.ready} onChange={(event) => setBuyerConfirmed(event.target.checked)} className="mt-0.5" /><span>I reviewed this buyer and approve creating or connecting their production buyer identity.</span></label>
          </> : <div className="rounded-md border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">The staging buyer profile could not be loaded. Close this dialog and try again.</div>}
          <DialogFooter><Button variant="outline" onClick={() => setBuyerRule(null)} disabled={saving}>Cancel</Button><Button onClick={confirmBuyerRelease} disabled={saving || previewingBuyer || !buyerPreview?.ready || !buyerConfirmed}>{saving ? <Loader2 className="animate-spin" /> : <UserCheck />}Move buyer</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!rollbackRule} onOpenChange={(open) => { if (!open) { setRollbackRule(null); setRollbackPreview(null); setRollbackConfirmed(false); setRollbackNotes("") } }}>
        <DialogContent className="max-w-xl max-h-[88vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Return test to staging?</DialogTitle><DialogDescription>Restore this number as a staging test identity. Production history is retained and nothing is deleted.</DialogDescription></DialogHeader>
          {previewingRollback ? <div className="min-h-40 flex flex-col items-center justify-center gap-3 text-sm text-muted-foreground"><Loader2 className="animate-spin text-primary" /><span>Checking staging identity and production work</span></div> : rollbackPreview ? <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-md border border-cyan-500/20 bg-cyan-500/5 p-4"><p className="text-[10px] font-black uppercase tracking-wider text-cyan-300">Staging identity</p><p className="mt-3 text-sm font-bold text-foreground">{rollbackPreview.profile.supplier_shop_name || rollbackPreview.profile.display_name || "Tester only"}</p><p className="mt-1 text-xs capitalize text-muted-foreground">{rollbackPreview.profile.identity_type}</p></div>
              <div className="rounded-md border border-amber-500/20 bg-amber-500/5 p-4"><p className="text-[10px] font-black uppercase tracking-wider text-amber-300">Rollback mode</p><p className="mt-3 text-sm font-bold text-foreground">{rollbackPreview.mode === "promoted_supplier" ? "Pause production supplier" : rollbackPreview.mode === "promoted_buyer" ? "Pause production buyer" : "Routing only"}</p><p className="mt-1 text-xs text-muted-foreground">Fresh 30-day staging window</p></div>
            </div>
            <div><p className="mb-2 text-[10px] font-black uppercase tracking-wider text-muted-foreground">Safety checks</p><div className="divide-y divide-border rounded-md border border-border">{rollbackPreview.checks.map((check) => <div key={check.key} className="flex items-start gap-3 p-3">{check.ok ? <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-400" size={16} /> : <XCircle className="mt-0.5 shrink-0 text-red-400" size={16} />}<div><p className="text-xs font-bold text-foreground">{check.label}</p>{!check.ok ? <p className="mt-1 text-[11px] text-red-300">{check.detail}</p> : null}</div></div>)}</div></div>
            <div><p className="mb-2 text-[10px] font-black uppercase tracking-wider text-muted-foreground">What will happen</p><div className="space-y-2">{rollbackPreview.consequences.map((item) => <div key={item} className="flex items-start gap-2 text-xs text-foreground"><RotateCcw size={14} className="mt-0.5 shrink-0 text-amber-300" />{item}</div>)}</div></div>
            <Input value={rollbackNotes} onChange={(event) => setRollbackNotes(event.target.value)} placeholder="Internal rollback note (optional)" />
            <label className={`flex items-start gap-3 rounded-md border p-3 text-xs ${rollbackPreview.ready ? "border-amber-500/30 bg-amber-500/5 text-foreground" : "border-border text-muted-foreground opacity-60"}`}><input type="checkbox" checked={rollbackConfirmed} disabled={!rollbackPreview.ready} onChange={(event) => setRollbackConfirmed(event.target.checked)} className="mt-0.5" /><span>I reviewed the production checks and approve returning this identity to staging.</span></label>
          </> : <div className="rounded-md border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">Rollback details could not be loaded. Close this dialog and try again.</div>}
          <DialogFooter><Button variant="outline" onClick={() => setRollbackRule(null)} disabled={saving}>Cancel</Button><Button onClick={confirmRollback} disabled={saving || previewingRollback || !rollbackPreview?.ready || !rollbackConfirmed}>{saving ? <Loader2 className="animate-spin" /> : <RotateCcw />}Return to staging</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!releaseRule} onOpenChange={(open) => { if (!open) { setReleaseRule(null); setReleasePreview(null); setReleaseNotes(""); setReleaseConfirmed(false); setSchemaSyncing(false) } }}>
        <DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Move supplier to production</DialogTitle><DialogDescription>Review the staging profile that will become the production supplier. Routing changes immediately after confirmation.</DialogDescription></DialogHeader>
          {previewingRelease ? <div className="min-h-48 flex flex-col items-center justify-center gap-3 text-sm text-muted-foreground"><Loader2 className="animate-spin text-primary" /><span>Checking staging profile and active work</span></div> : releasePreview ? <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-md border border-border bg-cyan-500/5 p-4"><div className="flex items-center gap-2 text-cyan-300"><PackageCheck size={16} /><p className="text-[10px] font-black uppercase tracking-wider">Profile transfer</p></div><p className="mt-3 text-base font-black text-foreground">{releasePreview.profile.shop_name || "Unnamed supplier"}</p><p className="mt-1 text-xs text-muted-foreground">+{releasePreview.profile.phone_e164}</p><p className="mt-3 text-xs text-foreground">{releasePreview.profile.product_count} products · {releasePreview.profile.capability_count} capability groups</p></div>
              <div className="rounded-md border border-border bg-emerald-500/5 p-4"><div className="flex items-center gap-2 text-emerald-300"><MapPin size={16} /><p className="text-[10px] font-black uppercase tracking-wider">Service location</p></div><p className="mt-3 text-sm font-bold text-foreground">{releasePreview.profile.location || "Location missing"}</p><p className="mt-2 text-xs text-muted-foreground">{releasePreview.profile.service_radius_km ?? 0} km service radius</p></div>
            </div>
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><p className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">Supplier product releases</p><div className="flex gap-2">{releasePreview.schema_actions.needs_candidate ? <Button size="sm" variant="outline" onClick={pushRequiredSchemas} disabled={schemaSyncing || saving}>{schemaSyncing ? <Loader2 className="animate-spin" /> : <PackageCheck />}Create candidates</Button> : null}{releasePreview.schema_actions.needs_activation ? <Button size="sm" variant="outline" onClick={activateRequiredSchemas} disabled={schemaSyncing || saving}>{schemaSyncing ? <Loader2 className="animate-spin" /> : <LockKeyhole />}Activate schemas</Button> : null}</div></div>
              <p className="mb-3 text-[10px] leading-4 text-muted-foreground">Products that share a schema family are prepared together. Supplier-specific capability values remain separate.</p>
              <div className="divide-y divide-border rounded-md border border-border">{releasePreview.profile.product_releases.map((product) => <div key={product.catalog_product_id} className="flex items-center justify-between gap-3 p-3"><div className="min-w-0"><p className="truncate text-xs font-bold text-foreground">{product.product_name}</p><p className="mt-1 font-mono text-[9px] text-muted-foreground">{product.product_key} · staging v{product.schema_version} · {product.schema_release_sha256?.slice(0, 12) || "not saved"}</p>{product.messages[0] ? <p className="mt-1 text-[10px] leading-4 text-muted-foreground">{product.messages[0]}</p> : null}</div><Badge variant={product.state === "ready" ? "success" : product.state === "needs_activation" || product.state === "needs_candidate" ? "orange" : "destructive"}>{productReleaseLabel(product.state)}</Badge></div>)}</div>
            </div>
            <div><p className="mb-2 text-[10px] font-black uppercase tracking-wider text-muted-foreground">Release checks</p><div className="divide-y divide-border rounded-md border border-border">{releasePreview.checks.map((check) => <div key={check.key} className="flex items-start gap-3 p-3">{check.ok ? <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-400" size={16} /> : <XCircle className="mt-0.5 shrink-0 text-red-400" size={16} />}<div><p className="text-xs font-bold text-foreground">{check.label}</p>{!check.ok ? <p className="mt-1 text-[11px] text-red-300">{check.detail}</p> : null}</div></div>)}</div></div>
            {releasePreview.conflicts.length ? <div className="rounded-md border border-red-500/30 bg-red-500/10 p-3"><div className="flex items-center gap-2 text-red-300"><AlertTriangle size={16} /><p className="text-xs font-black">Release requirements</p></div>{releasePreview.conflicts.map((conflict) => <p key={conflict.key} className="mt-2 text-xs text-red-200">{conflict.message}</p>)}</div> : null}
            <Input value={releaseNotes} onChange={(event) => setReleaseNotes(event.target.value)} placeholder="Internal release note (optional)" />
            <label className={`flex items-start gap-3 rounded-md border p-3 text-xs ${releasePreview.ready ? "border-emerald-500/30 bg-emerald-500/5 text-foreground" : "border-border text-muted-foreground opacity-60"}`}><input type="checkbox" checked={releaseConfirmed} disabled={!releasePreview.ready} onChange={(event) => setReleaseConfirmed(event.target.checked)} className="mt-0.5" /><span>I reviewed this supplier profile and approve copying it to production. WhatsApp and mobile leads will switch immediately.</span></label>
          </> : <div className="rounded-md border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">The staging supplier profile could not be loaded. Close this dialog and try again.</div>}
          <DialogFooter><Button variant="outline" onClick={() => setReleaseRule(null)} disabled={saving || schemaSyncing}>Cancel</Button><Button onClick={confirmRelease} disabled={saving || schemaSyncing || previewingRelease || !releasePreview?.ready || !releaseConfirmed}>{saving ? <Loader2 className="animate-spin" /> : <LockKeyhole />}Move to production</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </PageTransition>
  )
}
