"use client"

import { ChangeEvent, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import dynamic from "next/dynamic"
import { Archive, ArrowDown, ArrowUp, Beaker, CheckCircle2, ChevronLeft, ChevronRight, FileUp, ListChecks, Loader2, Plus, RefreshCw, Rocket, RotateCcw, Save, Search, Send, Sparkles, Trash2, TriangleAlert, Workflow } from "lucide-react"
import { toast } from "sonner"

import PageTransition from "@/components/page-transition"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { ProductSchemaReleaseAssessment, ProductSpecificationDetail, ProductSpecificationField, ProductSpecificationSummary, api } from "@/lib/api"

const ProductSchemaMap = dynamic(() => import("@/components/product-schema-map"), { ssr: false })

const quantityField = (): ProductSpecificationField => ({ key: "quantity", label: "Quantity", question: "How many pieces do you need?", requirement_level: "required", display_order: 0, input_type: "number", unit_type: "pieces", options: [], aliases: {}, validation: { min: 1, max: 10000000 }, condition: {}, allow_custom: true, allow_unknown: false, asked_from: "buyer", is_active: true })
const blankField = (order: number): ProductSpecificationField => ({ key: "", label: "", question: "", requirement_level: "required", display_order: order, input_type: "text", unit_type: null, options: [], aliases: {}, validation: {}, condition: {}, allow_custom: true, allow_unknown: false, asked_from: "buyer", is_active: true })
const splitValues = (value: string) => value.split(/[,|\n]+/).map((item) => item.trim()).filter(Boolean)

type Preview = { plan: { missing_fields: string[]; next_label: string | null; question: string | null; ready: boolean }; prompt: { field?: string; label?: string; question?: string; options?: string[]; progress?: { current: number; total: number } } | null }

export default function ProductSpecificationsPage() {
  const [specs, setSpecs] = useState<ProductSpecificationSummary[]>([])
  const [detail, setDetail] = useState<ProductSpecificationDetail | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [productKey, setProductKey] = useState("")
  const [productName, setProductName] = useState("")
  const [aliases, setAliases] = useState<string[]>([])
  const [sourceSummary, setSourceSummary] = useState("")
  const [fields, setFields] = useState<ProductSpecificationField[]>([quantityField()])
  const [activeFieldIndex, setActiveFieldIndex] = useState(0)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [previewAnswers, setPreviewAnswers] = useState<Record<string, unknown>>({})
  const [previewValue, setPreviewValue] = useState("")
  const [environment, setEnvironment] = useState<"staging" | "production" | null>(null)
  const [releaseOpen, setReleaseOpen] = useState(false)
  const [releaseLoading, setReleaseLoading] = useState(false)
  const [releasePreview, setReleasePreview] = useState<ProductSchemaReleaseAssessment | null>(null)
  const [releaseTestConfirmed, setReleaseTestConfirmed] = useState(false)
  const [schemaView, setSchemaView] = useState<"builder" | "map">("builder")

  const openDetail = async (id: string) => {
    const data = await api.getProductSpecification(id)
    const active = data.versions.find((version) => version.status === "draft") || data.versions.find((version) => version.status === "published")
    setSelectedId(id); setDetail(data); setProductKey(data.product_key); setProductName(active?.product_name || data.product_name)
    setAliases(active?.aliases || data.aliases); setSourceSummary(active?.source_summary || "")
    setFields((active?.fields || []).map((field, index) => ({ ...field, display_order: index })))
    setActiveFieldIndex(0)
    setSchemaView("builder")
    setPreview(null); setPreviewAnswers({}); setPreviewValue("")
  }

  const load = async (preferredId?: string) => {
    setLoading(true)
    setLoadError(null)
    try {
      const data = await api.getProductSpecifications(); setSpecs(data)
      const nextId = [preferredId, selectedId].find((id) => id && data.some((item) => item.id === id)) || data[0]?.id
      if (nextId) await openDetail(nextId)
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not load product specifications"
      setLoadError(message)
      toast.error(message)
    }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])
  useEffect(() => {
    fetch("/api/admin-environment", { cache: "no-store" })
      .then((response) => response.json())
      .then((data) => setEnvironment(data.environment === "staging" ? "staging" : "production"))
      .catch(() => setEnvironment(null))
  }, [])

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    return term ? specs.filter((spec) => [spec.product_name, spec.product_key, ...spec.aliases].some((value) => value.toLowerCase().includes(term))) : specs
  }, [query, specs])

  const startNew = () => { setSelectedId(null); setDetail(null); setProductKey(""); setProductName(""); setAliases([]); setSourceSummary(""); setFields([quantityField()]); setActiveFieldIndex(0); setPreview(null); setPreviewAnswers({}) }
  const updateField = (index: number, patch: Partial<ProductSpecificationField>) => setFields((current) => current.map((field, fieldIndex) => fieldIndex === index ? { ...field, ...patch } : field))
  const moveField = (index: number, direction: -1 | 1) => setFields((current) => { const target = index + direction; if (target < 0 || target >= current.length) return current; const next = [...current]; [next[index], next[target]] = [next[target], next[index]]; setActiveFieldIndex(target); return next.map((field, order) => ({ ...field, display_order: order })) })
  const addField = () => { setActiveFieldIndex(fields.length); setFields((current) => [...current, blankField(current.length)]) }
  const removeField = (index: number) => {
    setFields((current) => current.filter((_, fieldIndex) => fieldIndex !== index).map((field, order) => ({ ...field, display_order: order })))
    setActiveFieldIndex((current) => Math.min(current, Math.max(0, fields.length - 2)))
  }

  const activeField = fields[activeFieldIndex] || null
  const requiredFieldCount = fields.filter((field) => field.requirement_level === "required" && field.is_active).length
  const conditionalFieldCount = fields.filter((field) => field.requirement_level === "conditional" && field.is_active).length

  const saveDraft = async () => {
    if (!productKey.trim() || !productName.trim()) return toast.error("Add a product key and product name")
    setSaving(true)
    try {
      const result = await api.saveProductSpecificationDraft({ category_key: "fasteners", product_key: productKey.trim(), product_name: productName.trim(), aliases, fields: fields.map((field, index) => ({ ...field, display_order: index })), source_summary: sourceSummary.trim() || null }, selectedId || undefined)
      toast.success("Draft saved. Live buyer questions are unchanged."); await load(result.id); return result.id
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save draft"); return null }
    finally { setSaving(false) }
  }

  const publish = async () => {
    if (!selectedId) return toast.error("Save the draft before publishing")
    if (!window.confirm("Publish this version to new WhatsApp and mobile inquiries? Existing inquiries keep their pinned version.")) return
    setSaving(true)
    try { await api.publishProductSpecification(selectedId); toast.success("Specification published for new inquiries"); await load(selectedId) }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not publish specification") }
    finally { setSaving(false) }
  }

  const archiveProduct = async () => {
    if (!selectedId || !detail) return
    if (!window.confirm(`Archive ${detail.product_name}? It will stop new onboarding and new inquiry intake, while history stays intact.`)) return
    setSaving(true)
    try { await api.archiveProductSpecification(selectedId); toast.success("Product archived safely"); await load(selectedId) }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not archive product") }
    finally { setSaving(false) }
  }

  const restoreProduct = async () => {
    if (!selectedId) return
    setSaving(true)
    try { await api.restoreProductSpecification(selectedId); toast.success("Product restored"); await load(selectedId) }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not restore product") }
    finally { setSaving(false) }
  }

  const deleteProduct = async () => {
    if (!selectedId || !detail?.can_delete) return
    if (!window.confirm(`Permanently delete ${detail.product_name}? This cannot be undone.`)) return
    setSaving(true)
    try { await api.deleteProductSpecification(selectedId); toast.success("Unused product deleted"); setSelectedId(null); setDetail(null); await load() }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not delete product") }
    finally { setSaving(false) }
  }

  const runPreview = async (answers = previewAnswers) => {
    if (!selectedId) return toast.error("Save the draft before testing")
    try { setPreview(await api.previewProductSpecification(selectedId, answers) as Preview) }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not preview workflow") }
  }
  const answerPreview = async () => { const field = preview?.prompt?.field; if (!field || !previewValue.trim()) return; const next = { ...previewAnswers, [field]: previewValue.trim() }; setPreviewAnswers(next); setPreviewValue(""); await runPreview(next) }

  const uploadResource = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; event.target.value = ""; if (!file) return
    setUploading(true)
    try {
      const uploaded = await api.uploadProductSpecificationResource(file, selectedId || undefined)
      if (/\.(json|csv)$/i.test(file.name)) { const result = await api.importProductSpecificationResource(uploaded.resource.id); toast.success(`${result.count} draft specification${result.count === 1 ? "" : "s"} imported`); await load(selectedId || undefined) }
      else if (selectedId) { await api.generateProductSpecificationFromResource(uploaded.resource.id, { product_key: productKey, product_name: productName, aliases }); toast.success("AI created a reviewable draft from the reference"); await load(selectedId) }
      else toast.success("Reference uploaded. Save a product before generating its draft.")
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not process resource") }
    finally { setUploading(false) }
  }

  const seedCatalog = async () => { setSaving(true); try { const result = await api.seedFastenerSpecificationDrafts(); toast.success(`${result.count} curated fastener drafts are ready for review`); await load() } catch (error) { toast.error(error instanceof Error ? error.message : "Could not create fastener drafts") } finally { setSaving(false) } }

  const openProductionRelease = async () => {
    if (!selectedId || !detail?.published_version) return toast.error("Publish this schema in staging first")
    setReleaseOpen(true); setReleaseLoading(true); setReleasePreview(null); setReleaseTestConfirmed(false)
    try { setReleasePreview(await api.previewProductSchemaProductionRelease(selectedId)) }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not compare production schema"); setReleaseOpen(false) }
    finally { setReleaseLoading(false) }
  }

  const pushToProduction = async () => {
    if (!selectedId || !releasePreview?.ready || !releaseTestConfirmed) return
    setReleaseLoading(true)
    try {
      const result = await api.pushProductSchemaToProduction(selectedId)
      toast.success(result.status === "already_activated" ? "Production live already has this schema" : "Production candidate created")
      setReleasePreview(result.assessment)
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not create production candidate") }
    finally { setReleaseLoading(false) }
  }

  const activateProductionSchema = async () => {
    if (!selectedId || !releasePreview?.ready || !releaseTestConfirmed) return
    setReleaseLoading(true)
    try {
      const result = await api.activateProductSchemaInProduction(selectedId)
      toast.success(`Live production schema activated as v${result.production_version}`)
      setReleasePreview(result.assessment)
      setReleaseOpen(false)
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not activate production schema") }
    finally { setReleaseLoading(false) }
  }

  return <PageTransition>
    <div className="flex min-h-screen flex-col gap-6 p-4 sm:p-6 lg:p-8">
    <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div><div className="mb-2 flex gap-2"><Badge variant="orange">Fasteners only</Badge><Badge variant="zinc">Version controlled</Badge>{detail ? <Badge variant={detail.status === "archived" ? "destructive" : "zinc"}>{detail.status}</Badge> : null}</div><h1 className="text-2xl font-black uppercase tracking-wider text-foreground">Product Specifications</h1><p className="mt-1.5 max-w-2xl text-xs text-muted-foreground">Control every question Yaar collects before routing. Draft changes never alter active inquiries.</p>{detail ? <p className="mt-2 text-[10px] font-bold text-muted-foreground">Used by {detail.supplier_offering_count} supplier offerings and {detail.inquiry_reference_count} inquiries.</p> : null}</div>
      <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => load(selectedId || undefined)}><RefreshCw />Refresh</Button><Button variant="outline" onClick={seedCatalog} disabled={saving}><Sparkles />Fastener baseline</Button><Button onClick={startNew}><Plus />New product</Button></div>
    </div>

    <div className="grid min-h-[calc(100vh-12rem)] min-w-0 flex-1 grid-cols-1 overflow-hidden rounded-lg border border-border bg-card xl:grid-cols-[250px_minmax(0,1fr)] 2xl:grid-cols-[280px_minmax(720px,1fr)_320px]">
      <aside className="border-b border-border xl:border-r 2xl:border-b-0"><div className="border-b border-border p-3"><div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products" className="pl-9" /></div></div><div className="max-h-[620px] overflow-y-auto p-2">{loading ? <div className="flex h-40 items-center justify-center"><Loader2 className="animate-spin text-primary" /></div> : loadError ? <div className="p-4 text-center"><p className="text-xs font-bold text-red-400">Could not load specifications</p><p className="mt-2 break-words text-[10px] leading-4 text-muted-foreground">{loadError}</p><Button className="mt-4" size="sm" variant="outline" onClick={() => load(selectedId || undefined)}><RefreshCw />Retry</Button></div> : filtered.length === 0 ? <p className="p-6 text-center text-xs text-muted-foreground">No specifications yet.</p> : filtered.map((spec) => <button key={spec.id} onClick={() => openDetail(spec.id)} className={`mb-1 w-full rounded-md border px-3 py-3 text-left ${selectedId === spec.id ? "border-primary/40 bg-primary/10" : "border-transparent hover:border-border hover:bg-zinc-900/50"}`}><div className="flex items-center justify-between gap-2"><span className="text-xs font-black text-foreground">{spec.product_name}</span><Badge variant={spec.status === "archived" ? "destructive" : spec.draft_version ? "orange" : "zinc"}>{spec.status === "archived" ? "Archived" : spec.draft_version ? "Draft" : `v${spec.published_version}`}</Badge></div><p className="mt-1 text-[10px] text-muted-foreground">{spec.product_key} · {spec.required_field_count} required</p></button>)}</div></aside>

      <main className="min-w-0 border-b border-border xl:border-r 2xl:border-b-0">
        <div className="flex flex-col gap-3 border-b border-border p-4 2xl:flex-row 2xl:items-end"><div className="grid min-w-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-2"><FieldLabel text="Product name"><Input value={productName} onChange={(event) => setProductName(event.target.value)} placeholder="Hex bolts" disabled={detail?.status === "archived"} /></FieldLabel><FieldLabel text="Product key"><Input value={productKey} onChange={(event) => setProductKey(event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_"))} disabled={!!selectedId} placeholder="bolts" /></FieldLabel><div className="sm:col-span-2"><FieldLabel text="Aliases"><Input value={aliases.join(", ")} onChange={(event) => setAliases(splitValues(event.target.value))} placeholder="bolt, hex bolt, machine bolt" disabled={detail?.status === "archived"} /></FieldLabel></div></div><div className="flex flex-wrap gap-2 2xl:shrink-0"><Button variant="outline" onClick={saveDraft} disabled={saving || detail?.status === "archived"}>{saving ? <Loader2 className="animate-spin" /> : <Save />}Save draft</Button><Button onClick={publish} disabled={saving || !detail?.draft_version || detail?.status === "archived"}><Send />Publish to staging</Button>{environment === "staging" && detail?.published_version ? <Button variant="outline" onClick={openProductionRelease} disabled={saving || detail.status === "archived"}><Rocket />Push to production</Button> : null}{detail?.status === "archived" ? <><Button variant="outline" onClick={restoreProduct} disabled={saving}><RotateCcw />Restore</Button><Button variant="destructive" onClick={deleteProduct} disabled={saving || !detail.can_delete} title={detail.can_delete ? "Permanently delete" : "Referenced products stay archived"}><Trash2 />Delete</Button></> : detail ? <Button variant="outline" onClick={archiveProduct} disabled={saving}><Archive />Archive</Button> : null}</div></div>
        <div className="border-b border-border px-4 py-3"><FieldLabel text="Change note"><Input value={sourceSummary} onChange={(event) => setSourceSummary(event.target.value)} placeholder="Why this version is changing" /></FieldLabel></div>
        <div className="p-4">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-black text-foreground">Question sequence</h2>
              <p className="mt-1 text-[10px] text-muted-foreground">Select one field to edit. Active required fields block routing until answered.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="info">{fields.length} fields</Badge>
              <Badge variant="destructive">{requiredFieldCount} required</Badge>
              {conditionalFieldCount > 0 && <Badge variant="warning">{conditionalFieldCount} conditional</Badge>}
              <div className="flex overflow-hidden rounded-md border border-border">
                <Button size="sm" variant={schemaView === "builder" ? "secondary" : "ghost"} onClick={() => setSchemaView("builder")} className="rounded-none border-0"><ListChecks />Builder</Button>
                <Button size="sm" variant={schemaView === "map" ? "secondary" : "ghost"} onClick={() => setSchemaView("map")} className="rounded-none border-0"><Workflow />Map</Button>
              </div>
              {schemaView === "builder" && <Button size="sm" variant="outline" onClick={addField}><Plus />Add field</Button>}
            </div>
          </div>

          {schemaView === "map" ? <ProductSchemaMap productName={productName} productKey={productKey} fields={fields} onFieldSelect={(index) => { setActiveFieldIndex(index); setSchemaView("builder") }} /> : <div className="grid overflow-hidden rounded-lg border border-border bg-zinc-950/20 lg:grid-cols-[230px_minmax(0,1fr)]">
            <nav aria-label="Specification fields" className="max-h-[560px] overflow-y-auto border-b border-border p-2 lg:border-b-0 lg:border-r">
              {fields.map((field, index) => {
                const selected = activeFieldIndex === index
                return (
                  <button
                    key={`${field.key}-${index}`}
                    type="button"
                    onClick={() => setActiveFieldIndex(index)}
                    aria-current={selected ? "step" : undefined}
                    className={`mb-1 w-full rounded-md border px-3 py-2.5 text-left transition-colors ${selected ? "border-info/40 bg-info/10" : "border-transparent hover:border-border hover:bg-zinc-900/50"}`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded text-[10px] font-black ${selected ? "bg-info text-white" : "bg-zinc-900 text-muted-foreground"}`}>{index + 1}</span>
                      <span className="min-w-0 flex-1 truncate text-xs font-bold text-foreground">{field.label || field.key || "Untitled field"}</span>
                      {!field.is_active && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-zinc-600" title="Inactive" />}
                    </div>
                    <p className="mt-1.5 truncate pl-8 text-[9px] text-muted-foreground">{field.question || "Question not written"}</p>
                    <div className="mt-2 flex items-center gap-1.5 pl-8">
                      <Badge variant={field.requirement_level === "required" ? "destructive" : field.requirement_level === "conditional" ? "warning" : "zinc"}>{field.requirement_level}</Badge>
                      <span className="text-[9px] text-muted-foreground">{field.input_type.replace("_", " ")}</span>
                    </div>
                  </button>
                )
              })}
            </nav>

            <div className="min-w-0 p-3 sm:p-4">
              {activeField ? (
                <FieldEditor
                  key={`${activeField.key}-${activeFieldIndex}`}
                  field={activeField}
                  index={activeFieldIndex}
                  count={fields.length}
                  update={(patch) => updateField(activeFieldIndex, patch)}
                  move={(direction) => moveField(activeFieldIndex, direction)}
                  remove={() => removeField(activeFieldIndex)}
                />
              ) : (
                <div className="flex min-h-64 flex-col items-center justify-center rounded-md border border-dashed border-border text-center">
                  <ListChecks className="mb-3 text-muted-foreground" />
                  <p className="text-sm font-bold text-foreground">No fields configured</p>
                  <Button size="sm" variant="outline" className="mt-3" onClick={addField}><Plus />Add first field</Button>
                </div>
              )}

              {activeField && fields.length > 1 && (
                <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
                  <Button size="sm" variant="outline" onClick={() => setActiveFieldIndex((current) => Math.max(0, current - 1))} disabled={activeFieldIndex === 0}><ChevronLeft />Previous</Button>
                  <span className="text-[10px] font-bold text-muted-foreground">Field {activeFieldIndex + 1} of {fields.length}</span>
                  <Button size="sm" variant="outline" onClick={() => setActiveFieldIndex((current) => Math.min(fields.length - 1, current + 1))} disabled={activeFieldIndex === fields.length - 1}>Next<ChevronRight /></Button>
                </div>
              )}
            </div>
          </div>}
        </div>
      </main>

      <aside className="p-4 xl:col-span-2 xl:grid xl:grid-cols-2 xl:gap-6 2xl:col-span-1 2xl:block">
        <div className="mb-6"><div className="mb-3 flex items-center gap-2"><FileUp size={15} className="text-primary" /><h2 className="text-xs font-black uppercase text-foreground">Reference import</h2></div><p className="mb-3 text-[10px] leading-4 text-muted-foreground">JSON and CSV create drafts directly. PDF and text use AI to propose a draft for review.</p><label className="flex h-20 cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-border text-xs font-bold text-muted-foreground hover:border-primary/50 hover:text-foreground"><input type="file" accept=".json,.csv,.pdf,.txt,.md" className="hidden" onChange={uploadResource} disabled={uploading} />{uploading ? <Loader2 className="animate-spin" /> : <FileUp />}Upload reference</label><Link href="/admin/api/product-specifications/import-template" className="mt-2 inline-block text-[10px] font-bold text-primary hover:underline">Download CSV template</Link></div>
        <div className="border-t border-border pt-5 xl:border-l xl:border-t-0 xl:pl-6 xl:pt-0 2xl:border-l-0 2xl:border-t 2xl:pl-0 2xl:pt-5"><div className="mb-3 flex items-center justify-between"><div className="flex items-center gap-2"><Beaker size={15} className="text-primary" /><h2 className="text-xs font-black uppercase text-foreground">Flow test</h2></div><Button size="sm" variant="outline" onClick={() => { setPreviewAnswers({}); runPreview({}) }} disabled={!selectedId}><RefreshCw />Start</Button></div><PreviewPanel preview={preview} value={previewValue} setValue={setPreviewValue} answer={answerPreview} /></div>
        {detail?.resources.length ? <div className="mt-6 border-t border-border pt-5"><h2 className="mb-3 text-xs font-black uppercase text-foreground">References</h2><div className="space-y-2">{detail.resources.map((resource) => <div key={resource.id} className="rounded-md border border-border px-3 py-2"><p className="truncate text-[10px] font-bold text-foreground">{resource.file_name}</p><p className="mt-1 text-[9px] uppercase text-muted-foreground">{resource.parse_status}</p></div>)}</div></div> : null}
      </aside>
    </div>
    </div>
    <Dialog open={releaseOpen} onOpenChange={(open) => { if (!releaseLoading) setReleaseOpen(open) }}>
      <DialogContent className="max-h-[88vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Release tested schema to production</DialogTitle>
          <DialogDescription>Create a production candidate first, then activate it as the live schema after reviewing supplier impact.</DialogDescription>
        </DialogHeader>
        {releaseLoading && !releasePreview ? <div className="flex min-h-48 items-center justify-center"><Loader2 className="animate-spin text-primary" /></div> : releasePreview ? <div className="space-y-5">
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-border bg-border sm:grid-cols-4">
            <ReleaseMetric label="Staging" value={`v${releasePreview.source_version}`} tone="info" />
            <ReleaseMetric label="Production" value={releasePreview.production_version ? `v${releasePreview.production_version}` : "Not released"} />
            <ReleaseMetric label="Status" value={releasePreview.state === "current" ? "Exact match" : releasePreview.state} tone={releasePreview.state === "current" ? "success" : "warning"} />
            <ReleaseMetric label="Candidate" value={releasePreview.candidate_status || "Not created"} tone={releasePreview.candidate_status === "activated" ? "success" : releasePreview.candidate_status === "candidate" ? "warning" : "default"} />
          </div>
          <div>
            <h3 className="text-xs font-black uppercase text-foreground">Production difference</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <ReleaseChange label="Added" values={releasePreview.changes.added_fields} tone="success" />
              <ReleaseChange label="Changed" values={releasePreview.changes.changed_fields} tone="warning" />
              <ReleaseChange label="Retired" values={releasePreview.changes.removed_fields} tone="danger" />
            </div>
          </div>
          {releasePreview.blockers.length ? <div className="rounded-md border border-red-500/30 bg-red-500/10 p-3"><div className="flex items-center gap-2 text-xs font-black text-red-300"><TriangleAlert size={15} />Release blocked</div>{releasePreview.blockers.map((item) => <p key={item.key} className="mt-2 text-xs leading-5 text-red-200">{item.message}</p>)}</div> : null}
          {releasePreview.warnings.length ? <div className="rounded-md border border-amber-500/30 bg-amber-500/10 p-3"><p className="text-xs font-black text-amber-300">Review before release</p>{releasePreview.warnings.map((item) => <p key={item.key} className="mt-2 text-xs leading-5 text-amber-100">{item.message}</p>)}</div> : null}
          <label className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 ${releaseTestConfirmed ? "border-emerald-500/40 bg-emerald-500/10" : "border-border"}`}><input type="checkbox" className="mt-0.5" checked={releaseTestConfirmed} onChange={(event) => setReleaseTestConfirmed(event.target.checked)} /><span><span className="block text-xs font-black text-foreground">Mobile and WhatsApp flow tests passed</span><span className="mt-1 block text-[10px] leading-4 text-muted-foreground">I tested the complete required-question sequence using this published staging version.</span></span></label>
          <p className="break-all font-mono text-[9px] text-muted-foreground">Release identity: {releasePreview.source_schema_sha256}</p>
        </div> : null}
        <DialogFooter>
          <Button variant="outline" onClick={() => setReleaseOpen(false)} disabled={releaseLoading}>Cancel</Button>
          <Button variant="outline" onClick={pushToProduction} disabled={releaseLoading || !releasePreview?.ready || !releaseTestConfirmed || releasePreview?.candidate_status === "candidate" || releasePreview?.candidate_status === "activated"}>{releaseLoading ? <Loader2 className="animate-spin" /> : <Rocket />}Create candidate</Button>
          <Button onClick={activateProductionSchema} disabled={releaseLoading || !releasePreview?.ready || !releaseTestConfirmed || releasePreview?.state === "current"}>{releaseLoading ? <Loader2 className="animate-spin" /> : <Rocket />}Activate live schema</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </PageTransition>
}

function ReleaseMetric({ label, value, tone = "default" }: { label: string; value: string; tone?: "default" | "info" | "success" | "warning" }) {
  const color = tone === "success" ? "text-emerald-400" : tone === "warning" ? "text-amber-300" : tone === "info" ? "text-sky-400" : "text-foreground"
  return <div className="bg-card p-3"><p className="text-[9px] font-black uppercase text-muted-foreground">{label}</p><p className={`mt-1 text-sm font-black capitalize ${color}`}>{value}</p></div>
}

function ReleaseChange({ label, values, tone }: { label: string; values: string[]; tone: "success" | "warning" | "danger" }) {
  const color = tone === "success" ? "border-emerald-500/20 bg-emerald-500/5 text-emerald-300" : tone === "warning" ? "border-amber-500/20 bg-amber-500/5 text-amber-300" : "border-red-500/20 bg-red-500/5 text-red-300"
  return <div className={`min-h-24 rounded-md border p-3 ${color}`}><p className="text-[9px] font-black uppercase">{label} · {values.length}</p><p className="mt-2 text-[10px] leading-4">{values.length ? values.join(", ") : "None"}</p></div>
}

function FieldLabel({ text, children }: { text: string; children: React.ReactNode }) { return <label className="block text-[10px] font-black uppercase text-muted-foreground">{text}<div className="mt-2 normal-case">{children}</div></label> }

function FieldEditor({ field, index, count, update, move, remove }: { field: ProductSpecificationField; index: number; count: number; update: (patch: Partial<ProductSpecificationField>) => void; move: (direction: -1 | 1) => void; remove: () => void }) {
  return <section className="rounded-md border border-border bg-zinc-950/30 p-3"><div className="mb-3 flex items-center justify-between"><div className="flex items-center gap-2"><span className="flex h-6 w-6 items-center justify-center rounded bg-zinc-900 text-[10px] font-black text-muted-foreground">{index + 1}</span><Badge variant={field.requirement_level === "required" ? "destructive" : field.requirement_level === "conditional" ? "orange" : "zinc"}>{field.requirement_level}</Badge></div><div className="flex gap-1"><Button size="icon" variant="ghost" onClick={() => move(-1)} disabled={index === 0} aria-label="Move up"><ArrowUp /></Button><Button size="icon" variant="ghost" onClick={() => move(1)} disabled={index === count - 1} aria-label="Move down"><ArrowDown /></Button><Button size="icon" variant="ghost" onClick={remove} disabled={field.key === "quantity"} aria-label="Remove"><Trash2 className="text-red-400" /></Button></div></div><div className="grid grid-cols-1 gap-3 md:grid-cols-2"><FieldLabel text="Field key"><Input value={field.key} onChange={(event) => update({ key: event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_") })} disabled={field.key === "quantity"} /></FieldLabel><FieldLabel text="Label"><Input value={field.label} onChange={(event) => update({ label: event.target.value })} /></FieldLabel><div className="md:col-span-2"><FieldLabel text="Buyer question"><Input value={field.question} onChange={(event) => update({ question: event.target.value })} /></FieldLabel></div><FieldLabel text="Requirement"><select value={field.requirement_level} onChange={(event) => update({ requirement_level: event.target.value as ProductSpecificationField["requirement_level"] })} className="h-9 w-full rounded-md border border-border bg-zinc-900/50 px-3 text-xs text-foreground"><option value="required">Required</option><option value="conditional">Conditional</option><option value="optional">Optional</option></select></FieldLabel><FieldLabel text="Answer control"><select value={field.input_type} onChange={(event) => update({ input_type: event.target.value as ProductSpecificationField["input_type"] })} className="h-9 w-full rounded-md border border-border bg-zinc-900/50 px-3 text-xs text-foreground"><option value="text">Text</option><option value="number">Number</option><option value="single_select">Single select</option><option value="multi_select">Multi select</option></select></FieldLabel><FieldLabel text="Unit"><Input value={field.unit_type || ""} onChange={(event) => update({ unit_type: event.target.value || null })} placeholder="mm, pieces, kN" /></FieldLabel><FieldLabel text="Options"><Input value={field.options.join(", ")} onChange={(event) => update({ options: splitValues(event.target.value) })} placeholder="M6, M8, M10" /></FieldLabel>{field.requirement_level === "conditional" ? <><FieldLabel text="Depends on"><Input value={String(field.condition.field || "")} onChange={(event) => update({ condition: { ...field.condition, field: event.target.value, operator: "in" } })} placeholder="material" /></FieldLabel><FieldLabel text="Required for values"><Input value={Array.isArray(field.condition.values) ? field.condition.values.join(", ") : ""} onChange={(event) => update({ condition: { ...field.condition, operator: "in", values: splitValues(event.target.value) } })} /></FieldLabel></> : null}</div><div className="mt-3 flex flex-wrap gap-4 text-[10px] text-muted-foreground"><Check label="Custom answer" checked={field.allow_custom} change={(checked) => update({ allow_custom: checked })} /><Check label="Allow Not sure" checked={field.allow_unknown} change={(checked) => update({ allow_unknown: checked })} /><Check label="Active" checked={field.is_active} change={(checked) => update({ is_active: checked })} /></div></section>
}

function Check({ label, checked, change }: { label: string; checked: boolean; change: (checked: boolean) => void }) { return <label className="flex items-center gap-2"><input type="checkbox" checked={checked} onChange={(event) => change(event.target.checked)} />{label}</label> }

function PreviewPanel({ preview, value, setValue, answer }: { preview: Preview | null; value: string; setValue: (value: string) => void; answer: () => void }) {
  if (!preview) return <div className="rounded-md border border-dashed border-border p-6 text-center"><ListChecks className="mx-auto mb-2 text-muted-foreground" /><p className="text-xs font-bold text-foreground">Test before publish</p><p className="mt-1 text-[10px] text-muted-foreground">See the exact next question shared by mobile and WhatsApp.</p></div>
  if (preview.plan.ready) return <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 p-4"><CheckCircle2 className="mb-2 text-emerald-400" /><p className="text-sm font-black text-foreground">Ready to route</p><p className="mt-1 text-[10px] text-muted-foreground">Every required specification is complete.</p></div>
  return <div className="rounded-md border border-border bg-zinc-950/40 p-4"><div className="mb-3 flex justify-between"><Badge variant="orange">{preview.prompt?.progress?.current || 1} / {preview.prompt?.progress?.total || preview.plan.missing_fields.length}</Badge><span className="text-[10px] text-muted-foreground">{preview.plan.missing_fields.length} remaining</span></div><p className="text-[10px] font-black uppercase text-primary">{preview.prompt?.label || preview.plan.next_label}</p><p className="mt-2 text-sm font-bold leading-5 text-foreground">{preview.prompt?.question || preview.plan.question}</p>{preview.prompt?.options?.length ? <div className="mt-3 flex flex-wrap gap-1.5">{preview.prompt.options.map((option) => <button key={option} onClick={() => setValue(option)} className="rounded border border-border px-2 py-1 text-[10px] text-muted-foreground hover:border-primary">{option}</button>)}</div> : null}<div className="mt-3 flex gap-2"><Input value={value} onChange={(event) => setValue(event.target.value)} placeholder="Test answer" onKeyDown={(event) => { if (event.key === "Enter") answer() }} /><Button size="icon" onClick={answer} aria-label="Apply test answer"><Send /></Button></div></div>
}
