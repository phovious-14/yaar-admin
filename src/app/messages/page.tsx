"use client"

import { useEffect, useState, Suspense } from "react"
import Link from "next/link"
import { useSearchParams, useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { 
  Search, 
  Filter, 
  AlertCircle, 
  RefreshCw, 
  ArrowUpRight, 
  ArrowDownLeft, 
  CheckCircle2, 
  HelpCircle,
  ExternalLink
} from "lucide-react"
import { toast } from "sonner"
import { api, MessageLog } from "@/lib/api"
import PageTransition from "@/components/page-transition"
import { formatDate } from "@/lib/utils"

// Shadcn UI Components
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { 
  Table, 
  TableHeader, 
  TableBody, 
  TableHead, 
  TableRow, 
  TableCell 
} from "@/components/ui/table"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"

function MessagesContent() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const [messages, setMessages] = useState<MessageLog[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [showFilters, setShowFilters] = useState(false)

  // Filters
  const [phone, setPhone] = useState(searchParams.get("phone") || "")
  const [direction, setDirection] = useState(searchParams.get("direction") || "")
  const [processed, setProcessed] = useState(searchParams.get("processed") || "")

  const loadMessages = async (showToast = false) => {
    try {
      if (showToast) setRefreshing(true)
      const data = await api.getMessages({
        phone: phone || undefined,
        direction: direction || undefined,
        processed: processed === "true" ? true : processed === "false" ? false : undefined
      })
      setMessages(data)
      if (showToast) toast.success("Message logs updated")
    } catch (err: any) {
      toast.error(err.message || "Failed to load message logs")
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    loadMessages()
  }, [searchParams])

  const applyFilters = () => {
    const params = new URLSearchParams()
    if (phone) params.set("phone", phone)
    if (direction) params.set("direction", direction)
    if (processed) params.set("processed", processed)

    router.push(`/messages?${params.toString()}`)
    loadMessages(true)
  }

  const clearFilters = () => {
    setPhone("")
    setDirection("")
    setProcessed("")
    router.push("/messages")
  }

  return (
    <PageTransition>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-black text-zinc-900 uppercase tracking-wider">Message Logs</h1>
          <p className="text-zinc-500 text-xs mt-1.5 font-bold uppercase tracking-wider">Global database of WhatsApp API requests, incoming replies, and outbound templates</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            onClick={() => setShowFilters(!showFilters)}
            variant={showFilters || phone || direction || processed ? "orange" : "outline"}
            className="flex items-center gap-2"
          >
            <Filter size={12} />
            <span>Filters</span>
          </Button>
          <Button
            onClick={() => loadMessages(true)}
            disabled={refreshing}
            variant="outline"
            className="flex items-center gap-2"
          >
            <RefreshCw size={12} className={refreshing ? "animate-spin" : ""} />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* Filter panel */}
      {showFilters && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-6 rounded-lg mb-6 grid grid-cols-1 sm:grid-cols-3 gap-4 bg-white border border-zinc-200 shadow-sm"
        >
          <div className="space-y-1.5">
            <label className="text-[9px] font-black text-zinc-500 uppercase tracking-wider">Phone contact</label>
            <Input
              type="text"
              placeholder="e.g. +91"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>

          <div className="space-y-1.5 flex flex-col justify-end">
            <label className="text-[9px] font-black text-zinc-500 uppercase tracking-wider mb-1">Direction</label>
            <Select
              value={direction}
              onValueChange={setDirection}
            >
              <SelectTrigger>
                <SelectValue placeholder="All Directions" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="incoming">Incoming (From user)</SelectItem>
                <SelectItem value="outgoing">Outgoing (To user)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5 flex flex-col justify-end">
            <label className="text-[9px] font-black text-zinc-500 uppercase tracking-wider mb-1">Processed state</label>
            <Select
              value={processed}
              onValueChange={setProcessed}
            >
              <SelectTrigger>
                <SelectValue placeholder="All States" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="true">Processed Only</SelectItem>
                <SelectItem value="false">Unprocessed / Failed</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="sm:col-span-3 flex justify-end gap-3 pt-2">
            <Button
              onClick={clearFilters}
              variant="outline"
            >
              Clear
            </Button>
            <Button
              onClick={applyFilters}
              variant="orange"
            >
              Apply Filters
            </Button>
          </div>
        </motion.div>
      )}

      {/* Grid List */}
      <div className="rounded-lg overflow-hidden shadow-sm border border-zinc-200 bg-white">
        {loading ? (
          <div className="p-16 flex justify-center"><RefreshCw className="w-8 h-8 text-zinc-400 animate-spin" /></div>
        ) : messages.length === 0 ? (
          <div className="p-16 text-center">
            <AlertCircle className="w-12 h-12 text-zinc-400 mx-auto mb-4" />
            <h3 className="text-lg font-black text-zinc-400 uppercase tracking-wider">No Messages Logged</h3>
            <p className="text-zinc-500 text-xs mt-1 font-semibold">Change parameters or send a test WhatsApp message.</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Direction</TableHead>
                <TableHead>Phone contact</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Content</TableHead>
                <TableHead>Processed</TableHead>
                <TableHead>Inquiry Link</TableHead>
                <TableHead>Timestamp</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {messages.map((m, index) => {
                const isIncoming = m.direction === "incoming"
                return (
                  <motion.tr 
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.01 }}
                    key={m.id}
                    className="hover:bg-zinc-50/50 transition-all text-xs text-zinc-800 border-b border-zinc-200/60"
                  >
                    {/* Direction */}
                    <TableCell>
                      {isIncoming ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-sky-700 bg-sky-50 px-2.5 py-1 rounded-full border border-sky-200">
                          <ArrowDownLeft size={12} />
                          <span>Incoming</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-orange-700 bg-orange-50 px-2.5 py-1 rounded-full border border-orange-200">
                          <ArrowUpRight size={12} />
                          <span>Outgoing</span>
                        </span>
                      )}
                    </TableCell>

                    {/* Phone contact */}
                    <TableCell className="font-mono text-zinc-650 font-medium">
                      {m.phone}
                    </TableCell>

                    {/* Role */}
                    <TableCell>
                      <Badge variant={m.role === "supplier" ? "orange" : "zinc"}>
                        {m.role || "unknown"}
                      </Badge>
                    </TableCell>

                    {/* Content */}
                    <TableCell className="max-w-[350px]">
                      <p className="text-zinc-800 line-clamp-2 leading-relaxed" title={m.text}>
                        {m.text}
                      </p>
                      <span className="text-[9px] text-zinc-400 mt-1 block font-bold">Type: {m.message_type || "text"}</span>
                    </TableCell>

                    {/* Processed */}
                    <TableCell>
                      {m.processed ? (
                        <span className="text-black inline-flex items-center gap-1 text-xs font-extrabold">
                          <CheckCircle2 size={12} className="text-[#ea580c]" />
                          <span>Success</span>
                        </span>
                      ) : (
                        <span className="text-zinc-400 inline-flex items-center gap-1 text-xs font-semibold">
                          <HelpCircle size={12} />
                          <span>Skipped</span>
                        </span>
                      )}
                    </TableCell>

                    {/* Inquiry Link */}
                    <TableCell>
                      {m.inquiry_id ? (
                        <Link 
                          href={`/inquiries/${m.inquiry_id}`}
                          className="text-[#ea580c] hover:underline text-xs font-black inline-flex items-center gap-1"
                        >
                          <span>Inspect</span>
                          <ExternalLink size={10} />
                        </Link>
                      ) : (
                        <span className="text-zinc-400 text-xs">None</span>
                      )}
                    </TableCell>

                    {/* Timestamp */}
                    <TableCell className="text-[10px] text-zinc-500 font-bold whitespace-nowrap">
                      {formatDate(m.created_at)}
                    </TableCell>
                  </motion.tr>
                )
              })}
            </TableBody>
          </Table>
        )}
      </div>
    </PageTransition>
  )
}

export default function MessagesPage() {
  return (
    <Suspense fallback={
      <div className="flex-1 flex items-center justify-center min-h-[60vh]">
        <RefreshCw className="w-8 h-8 text-[#f97316] animate-spin" />
      </div>
    }>
      <MessagesContent />
    </Suspense>
  )
}
