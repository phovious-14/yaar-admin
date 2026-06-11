"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { 
  Search, 
  AlertCircle, 
  RefreshCw, 
  Edit, 
  ExternalLink
} from "lucide-react"
import { toast } from "sonner"
import { api, Quote } from "@/lib/api"
import StatusBadge from "@/components/status-badge"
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select"

export default function QuotesPage() {
  const router = useRouter()
  
  const [quotes, setQuotes] = useState<Quote[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")

  // Edit Quote modal states
  const [editingQuote, setEditingQuote] = useState<Quote | null>(null)
  const [quotePrice, setQuotePrice] = useState("")
  const [quoteAvailability, setQuoteAvailability] = useState("")
  const [quoteDeliveryTime, setQuoteDeliveryTime] = useState("")
  const [quoteNotes, setQuoteNotes] = useState("")
  const [quoteParseStatus, setQuoteParseStatus] = useState("")

  const loadQuotes = async (showToast = false) => {
    try {
      if (showToast) setRefreshing(true)
      const data = await api.getQuotes()
      setQuotes(data)
      if (showToast) toast.success("Quotes records updated")
    } catch (err: any) {
      toast.error(err.message || "Failed to load quotes")
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    loadQuotes()
  }, [])

  const handleSaveQuoteEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingQuote) return
    try {
      const priceNum = parseFloat(quotePrice)
      if (isNaN(priceNum)) {
        toast.error("Please enter a valid numeric price")
        return
      }

      await api.updateQuote(editingQuote.id, {
        price: priceNum,
        availability: quoteAvailability,
        delivery_time: quoteDeliveryTime,
        notes: quoteNotes || null,
        parse_status: quoteParseStatus
      })

      toast.success("Quote specifications updated successfully")
      setEditingQuote(null)
      loadQuotes()
    } catch (err: any) {
      toast.error(err.message || "Failed to save quote updates")
    }
  }

  // Client-side filtering
  const filteredQuotes = quotes.filter(q => {
    return q.supplier_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
           q.short_code.toLowerCase().includes(searchQuery.toLowerCase()) ||
           (q.raw_reply && q.raw_reply.toLowerCase().includes(searchQuery.toLowerCase()))
  })

  return (
    <PageTransition>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-black text-zinc-900 uppercase tracking-wider">Quotes</h1>
          <p className="text-zinc-500 text-xs mt-1.5 font-bold uppercase tracking-wider">Inspect raw WhatsApp supplier quotes, correct pricing, and availability specs</p>
        </div>
        <div>
          <Button
            onClick={() => loadQuotes(true)}
            disabled={refreshing}
            variant="outline"
            className="flex items-center gap-2"
          >
            <RefreshCw size={12} className={refreshing ? "animate-spin" : ""} />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* Local Search bar */}
      <div className="relative mb-6">
        <Search size={14} className="absolute left-4 inset-y-0 my-auto text-zinc-500 z-10" />
        <Input
          type="text"
          placeholder="Search quotes by supplier name, inquiry code, or text content..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-11"
        />
      </div>

      {/* Grid records */}
      <div className="rounded-lg overflow-hidden shadow-sm border border-zinc-200 bg-white">
        {loading ? (
          <div className="p-16 flex justify-center"><RefreshCw className="w-8 h-8 text-zinc-400 animate-spin" /></div>
        ) : filteredQuotes.length === 0 ? (
          <div className="p-16 text-center">
            <AlertCircle className="w-12 h-12 text-zinc-400 mx-auto mb-4" />
            <h3 className="text-lg font-black text-zinc-400 uppercase tracking-wider">No Quotes Found</h3>
            <p className="text-zinc-500 text-xs mt-1 font-semibold">Quotes will appear once matching suppliers reply on WhatsApp.</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Inquiry Code</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead>Price (INR)</TableHead>
                <TableHead>Availability</TableHead>
                <TableHead>Delivery Time</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Received date</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredQuotes.map((quote, index) => (
                <motion.tr 
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.02 }}
                  key={quote.id}
                  className="hover:bg-zinc-50/50 transition-all group text-xs text-zinc-800 border-b border-zinc-200/60"
                >
                  {/* Inquiry code */}
                  <TableCell>
                    <Link 
                      href={`/inquiries/${quote.inquiry_id}`}
                      className="font-mono font-black text-[#ea580c] hover:underline inline-flex items-center gap-1"
                    >
                      <span>{quote.short_code}</span>
                      <ExternalLink size={10} className="opacity-0 group-hover:opacity-100 transition-opacity" />
                    </Link>
                  </TableCell>

                  {/* Supplier */}
                  <TableCell>
                    <div className="font-black text-zinc-900">{quote.supplier_name}</div>
                    <div className="text-[10px] text-zinc-500 mt-1 italic max-w-[250px] truncate">
                      &ldquo;{quote.raw_reply}&rdquo;
                    </div>
                  </TableCell>

                  {/* Price */}
                  <TableCell className="font-black text-zinc-900">
                    {quote.price !== null ? `₹${quote.price}` : "N/A"}
                    {quote.unit && <span className="text-[10px] text-zinc-500 font-bold"> / {quote.unit}</span>}
                  </TableCell>

                  {/* Availability */}
                  <TableCell className="text-zinc-700 font-semibold">
                    {quote.availability || "N/A"}
                  </TableCell>

                  {/* Delivery Time */}
                  <TableCell className="text-zinc-700">
                    {quote.delivery_time || "N/A"}
                  </TableCell>

                  {/* Status */}
                  <TableCell>
                    <StatusBadge status={quote.parse_status} />
                  </TableCell>

                  {/* Created at */}
                  <TableCell className="text-[10px] text-zinc-500 font-bold">
                    {formatDate(quote.created_at)}
                  </TableCell>

                  {/* Actions */}
                  <TableCell className="text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditingQuote(quote)
                        setQuotePrice(String(quote.price || ""))
                        setQuoteAvailability(quote.availability || "")
                        setQuoteDeliveryTime(quote.delivery_time || "")
                        setQuoteNotes("")
                        setQuoteParseStatus(quote.parse_status)
                      }}
                      className="h-7 px-2.5"
                    >
                      <Edit size={11} />
                      <span>Edit</span>
                    </Button>
                  </TableCell>
                </motion.tr>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {/* Quote Edit specs Dialog */}
      <Dialog open={!!editingQuote} onOpenChange={(open) => { if (!open) setEditingQuote(null) }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Quote Specs — {editingQuote?.supplier_name}</DialogTitle>
            <DialogDescription>
              Modify pricing, availability, and delivery specifications for this quote.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveQuoteEdit} className="space-y-4 pt-2">
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[9px] font-black text-zinc-500 uppercase tracking-wider">Price (INR)</label>
                <Input
                  type="text"
                  value={quotePrice}
                  onChange={(e) => setQuotePrice(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1 flex flex-col justify-end">
                <label className="text-[9px] font-black text-zinc-500 uppercase tracking-wider mb-1">Parse status</label>
                <Select
                  value={quoteParseStatus}
                  onValueChange={setQuoteParseStatus}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="valid">Valid Quote</SelectItem>
                    <SelectItem value="invalid">Invalid Quote</SelectItem>
                    <SelectItem value="needs_clarification">Needs Clarification</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[9px] font-black text-zinc-500 uppercase tracking-wider">Availability</label>
                <Input
                  type="text"
                  value={quoteAvailability}
                  onChange={(e) => setQuoteAvailability(e.target.value)}
                  placeholder="e.g. Ready stock, 2 days"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-black text-zinc-500 uppercase tracking-wider">Delivery time</label>
                <Input
                  type="text"
                  value={quoteDeliveryTime}
                  onChange={(e) => setQuoteDeliveryTime(e.target.value)}
                  placeholder="e.g. 24 hours, Next day"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[9px] font-black text-zinc-500 uppercase tracking-wider">Quote Notes</label>
              <textarea
                value={quoteNotes}
                onChange={(e) => setQuoteNotes(e.target.value)}
                rows={3}
                className="w-full p-3 rounded-lg border border-zinc-200 bg-white text-zinc-900 text-xs focus:border-[#f97316] focus-visible:ring-1 focus-visible:ring-[#f97316] focus:outline-none"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingQuote(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="orange"
              >
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </PageTransition>
  )
}
