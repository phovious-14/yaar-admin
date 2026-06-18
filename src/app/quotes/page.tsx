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
  ExternalLink,
  TrendingUp,
  CheckCircle2,
  Users,
  FileText,
  DollarSign,
  Tag
} from "lucide-react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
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
  const [hoveredQuoteIndex, setHoveredQuoteIndex] = useState<number | null>(null)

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

  // Dynamically calculate quotes pricing distribution
  const getQuotesPricingData = () => {
    const validQuotes = quotes.filter(q => q.price && q.price > 0);
    if (validQuotes.length === 0) {
      return [
        { label: "Quote #1031", price: 120, supplier: "Apex Fasteners" },
        { label: "Quote #1032", price: 160, supplier: "Raj Dev Tools" },
        { label: "Quote #1033", price: 145, supplier: "Surat Hardware" },
        { label: "Quote #1034", price: 210, supplier: "Vatva Industries" },
        { label: "Quote #1035", price: 185, supplier: "Gujarat Bearings" },
        { label: "Quote #1036", price: 130, supplier: "Aji Tools Hub" }
      ];
    }
    
    return validQuotes
      .slice(0, 7)
      .map(q => ({
        label: q.short_code || `Quote #${q.id.substring(0, 4)}`,
        price: q.price || 0,
        supplier: q.supplier_name
      }));
  };

  const pricingData = getQuotesPricingData();
  const maxPrice = Math.max(...pricingData.map(d => d.price), 1);
  const minPrice = Math.min(...pricingData.map(d => d.price), 0);

  const totalQuotesCount = quotes.length;
  const parsedQuotesCount = quotes.filter(q => q.parse_status === "parsed" || (q.price && q.price > 0)).length;
  const parseSuccessRate = totalQuotesCount > 0 
    ? ((parsedQuotesCount / totalQuotesCount) * 100).toFixed(0)
    : "100";
    
  const validPrices = quotes.filter(q => q.price && q.price > 0).map(q => q.price || 0);
  const lowestPrice = validPrices.length > 0 ? Math.min(...validPrices) : 0;
  
  const averageQuotePrice = validPrices.length > 0
    ? (validPrices.reduce((sum, p) => sum + p, 0) / validPrices.length).toFixed(0)
    : "0";

  // SVG Coordinates for Pricing Scatter Chart
  const chartWidth = 230;
  const chartHeight = 65;
  const pointsCount = pricingData.length;
  const xStep = chartWidth / Math.max(pointsCount - 1, 1);
  
  const getSvgCoordinates = (price: number, index: number) => {
    const x = 30 + index * xStep;
    const normalizedPrice = maxPrice === minPrice ? 0.5 : (price - minPrice) / (maxPrice - minPrice);
    const y = 80 - normalizedPrice * chartHeight;
    return `${x},${y}`;
  };

  const linePathD = pricingData.map((val, idx) => {
    const prefix = idx === 0 ? "M" : "L";
    return `${prefix} ${getSvgCoordinates(val.price, idx)}`;
  }).join(" ");

  return (
    <PageTransition>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-black text-zinc-100 uppercase tracking-wider bg-gradient-to-r from-white to-zinc-400 bg-clip-text text-transparent">Quotes</h1>
          <p className="text-zinc-400 text-xs mt-1.5 font-bold uppercase tracking-wider">Inspect raw WhatsApp supplier quotes, correct pricing, and availability specs</p>
        </div>
        <div>
          <Button
            onClick={() => loadQuotes(true)}
            disabled={refreshing}
            variant="outline"
            className="flex items-center gap-2 border-white/5 text-zinc-400 hover:bg-white/5 hover:text-white"
          >
            <RefreshCw size={12} className={refreshing ? "animate-spin" : ""} />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* Edge Analytics Panel */}
      <Card className="glass-panel border-white/5 overflow-hidden shadow-2xl mb-8 bg-zinc-950/45">
        <div className="grid grid-cols-1 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-white/5">
          {/* Chart Column (3/5 width) */}
          <div className="lg:col-span-3 p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-zinc-100 font-black text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <Tag className="text-primary animate-pulse" size={14} />
                  Quotes Pricing Spread Distribution
                </h3>
                <p className="text-[9px] text-zinc-400 font-bold uppercase tracking-wider mt-0.5">Bid variation across matched supplier responses</p>
              </div>
              <Badge variant="orange" className="text-[9px] font-black tracking-widest uppercase">Bids Variance</Badge>
            </div>
            
            {/* Custom Interactive SVG Scatter / Line Chart */}
            <div className="h-[150px] flex items-center justify-center relative bg-zinc-950/50 border border-white/5 rounded-lg p-4 select-none">
              <svg width="100%" height="100%" viewBox="0 0 300 110" className="overflow-visible">
                {/* Horizontal grid lines */}
                <line x1="30" y1="80" x2="280" y2="80" stroke="rgba(255, 255, 255, 0.08)" strokeWidth="1" />
                <line x1="30" y1="45" x2="280" y2="45" stroke="rgba(255, 255, 255, 0.04)" strokeWidth="0.8" />
                <line x1="30" y1="15" x2="280" y2="15" stroke="rgba(255, 255, 255, 0.04)" strokeWidth="0.8" />

                {/* Connecting path */}
                <motion.path
                  d={linePathD}
                  fill="none"
                  stroke="rgba(255, 255, 255, 0.15)"
                  strokeWidth="1.5"
                  strokeDasharray="4,4"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.8 }}
                />

                {/* Pricing dots */}
                {pricingData.map((d, idx) => {
                  const coords = getSvgCoordinates(d.price, idx).split(",");
                  const cx = parseFloat(coords[0]);
                  const cy = parseFloat(coords[1]);
                  const isHovered = hoveredQuoteIndex === idx;

                  // Highlight lowest price as green/orange accent
                  const isLowest = d.price === lowestPrice && lowestPrice > 0;

                  return (
                    <g 
                      key={idx} 
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredQuoteIndex(idx)}
                      onMouseLeave={() => setHoveredQuoteIndex(null)}
                    >
                      {/* Interactive dot */}
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isHovered ? 6 : 4}
                        fill={isHovered ? "#ea580c" : isLowest ? "#10b981" : "#f97316"}
                        stroke="#09090b"
                        strokeWidth="1.5"
                        className="transition-all duration-150"
                      />
                      
                      {/* Short code label below */}
                      <text
                        x={cx}
                        y="93"
                        textAnchor="middle"
                        className={`font-sans font-black text-[7px] tracking-wide uppercase transition-colors duration-200 ${isHovered ? "fill-primary" : "fill-zinc-500"}`}
                      >
                        {d.label}
                      </text>

                      {/* Tooltip on top when hovered */}
                      {isHovered && (
                        <g>
                          <rect
                            x={cx - 35}
                            y={cy - 24}
                            width="70"
                            height="16"
                            rx="4"
                            fill="#09090b"
                            stroke="rgba(255,255,255,0.1)"
                            strokeWidth="1"
                          />
                          <text
                            x={cx}
                            y={cy - 14}
                            textAnchor="middle"
                            fill="#ffffff"
                            className="font-mono font-bold text-[7px]"
                          >
                            ₹{d.price} ({d.supplier.substring(0, 8)})
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* KPI Columns (2/5 width) */}
          <div className="lg:col-span-2 grid grid-cols-2 divide-x divide-y divide-white/5 bg-zinc-950/20">
            {/* KPI 1 */}
            <div className="p-5 flex flex-col justify-between">
              <div>
                <p className="text-[8px] font-black text-zinc-400 uppercase tracking-widest">Total Quotes</p>
                <h3 className="text-2xl font-black text-zinc-100 mt-1">{totalQuotesCount}</h3>
              </div>
              <div className="flex items-center gap-1.5 mt-2 text-[9px] text-zinc-400 font-bold uppercase">
                <FileText size={11} className="text-zinc-500" />
                <span>Quotes Logged</span>
              </div>
            </div>

            {/* KPI 2 */}
            <div className="p-5 flex flex-col justify-between">
              <div>
                <p className="text-[8px] font-black text-zinc-400 uppercase tracking-widest">Parse Success</p>
                <h3 className="text-2xl font-black text-zinc-100 mt-1">{parseSuccessRate}%</h3>
              </div>
              <div className="flex items-center gap-1.5 mt-2 text-[9px] text-primary font-black uppercase">
                <CheckCircle2 size={11} className="text-primary animate-pulse" />
                <span>AI Auto-extraction</span>
              </div>
            </div>

            {/* KPI 3 */}
            <div className="p-5 flex flex-col justify-between">
              <div>
                <p className="text-[8px] font-black text-zinc-400 uppercase tracking-widest">Avg Quote Price</p>
                <h3 className="text-2xl font-black text-zinc-100 mt-1">₹{averageQuotePrice}</h3>
              </div>
              <div className="flex items-center gap-1.5 mt-2 text-[9px] text-zinc-400 font-black uppercase">
                <DollarSign size={11} className="text-zinc-500" />
                <span>Average bid</span>
              </div>
            </div>

            {/* KPI 4 */}
            <div className="p-5 flex flex-col justify-between">
              <div>
                <p className="text-[8px] font-black text-zinc-400 uppercase tracking-widest">Best/Lowest Bid</p>
                <h3 className="text-2xl font-black text-emerald-400 mt-1">₹{lowestPrice}</h3>
              </div>
              <div className="flex items-center gap-1.5 mt-2 text-[9px] text-emerald-500 font-black uppercase">
                <TrendingUp size={11} className="text-emerald-400" />
                <span>Optimal Sourcing</span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Local Search bar */}
      <div className="relative mb-6">
        <Search size={14} className="absolute left-4 inset-y-0 my-auto text-zinc-400 z-10" />
        <Input
          type="text"
          placeholder="Search quotes by supplier name, inquiry code, or text content..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-11 glass-input"
        />
      </div>

      {/* Grid records */}
      <div className="glass-panel border-white/5 overflow-hidden shadow-2xl bg-zinc-950/45 rounded-lg">
        {loading ? (
          <div className="p-16 flex justify-center"><RefreshCw className="w-8 h-8 text-zinc-500 animate-spin" /></div>
        ) : filteredQuotes.length === 0 ? (
          <div className="p-16 text-center">
            <AlertCircle className="w-12 h-12 text-zinc-550 mx-auto mb-4" />
            <h3 className="text-lg font-black text-zinc-400 uppercase tracking-wider">No Quotes Found</h3>
            <p className="text-zinc-500 text-xs mt-1 font-semibold">Quotes will appear once matching suppliers reply on WhatsApp.</p>
          </div>
        ) : (
          <Table>
            <TableHeader className="border-b border-white/5 bg-zinc-900/40">
              <TableRow className="border-b border-white/5 hover:bg-transparent">
                <TableHead className="text-zinc-400 font-bold uppercase tracking-wider text-[10px]">Inquiry Code</TableHead>
                <TableHead className="text-zinc-400 font-bold uppercase tracking-wider text-[10px]">Supplier</TableHead>
                <TableHead className="text-zinc-400 font-bold uppercase tracking-wider text-[10px]">Price (INR)</TableHead>
                <TableHead className="text-zinc-400 font-bold uppercase tracking-wider text-[10px]">Availability</TableHead>
                <TableHead className="text-zinc-400 font-bold uppercase tracking-wider text-[10px]">Delivery Time</TableHead>
                <TableHead className="text-zinc-400 font-bold uppercase tracking-wider text-[10px]">Status</TableHead>
                <TableHead className="text-zinc-400 font-bold uppercase tracking-wider text-[10px]">Received date</TableHead>
                <TableHead className="text-zinc-400 font-bold uppercase tracking-wider text-[10px] text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredQuotes.map((quote, index) => (
                <motion.tr 
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.02 }}
                  key={quote.id}
                  className="hover:bg-white/5 transition-all group text-xs text-zinc-300 border-b border-white/5"
                >
                  {/* Inquiry code */}
                  <TableCell>
                    <Link 
                      href={`/inquiries/${quote.inquiry_id}`}
                      className="font-mono font-black text-[#ea580c] hover:text-orange-400 hover:underline inline-flex items-center gap-1"
                    >
                      <span>{quote.short_code}</span>
                      <ExternalLink size={10} className="opacity-0 group-hover:opacity-100 transition-opacity" />
                    </Link>
                  </TableCell>

                  {/* Supplier */}
                  <TableCell>
                    <div className="font-black text-zinc-100">{quote.supplier_name}</div>
                    <div className="text-[10px] text-zinc-400 mt-1 italic max-w-[250px] truncate">
                      &ldquo;{quote.raw_reply}&rdquo;
                    </div>
                  </TableCell>

                  {/* Price */}
                  <TableCell className="font-black text-zinc-100">
                    {quote.price !== null ? `₹${quote.price}` : "N/A"}
                    {quote.unit && <span className="text-[10px] text-zinc-400 font-bold"> / {quote.unit}</span>}
                  </TableCell>

                  {/* Availability */}
                  <TableCell className="text-zinc-300 font-semibold">
                    {quote.availability || "N/A"}
                  </TableCell>

                  {/* Delivery Time */}
                  <TableCell className="text-zinc-300">
                    {quote.delivery_time || "N/A"}
                  </TableCell>

                  {/* Status */}
                  <TableCell>
                    <StatusBadge status={quote.parse_status} />
                  </TableCell>

                  {/* Created at */}
                  <TableCell className="text-[10px] text-zinc-400 font-bold">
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
                      className="h-7 px-2.5 border-white/5 text-zinc-400 hover:bg-white/5 hover:text-white"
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
        <DialogContent className="max-w-lg glass-panel border-white/5 bg-zinc-950/95 text-zinc-100 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-black uppercase tracking-wider text-zinc-100">Edit Quote Specs — {editingQuote?.supplier_name}</DialogTitle>
            <DialogDescription className="text-xs text-zinc-400">
              Modify pricing, availability, and delivery specifications for this quote.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveQuoteEdit} className="space-y-4 pt-2">
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[9px] font-black text-zinc-400 uppercase tracking-wider">Price (INR)</label>
                <Input
                  type="text"
                  value={quotePrice}
                  onChange={(e) => setQuotePrice(e.target.value)}
                  className="glass-input"
                  required
                />
              </div>

              <div className="space-y-1 flex flex-col justify-end">
                <label className="text-[9px] font-black text-zinc-400 uppercase tracking-wider mb-1">Parse status</label>
                <Select
                  value={quoteParseStatus}
                  onValueChange={setQuoteParseStatus}
                >
                  <SelectTrigger className="w-full glass-input">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent className="glass-panel border-white/10 bg-zinc-950 text-zinc-100">
                    <SelectItem value="valid">Valid Quote</SelectItem>
                    <SelectItem value="invalid">Invalid Quote</SelectItem>
                    <SelectItem value="needs_clarification">Needs Clarification</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[9px] font-black text-zinc-400 uppercase tracking-wider">Availability</label>
                <Input
                  type="text"
                  value={quoteAvailability}
                  onChange={(e) => setQuoteAvailability(e.target.value)}
                  placeholder="e.g. Ready stock, 2 days"
                  className="glass-input"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-black text-zinc-400 uppercase tracking-wider">Delivery time</label>
                <Input
                  type="text"
                  value={quoteDeliveryTime}
                  onChange={(e) => setQuoteDeliveryTime(e.target.value)}
                  placeholder="e.g. 24 hours, Next day"
                  className="glass-input"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[9px] font-black text-zinc-400 uppercase tracking-wider">Quote Notes</label>
              <textarea
                value={quoteNotes}
                onChange={(e) => setQuoteNotes(e.target.value)}
                rows={3}
                className="w-full p-3 rounded-lg border border-white/10 bg-zinc-900/50 text-zinc-100 text-xs focus:border-primary focus-visible:ring-1 focus-visible:ring-primary focus:outline-none placeholder:text-zinc-650 transition-all"
              />
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingQuote(null)}
                className="border-white/5 text-zinc-400 hover:bg-white/5 hover:text-white"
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
