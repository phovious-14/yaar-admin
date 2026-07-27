"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { JSONTemplate, UnlayerEditor, UnlayerEmbed } from "@unlayer/types"
import {
  CheckCircle2,
  Eye,
  History,
  LayoutTemplate,
  Mail,
  Plus,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldCheck,
  TestTube2,
  Users,
} from "lucide-react"
import { toast } from "sonner"

import PageTransition from "@/components/page-transition"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { api, type EmailCampaign, type WaitlistContact } from "@/lib/api"

type View = "design" | "audience" | "history"
type BuilderExport = { design: Record<string, unknown>; html: string }

const emptyMeta = { name: "", subject: "", preview_text: "" }
let unlayerLoader: Promise<void> | null = null

declare global {
  interface Window {
    unlayer?: UnlayerEmbed
  }
}

function loadUnlayer(): Promise<void> {
  if (window.unlayer) return Promise.resolve()
  if (unlayerLoader) return unlayerLoader
  unlayerLoader = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>("script[data-yaar-unlayer]")
    const script = existing ?? document.createElement("script")
    const loaded = () => resolve()
    const failed = () => reject(new Error("Could not load the visual email builder"))
    script.addEventListener("load", loaded, { once: true })
    script.addEventListener("error", failed, { once: true })
    if (!existing) {
      script.src = "https://editor.unlayer.com/embed.js?2"
      script.async = true
      script.dataset.yaarUnlayer = "true"
      document.head.appendChild(script)
    }
  })
  return unlayerLoader
}

export default function EmailCampaignsPage() {
  const editorRef = useRef<UnlayerEditor<"email"> | null>(null)
  const [environment, setEnvironment] = useState<"production" | "staging" | null>(null)
  const [contacts, setContacts] = useState<WaitlistContact[]>([])
  const [campaigns, setCampaigns] = useState<EmailCampaign[]>([])
  const [activeCampaign, setActiveCampaign] = useState<EmailCampaign | null>(null)
  const [meta, setMeta] = useState(emptyMeta)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [search, setSearch] = useState("")
  const [view, setView] = useState<View>("design")
  const [editorReady, setEditorReady] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [testEmail, setTestEmail] = useState("")
  const [sendConfirmation, setSendConfirmation] = useState("")
  const handleEditorReady = useCallback(() => setEditorReady(true), [])

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const envResponse = await fetch("/api/admin-environment", { cache: "no-store" })
      const envData = await envResponse.json()
      const env = envData.environment === "staging" ? "staging" : "production"
      setEnvironment(env)
      if (env === "staging") return
      const [contactData, campaignData] = await Promise.all([
        api.getWaitlistContacts(),
        api.getEmailCampaigns(),
      ])
      setContacts(contactData.items)
      setCampaigns(campaignData)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load email operations")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => void loadData(), 0)
    return () => window.clearTimeout(timer)
  }, [loadData])

  useEffect(() => {
    let cancelled = false
    void loadUnlayer()
      .then(() => {
        if (cancelled || !window.unlayer) return
        const editor = window.unlayer.createEditor({
          id: "yaar-email-builder",
          displayMode: "email",
          appearance: { theme: "modern_dark" },
          mergeTags: {
            first_name: { name: "First name", value: "{{first_name}}" },
            email: { name: "Email", value: "{{email}}" },
          },
        })
        editorRef.current = editor
        editor.addEventListener("editor:ready", handleEditorReady)
      })
      .catch((error) => {
        toast.error(error instanceof Error ? error.message : "Email builder failed to load")
      })
    return () => {
      cancelled = true
      editorRef.current?.destroy()
      editorRef.current = null
    }
  }, [handleEditorReady])

  useEffect(() => {
    if (!editorReady) return
    if (activeCampaign?.design_json) {
      editorRef.current?.loadDesign(
        activeCampaign.design_json as JSONTemplate<"email">,
      )
    } else {
      editorRef.current?.loadBlank()
    }
  }, [activeCampaign, editorReady])

  const eligibleContacts = useMemo(
    () =>
      contacts.filter(
        (contact) =>
          contact.email_consent &&
          contact.email_status === "active" &&
          [contact.name, contact.email, contact.city]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(search.toLowerCase()),
      ),
    [contacts, search],
  )

  const allVisibleSelected =
    eligibleContacts.length > 0 && eligibleContacts.every((contact) => selected.has(contact.id))

  function exportBuilder(): Promise<BuilderExport> {
    return new Promise((resolve, reject) => {
      const editor = editorRef.current
      if (!editor) {
        reject(new Error("Email builder is still loading"))
        return
      }
      editor.exportHtml(
        ({ design, html }) => resolve({ design: design as Record<string, unknown>, html }),
        { cleanup: true, inlineStyles: true, minify: true },
      )
    })
  }

  async function persistDraft(): Promise<EmailCampaign> {
    if (!meta.name.trim() || !meta.subject.trim()) {
      throw new Error("Campaign name and subject are required")
    }
    const exported = await exportBuilder()
    const payload = {
      name: meta.name.trim(),
      subject: meta.subject.trim(),
      preview_text: meta.preview_text.trim() || undefined,
      headline: meta.subject.trim(),
      body_text: "This campaign contains a visual HTML email.",
      design_json: exported.design,
      html_body: exported.html,
    }
    const campaign = activeCampaign
      ? await api.updateEmailCampaign(activeCampaign.id, payload)
      : await api.createEmailCampaign(payload)
    setActiveCampaign(campaign)
    setCampaigns((items) => {
      const exists = items.some((item) => item.id === campaign.id)
      return exists
        ? items.map((item) => (item.id === campaign.id ? campaign : item))
        : [campaign, ...items]
    })
    return campaign
  }

  async function saveDraft() {
    setBusy(true)
    try {
      await persistDraft()
      toast.success("Visual email draft saved")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save draft")
    } finally {
      setBusy(false)
    }
  }

  async function previewEmail() {
    const previewWindow = window.open("", "_blank")
    try {
      const { html } = await exportBuilder()
      if (!previewWindow) throw new Error("Allow popups to preview this email")
      previewWindow.document.open()
      previewWindow.document.write(html)
      previewWindow.document.close()
    } catch (error) {
      previewWindow?.close()
      toast.error(error instanceof Error ? error.message : "Could not preview email")
    }
  }

  async function sendTest() {
    if (!testEmail) return
    setBusy(true)
    try {
      const campaign = await persistDraft()
      await api.testEmailCampaign(campaign.id, testEmail)
      const updated = { ...campaign, test_sent_at: new Date().toISOString() }
      setActiveCampaign(updated)
      setCampaigns((items) =>
        items.map((item) => (item.id === updated.id ? updated : item)),
      )
      toast.success(`Test email sent to ${testEmail}`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Test email failed")
    } finally {
      setBusy(false)
    }
  }

  async function launchCampaign() {
    if (!activeCampaign || sendConfirmation !== "SEND" || selected.size === 0) return
    setBusy(true)
    try {
      const result = await api.launchEmailCampaign(activeCampaign.id, Array.from(selected))
      toast.success(`Campaign queued for ${result.recipient_count} recipients`)
      setSelected(new Set())
      setSendConfirmation("")
      startNew()
      await loadData()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Campaign launch failed")
    } finally {
      setBusy(false)
    }
  }

  async function retryCampaign(campaign: EmailCampaign) {
    setBusy(true)
    try {
      const result = await api.retryEmailCampaign(campaign.id)
      toast.success(`Re-queued ${result.recipient_count} pending deliveries`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Retry failed")
    } finally {
      setBusy(false)
    }
  }

  function startNew() {
    setActiveCampaign(null)
    setMeta(emptyMeta)
    setSendConfirmation("")
    editorRef.current?.loadBlank()
    setView("design")
  }

  function openCampaign(campaign: EmailCampaign) {
    if (campaign.status !== "draft") return
    setActiveCampaign(campaign)
    setMeta({
      name: campaign.name,
      subject: campaign.subject,
      preview_text: campaign.preview_text ?? "",
    })
    setView("design")
  }

  function toggleAllVisible() {
    setSelected((current) => {
      const next = new Set(current)
      if (allVisibleSelected) {
        eligibleContacts.forEach((contact) => next.delete(contact.id))
      } else {
        eligibleContacts.forEach((contact) => next.add(contact.id))
      }
      return next
    })
  }

  if (environment === "staging") {
    return (
      <PageTransition>
        <div className="mx-auto max-w-3xl py-20">
          <ShieldCheck className="h-9 w-9 text-amber-400" />
          <h1 className="mt-5 text-2xl font-black uppercase">Production-only operation</h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Switch the admin environment to production to design, test, or launch waitlist email.
          </p>
        </div>
      </PageTransition>
    )
  }

  return (
    <PageTransition>
      <header className="mb-5 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <div className="flex items-center gap-2">
            <LayoutTemplate className="h-5 w-5 text-orange-400" />
            <h1 className="text-2xl font-black uppercase">Email Builder</h1>
            <Badge variant="orange">Production</Badge>
          </div>
          <p className="mt-2 text-xs font-bold uppercase text-muted-foreground">
            Design, test, select recipients, and launch from one audited workspace
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={startNew} title="Start a new email">
            <Plus size={14} /> New
          </Button>
          <Button variant="outline" onClick={previewEmail} disabled={!editorReady} title="Preview email">
            <Eye size={14} /> Preview
          </Button>
          <Button onClick={saveDraft} disabled={busy || !editorReady}>
            <Save size={14} /> Save draft
          </Button>
        </div>
      </header>

      <nav className="mb-5 flex w-fit border border-white/10 bg-zinc-950 p-1">
        <ViewButton active={view === "design"} onClick={() => setView("design")} icon={LayoutTemplate}>
          Design
        </ViewButton>
        <ViewButton active={view === "audience"} onClick={() => setView("audience")} icon={Users}>
          Audience &amp; send
        </ViewButton>
        <ViewButton active={view === "history"} onClick={() => setView("history")} icon={History}>
          History
        </ViewButton>
      </nav>

      {view === "design" && (
        <section>
          <div className="mb-4 grid gap-3 lg:grid-cols-3">
            <Field label="Internal campaign name">
              <Input
                value={meta.name}
                onChange={(event) => setMeta({ ...meta, name: event.target.value })}
                placeholder="July early access"
              />
            </Field>
            <Field label="Email subject">
              <Input
                value={meta.subject}
                onChange={(event) => setMeta({ ...meta, subject: event.target.value })}
                placeholder="Your Yaar access is ready"
              />
            </Field>
            <Field label="Inbox preview text">
              <Input
                value={meta.preview_text}
                onChange={(event) => setMeta({ ...meta, preview_text: event.target.value })}
                placeholder="A short line shown beside the subject"
              />
            </Field>
          </div>

          <div className="h-[680px] min-h-[560px] overflow-auto border border-white/10 bg-white">
            <div id="yaar-email-builder" className="h-full min-w-[1000px]" />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            The unsubscribe footer is added by the server to every exported email.
          </p>
        </section>
      )}

      {view === "audience" && (
        <section className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-black uppercase">Eligible waitlist audience</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {selected.size} selected from {eligibleContacts.length} visible contacts
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3 top-3 h-4 w-4 text-zinc-500" />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search contacts"
                  className="pl-9"
                />
              </div>
            </div>
            <div className="overflow-hidden border border-white/10">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={toggleAllVisible}
                        aria-label="Select all visible contacts"
                        className="h-4 w-4 accent-orange-500"
                      />
                    </TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Joined</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {eligibleContacts.map((contact) => (
                    <TableRow key={contact.id}>
                      <TableCell>
                        <input
                          type="checkbox"
                          checked={selected.has(contact.id)}
                          onChange={() =>
                            setSelected((current) => {
                              const next = new Set(current)
                              if (next.has(contact.id)) next.delete(contact.id)
                              else next.add(contact.id)
                              return next
                            })
                          }
                          aria-label={`Select ${contact.email}`}
                          className="h-4 w-4 accent-orange-500"
                        />
                      </TableCell>
                      <TableCell>
                        <div className="font-semibold">{contact.name || "Unnamed"}</div>
                        <div className="mt-0.5 text-xs text-muted-foreground">{contact.email}</div>
                      </TableCell>
                      <TableCell className="capitalize">{contact.role}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(contact.created_at).toLocaleDateString("en-IN")}
                      </TableCell>
                    </TableRow>
                  ))}
                  {!loading && eligibleContacts.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="py-10 text-center text-muted-foreground">
                        No eligible contacts match this view.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>

          <aside className="border-l border-white/10 pl-6">
            <h2 className="text-sm font-black uppercase">Delivery checks</h2>
            <div className="mt-5 space-y-6">
              <div>
                <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase">
                  <TestTube2 size={14} className="text-sky-400" /> Required test
                </div>
                <Input
                  type="email"
                  value={testEmail}
                  onChange={(event) => setTestEmail(event.target.value)}
                  placeholder="Your test inbox"
                />
                <Button
                  variant="outline"
                  onClick={sendTest}
                  disabled={busy || !testEmail || !editorReady}
                  className="mt-2 w-full"
                >
                  <Mail size={14} /> Save and send test
                </Button>
                {activeCampaign?.test_sent_at && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-emerald-400">
                    <CheckCircle2 size={13} /> Test sent successfully
                  </p>
                )}
              </div>

              <div className="border-t border-white/10 pt-5">
                <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase">
                  <ShieldCheck size={14} className="text-orange-400" /> Final confirmation
                </div>
                <p className="mb-3 text-xs leading-5 text-muted-foreground">
                  Type SEND to queue this frozen design for {selected.size} selected contacts.
                </p>
                <Input
                  value={sendConfirmation}
                  onChange={(event) => setSendConfirmation(event.target.value)}
                  placeholder="Type SEND"
                />
                <Button
                  onClick={launchCampaign}
                  disabled={
                    busy ||
                    !activeCampaign?.test_sent_at ||
                    selected.size === 0 ||
                    sendConfirmation !== "SEND"
                  }
                  className="mt-3 w-full"
                >
                  <Send size={14} /> Queue {selected.size} emails
                </Button>
              </div>
            </div>
          </aside>
        </section>
      )}

      {view === "history" && (
        <section>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-black uppercase">Campaign history</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Reopen drafts or inspect immutable launched campaigns.
              </p>
            </div>
            <Button variant="outline" onClick={loadData} disabled={loading}>
              <RefreshCw className={loading ? "animate-spin" : ""} size={14} /> Refresh
            </Button>
          </div>
          <div className="divide-y divide-white/10 border-y border-white/10">
            {campaigns.map((campaign) => (
              <div key={campaign.id} className="flex items-center justify-between gap-4 py-4">
                <button
                  onClick={() => openCampaign(campaign)}
                  disabled={campaign.status !== "draft"}
                  className="min-w-0 flex-1 text-left disabled:cursor-default"
                >
                  <div className="font-semibold">{campaign.name}</div>
                  <div className="mt-1 text-xs text-muted-foreground">{campaign.subject}</div>
                </button>
                <div className="flex items-center gap-3">
                  {campaign.status === "sending" && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => retryCampaign(campaign)}
                      disabled={busy}
                      title="Retry pending queue delivery"
                    >
                      <RefreshCw size={13} />
                    </Button>
                  )}
                  <div className="text-right">
                    <Badge variant="orange">{campaign.status}</Badge>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {campaign.recipient_count} recipients
                    </div>
                  </div>
                </div>
              </div>
            ))}
            {!loading && campaigns.length === 0 && (
              <p className="py-8 text-sm text-muted-foreground">No campaigns created yet.</p>
            )}
          </div>
        </section>
      )}
    </PageTransition>
  )
}

function ViewButton({
  active,
  onClick,
  icon: Icon,
  children,
}: {
  active: boolean
  onClick: () => void
  icon: typeof Users
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      className={`flex h-9 items-center gap-2 px-3 text-xs font-bold uppercase ${
        active ? "bg-orange-500 text-white" : "text-muted-foreground hover:text-white"
      }`}
    >
      <Icon size={14} /> {children}
    </button>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[9px] font-black uppercase text-muted-foreground">
        {label}
      </span>
      {children}
    </label>
  )
}
