"use client"

import { useCallback, useEffect, useState } from "react"
import { CheckCircle2, Clock3, Headphones, RefreshCw, Send } from "lucide-react"
import { toast } from "sonner"

import PageTransition from "@/components/page-transition"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { api, SupportRequest } from "@/lib/api"
import { cn, formatDate } from "@/lib/utils"

type Filter = "pending" | "resolved" | "all"

const filters: Array<{ label: string; value: Filter }> = [
  { label: "Pending", value: "pending" },
  { label: "Resolved", value: "resolved" },
  { label: "All", value: "all" },
]

export default function SupportRequestsPage() {
  const [filter, setFilter] = useState<Filter>("pending")
  const [requests, setRequests] = useState<SupportRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [resolvingId, setResolvingId] = useState<string | null>(null)
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({})

  const loadRequests = useCallback(async (showConfirmation = false) => {
    try {
      if (showConfirmation) setRefreshing(true)
      const processed = filter === "all" ? undefined : filter === "resolved"
      setRequests(await api.getSupportRequests(processed))
      if (showConfirmation) toast.success("Support queue updated")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load support requests")
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [filter])

  useEffect(() => {
    const timer = window.setTimeout(() => void loadRequests(), 0)
    return () => window.clearTimeout(timer)
  }, [loadRequests])

  const resolveRequest = async (request: SupportRequest) => {
    try {
      setResolvingId(request.id)
      await api.resolveSupportRequest(request.id)
      toast.success("Support request resolved")
      await loadRequests()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not resolve support request")
    } finally {
      setResolvingId(null)
    }
  }

  const respondRequest = async (request: SupportRequest, resolve: boolean) => {
    const response = (replyDrafts[request.id] || "").trim()
    if (response.length < 2) {
      toast.error("Write a reply before sending")
      return
    }
    try {
      setResolvingId(request.id)
      await api.respondToSupportRequest(request.id, response, resolve)
      setReplyDrafts((current) => ({ ...current, [request.id]: "" }))
      toast.success(resolve ? "Reply sent and request resolved" : "Reply sent; waiting for the user")
      await loadRequests()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send support reply")
    } finally {
      setResolvingId(null)
    }
  }

  return (
    <PageTransition>
      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-orange-400">
            <Headphones size={18} />
            <span className="text-[10px] font-black uppercase tracking-widest">Customer operations</span>
          </div>
          <h1 className="text-2xl font-black text-zinc-100">Support Requests</h1>
          <p className="mt-1.5 text-xs text-zinc-400">Questions submitted from the Yaar mobile app.</p>
        </div>
        <Button variant="outline" onClick={() => void loadRequests(true)} disabled={refreshing} className="gap-2 border-white/10 text-zinc-300">
          <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
          Refresh
        </Button>
      </header>

      <div className="mb-6 inline-flex rounded-lg border border-white/10 bg-zinc-950/50 p-1">
        {filters.map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => {
              setLoading(true)
              setFilter(item.value)
            }}
            className={cn(
              "rounded-md px-4 py-2 text-xs font-bold transition-colors",
              filter === item.value ? "bg-orange-500 text-white" : "text-zinc-400 hover:bg-white/5 hover:text-white",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex min-h-64 items-center justify-center text-zinc-500">
          <RefreshCw className="animate-spin" size={20} />
        </div>
      ) : requests.length === 0 ? (
        <Card className="border-white/5 bg-zinc-950/45">
          <CardContent className="flex min-h-64 flex-col items-center justify-center text-center">
            <CheckCircle2 className="mb-3 text-emerald-400" size={30} />
            <h2 className="font-bold text-zinc-100">Queue is clear</h2>
            <p className="mt-1 text-xs text-zinc-500">No matching support requests right now.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {requests.map((request) => {
            return (
              <Card key={request.id} className="border-white/5 bg-zinc-950/45">
                <CardContent className="p-5">
                  <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="mb-3 flex flex-wrap items-center gap-2">
                        <Badge variant={request.processed ? "secondary" : "orange"}>{request.status === "waiting_for_user" ? "Waiting for user" : request.status === "in_progress" ? "In progress" : request.processed ? "Resolved" : "Pending"}</Badge>
                        <Badge variant="outline" className="gap-1 border-white/10 text-zinc-300">
                          Mobile app
                        </Badge>
                        <span className="text-[10px] font-bold uppercase text-zinc-500">{request.role}</span>
                      </div>
                      <div className="space-y-3">
                        {(request.messages?.length ? request.messages : [{ id: `${request.id}-initial`, sender: "user" as const, message: request.message, created_at: request.created_at }]).map((message) => (
                          <div key={message.id} className={message.sender === "admin" ? "border-l-2 border-orange-500 pl-3" : "border-l-2 border-white/15 pl-3"}>
                            <p className="text-[10px] font-black uppercase text-zinc-500">{message.sender === "admin" ? "Yaar team" : "User"}</p>
                            <p className="whitespace-pre-wrap text-sm leading-6 text-zinc-100">{message.message}</p>
                          </div>
                        ))}
                      </div>
                      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-zinc-400">
                        <span>{request.phone}</span>
                        <span className="flex items-center gap-1.5"><Clock3 size={13} />{formatDate(request.created_at)}</span>
                      </div>
                    </div>
                  </div>
                  {!request.processed && (
                    <div className="mt-5 border-t border-white/5 pt-4">
                      <label htmlFor={`reply-${request.id}`} className="mb-2 block text-[10px] font-black uppercase tracking-wider text-zinc-500">Reply in app</label>
                      <textarea
                        id={`reply-${request.id}`}
                        value={replyDrafts[request.id] || ""}
                        onChange={(event) => setReplyDrafts((current) => ({ ...current, [request.id]: event.target.value }))}
                        maxLength={4000}
                        rows={3}
                        placeholder="Write a clear response for the user..."
                        className="w-full resize-y rounded-md border border-white/10 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-orange-500"
                      />
                      <div className="mt-3 flex flex-wrap justify-end gap-2">
                        <Button variant="outline" onClick={() => void resolveRequest(request)} disabled={resolvingId === request.id} className="gap-2 border-white/10">
                          <CheckCircle2 size={14} />Resolve without reply
                        </Button>
                        <Button variant="outline" onClick={() => void respondRequest(request, false)} disabled={resolvingId === request.id || !(replyDrafts[request.id] || "").trim()} className="gap-2 border-orange-500/40 text-orange-300 hover:bg-orange-500/10">
                          {resolvingId === request.id ? <RefreshCw size={14} className="animate-spin" /> : <Send size={14} />}
                          Reply
                        </Button>
                        <Button onClick={() => void respondRequest(request, true)} disabled={resolvingId === request.id || !(replyDrafts[request.id] || "").trim()} className="gap-2 bg-orange-500 text-white hover:bg-orange-600">
                          {resolvingId === request.id ? <RefreshCw size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                          Reply and resolve
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </PageTransition>
  )
}
