"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import {
  CheckCircle2,
  Mail,
  RefreshCw,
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
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { api, EmailCampaign, WaitlistContact } from "@/lib/api"

const emptyDraft = {
  name: "",
  subject: "",
  preview_text: "",
  headline: "",
  body_text: "",
  cta_label: "",
  cta_url: "",
}

export default function EmailCampaignsPage() {
  const [environment, setEnvironment] = useState<"production" | "staging" | null>(null)
  const [contacts, setContacts] = useState<WaitlistContact[]>([])
  const [campaigns, setCampaigns] = useState<EmailCampaign[]>([])
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [search, setSearch] = useState("")
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState(emptyDraft)
  const [activeCampaign, setActiveCampaign] = useState<EmailCampaign | null>(null)
  const [testEmail, setTestEmail] = useState("")
  const [sendConfirmation, setSendConfirmation] = useState("")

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

  async function createDraft() {
    if (!draft.name || !draft.subject || !draft.headline || !draft.body_text) {
      toast.error("Campaign name, subject, headline and message are required")
      return
    }
    setBusy(true)
    try {
      const campaign = await api.createEmailCampaign(draft)
      setActiveCampaign(campaign)
      setCampaigns((items) => [campaign, ...items])
      toast.success("Campaign draft created")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create campaign")
    } finally {
      setBusy(false)
    }
  }

  async function sendTest() {
    if (!activeCampaign || !testEmail) return
    setBusy(true)
    try {
      await api.testEmailCampaign(activeCampaign.id, testEmail)
      const updated = { ...activeCampaign, test_sent_at: new Date().toISOString() }
      setActiveCampaign(updated)
      setCampaigns((items) =>
        items.map((campaign) => (campaign.id === updated.id ? updated : campaign)),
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
      setActiveCampaign(null)
      setDraft(emptyDraft)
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

  function openCampaign(campaign: EmailCampaign) {
    setActiveCampaign(campaign)
    setDraft({
      name: campaign.name,
      subject: campaign.subject,
      preview_text: campaign.preview_text ?? "",
      headline: campaign.headline,
      body_text: campaign.body_text,
      cta_label: campaign.cta_label ?? "",
      cta_url: campaign.cta_url ?? "",
    })
  }

  if (environment === "staging") {
    return (
      <PageTransition>
        <div className="mx-auto max-w-3xl py-20">
          <ShieldCheck className="h-9 w-9 text-amber-400" />
          <h1 className="mt-5 text-2xl font-black uppercase tracking-wider">
            Production-only operation
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
            Waitlist campaigns are disabled in staging. Switch the admin environment to
            production before viewing contacts, testing templates, or launching email.
          </p>
        </div>
      </PageTransition>
    )
  }

  return (
    <PageTransition>
      <header className="mb-7 flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <div className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-orange-400" />
            <h1 className="text-2xl font-black uppercase tracking-wider">Email Campaigns</h1>
            <Badge variant="orange">Production</Badge>
          </div>
          <p className="mt-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Notify consented early-access contacts with audited, unsubscribe-safe delivery
          </p>
        </div>
        <Button variant="outline" onClick={loadData} disabled={loading}>
          <RefreshCw className={loading ? "animate-spin" : ""} size={14} />
          Refresh
        </Button>
      </header>

      <div className="mb-7 grid gap-4 md:grid-cols-3">
        <Metric label="Waitlist contacts" value={contacts.length} icon={Users} />
        <Metric label="Eligible for email" value={contacts.filter((item) => item.email_status === "active" && item.email_consent).length} icon={CheckCircle2} />
        <Metric label="Campaigns" value={campaigns.length} icon={Mail} />
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(360px,.75fr)]">
        <section className="min-w-0">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-black uppercase tracking-wider">Audience</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {selected.size} selected from {eligibleContacts.length} visible eligible contacts
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-3 h-4 w-4 text-zinc-500" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name, email or city"
                className="pl-9"
              />
            </div>
          </div>

          <Card className="overflow-hidden border-white/5">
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
                  <TableHead>Status</TableHead>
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
                      <div className="font-semibold text-foreground">{contact.name || "Unnamed"}</div>
                      <div className="mt-0.5 text-xs text-muted-foreground">{contact.email}</div>
                    </TableCell>
                    <TableCell className="capitalize">{contact.role}</TableCell>
                    <TableCell><Badge variant="orange">{contact.email_status}</Badge></TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(contact.created_at).toLocaleDateString("en-IN")}
                    </TableCell>
                  </TableRow>
                ))}
                {!loading && eligibleContacts.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                      No eligible contacts match this view.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Card>

          <section className="mt-8">
            <h2 className="mb-3 text-sm font-black uppercase tracking-wider">Campaign history</h2>
            <div className="divide-y divide-white/5 border-y border-white/5">
              {campaigns.map((campaign) => (
                <div
                  key={campaign.id}
                  className="flex w-full items-center justify-between gap-4 py-4"
                >
                  <button
                    onClick={() => campaign.status === "draft" && openCampaign(campaign)}
                    className="min-w-0 flex-1 text-left hover:text-orange-300"
                  >
                    <div className="font-semibold">{campaign.name}</div>
                    <div className="mt-1 text-xs text-muted-foreground">{campaign.subject}</div>
                  </button>
                  <div className="flex items-center gap-3 text-right">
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
                    <div>
                    <Badge variant="orange">{campaign.status}</Badge>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {campaign.recipient_count} recipients
                    </div>
                    </div>
                  </div>
                </div>
              ))}
              {!loading && campaigns.length === 0 && (
                <p className="py-6 text-sm text-muted-foreground">No campaigns created yet.</p>
              )}
            </div>
          </section>
        </section>

        <aside className="border-l border-white/5 pl-0 xl:pl-6">
          <h2 className="text-sm font-black uppercase tracking-wider">Compose</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Create a fixed Yaar-branded message. A successful test is required before launch.
          </p>

          <div className="mt-5 space-y-4">
            <Field label="Internal campaign name">
              <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} disabled={!!activeCampaign} />
            </Field>
            <Field label="Subject">
              <Input value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} disabled={!!activeCampaign} />
            </Field>
            <Field label="Preview text">
              <Input value={draft.preview_text} onChange={(e) => setDraft({ ...draft, preview_text: e.target.value })} disabled={!!activeCampaign} />
            </Field>
            <Field label="Headline">
              <Input value={draft.headline} onChange={(e) => setDraft({ ...draft, headline: e.target.value })} disabled={!!activeCampaign} />
            </Field>
            <Field label="Message">
              <textarea
                value={draft.body_text}
                onChange={(e) => setDraft({ ...draft, body_text: e.target.value })}
                disabled={!!activeCampaign}
                rows={8}
                className="w-full border border-white/10 bg-zinc-950 px-3 py-2 text-sm leading-6 outline-none focus:border-orange-500 disabled:opacity-60"
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="CTA label">
                <Input value={draft.cta_label} onChange={(e) => setDraft({ ...draft, cta_label: e.target.value })} disabled={!!activeCampaign} />
              </Field>
              <Field label="CTA URL">
                <Input value={draft.cta_url} onChange={(e) => setDraft({ ...draft, cta_url: e.target.value })} disabled={!!activeCampaign} placeholder="https://" />
              </Field>
            </div>

            {!activeCampaign ? (
              <Button onClick={createDraft} disabled={busy} className="w-full">
                <Mail size={14} />
                Save campaign draft
              </Button>
            ) : (
              <>
                <div className="border-t border-white/5 pt-5">
                  <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                    <TestTube2 size={14} className="text-sky-400" />
                    Required test
                  </div>
                  <div className="flex gap-2">
                    <Input
                      type="email"
                      value={testEmail}
                      onChange={(event) => setTestEmail(event.target.value)}
                      placeholder="Your test inbox"
                    />
                    <Button variant="outline" onClick={sendTest} disabled={busy || !testEmail}>
                      Send test
                    </Button>
                  </div>
                  {activeCampaign.test_sent_at && (
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-emerald-400">
                      <CheckCircle2 size={13} /> Test sent successfully
                    </p>
                  )}
                </div>

                <div className="border-t border-white/5 pt-5">
                  <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                    <ShieldCheck size={14} className="text-orange-400" />
                    Final confirmation
                  </div>
                  <p className="mb-3 text-xs leading-5 text-muted-foreground">
                    This queues one immutable delivery for each of the {selected.size} selected
                    contacts. Type SEND to continue.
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
                      !activeCampaign.test_sent_at ||
                      selected.size === 0 ||
                      sendConfirmation !== "SEND"
                    }
                    className="mt-3 w-full"
                  >
                    <Send size={14} />
                    Queue {selected.size} emails
                  </Button>
                </div>
              </>
            )}
          </div>
        </aside>
      </div>
    </PageTransition>
  )
}

function Metric({
  label,
  value,
  icon: Icon,
}: {
  label: string
  value: number
  icon: typeof Users
}) {
  return (
    <div className="flex items-center justify-between border-y border-white/5 px-1 py-4">
      <div>
        <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-black">{value.toLocaleString("en-IN")}</p>
      </div>
      <Icon className="h-5 w-5 text-orange-400" />
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[9px] font-black uppercase tracking-widest text-muted-foreground">
        {label}
      </span>
      {children}
    </label>
  )
}
