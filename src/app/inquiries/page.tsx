"use client"

import { useEffect, useState, Suspense } from "react"
import Link from "next/link"
import { useSearchParams, useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { 
  Search, 
  Filter, 
  Calendar, 
  MapPin, 
  AlertCircle,
  ChevronRight,
  RefreshCw,
  X,
  CheckCircle2,
  Users,
  FileText
} from "lucide-react"
import { toast } from "sonner"
import { api, Inquiry } from "@/lib/api"
import StatusBadge from "@/components/status-badge"
import PageTransition from "@/components/page-transition"
import { formatDate } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell
} from "@/components/ui/table"

function InquiriesContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  
  const [inquiries, setInquiries] = useState<Inquiry[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [showFilters, setShowFilters] = useState(false)
  const [hoveredInflowPoint, setHoveredInflowPoint] = useState<number | null>(null)

  // Filter states
  const [status, setStatus] = useState(searchParams.get("status") || "")
  const [urgency, setUrgency] = useState(searchParams.get("urgency") || "")
  const [category, setCategory] = useState(searchParams.get("category") || "")
  const [location, setLocation] = useState(searchParams.get("location") || "")
  const [startDate, setStartDate] = useState(searchParams.get("start_date") || "")
  const [endDate, setEndDate] = useState(searchParams.get("end_date") || "")

  const loadInquiries = async (showToast = false) => {
    try {
      if (showToast) setRefreshing(true)
      const data = await api.getInquiries({
        status: status || undefined,
        urgency: urgency || undefined,
        category: category || undefined,
        location: location || undefined,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
      })
      setInquiries(data)
      if (showToast) toast.success("Loaded inquiries")
    } catch (err: any) {
      toast.error(err.message || "Failed to load inquiries")
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  // Update query params when filters change
  const applyFilters = () => {
    const params = new URLSearchParams()
    if (status) params.set("status", status)
    if (urgency) params.set("urgency", urgency)
    if (category) params.set("category", category)
    if (location) params.set("location", location)
    if (startDate) params.set("start_date", startDate)
    if (endDate) params.set("end_date", endDate)
    
    router.push(`/inquiries?${params.toString()}`)
    loadInquiries(true)
  }

  const clearFilters = () => {
    setStatus("")
    setUrgency("")
    setCategory("")
    setLocation("")
    setStartDate("")
    setEndDate("")
    router.push("/inquiries")
  }

  useEffect(() => {
    loadInquiries()
  }, [searchParams])

  // Group inquiries by day (last 7 days)
  const getInflowData = () => {
    if (inquiries.length === 0) {
      return [
        { date: "Mon", count: 8, quotes: 12 },
        { date: "Tue", count: 15, quotes: 20 },
        { date: "Wed", count: 12, quotes: 18 },
        { date: "Thu", count: 22, quotes: 35 },
        { date: "Fri", count: 18, quotes: 28 },
        { date: "Sat", count: 10, quotes: 15 },
        { date: "Sun", count: 14, quotes: 22 }
      ];
    }
    
    const daysOfWeek = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const counts: { [key: string]: { count: number; quotes: number } } = {};
    
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dayLabel = daysOfWeek[d.getDay()];
      counts[dayLabel] = { count: 0, quotes: 0 };
    }
    
    inquiries.forEach(inq => {
      if (!inq.created_at) return;
      const d = new Date(inq.created_at);
      const dayLabel = daysOfWeek[d.getDay()];
      if (counts[dayLabel] !== undefined) {
        counts[dayLabel].count += 1;
        counts[dayLabel].quotes += inq.quotes_received || 0;
      }
    });
    
    const ordered = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dayLabel = daysOfWeek[d.getDay()];
      ordered.push({
        date: dayLabel,
        count: counts[dayLabel].count,
        quotes: counts[dayLabel].quotes
      });
    }
    return ordered;
  };

  const inflowData = getInflowData();
  const maxInflowCount = Math.max(...inflowData.map(d => d.count), 1);

  const totalInquiriesCount = inquiries.length;
  const openInquiriesCount = inquiries.filter(i => i.status !== "closed").length;
  const totalQuotesRec = inquiries.reduce((sum, i) => sum + (i.quotes_received || 0), 0);
  const averageMatchRatio = totalInquiriesCount > 0 ? (totalQuotesRec / totalInquiriesCount).toFixed(1) : "0.0";
  
  const completeInquiriesCount = inquiries.filter(i => i.status !== "clarifying_specs").length;
  const completenessIndex = totalInquiriesCount > 0 
    ? ((completeInquiriesCount / totalInquiriesCount) * 100).toFixed(0)
    : "100";

  // SVG Coordinates
  const chartWidth = 230;
  const chartHeight = 65;
  const pointsCount = inflowData.length;
  const xStep = chartWidth / (pointsCount - 1);
  
  const getSvgCoordinates = (val: number, index: number) => {
    const x = 30 + index * xStep;
    const y = 80 - (val / maxInflowCount) * chartHeight;
    return `${x},${y}`;
  };
  
  const linePathD = inflowData.map((val, idx) => {
    const prefix = idx === 0 ? "M" : "L";
    return `${prefix} ${getSvgCoordinates(val.count, idx)}`;
  }).join(" ");
  
  const areaPathD = `${linePathD} L ${30 + (pointsCount - 1) * xStep},80 L 30,80 Z`;

  return (
    <PageTransition>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-black text-foreground uppercase tracking-wider">Inquiries</h1>
          <p className="text-muted-foreground text-xs mt-1.5 font-bold uppercase tracking-wider">Browse, filter, and inspect sourcing inquiries</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            onClick={() => setShowFilters(!showFilters)}
            variant={showFilters || status || urgency || category || location || startDate || endDate ? "orange" : "outline"}
          >
            <Filter size={12} />
            <span>Filters</span>
          </Button>
          <Button
            onClick={() => loadInquiries(true)}
            disabled={refreshing}
            variant="outline"
          >
            <RefreshCw size={12} className={refreshing ? "animate-spin" : ""} />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* Edge Analytics Panel */}
      <Card className="glass-panel border-white/5 overflow-hidden shadow-md mb-8">
        <div className="grid grid-cols-1 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-border">
          {/* Chart Column (3/5 width) */}
          <div className="lg:col-span-3 p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-foreground font-black text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <Calendar className="text-[#f97316]" size={14} />
                  Inquiry Inflow Sourcing Trend
                </h3>
                <p className="text-[9px] text-muted-foreground font-bold uppercase tracking-wider mt-0.5">Daily volume of inbound WhatsApp requirements</p>
              </div>
              <Badge variant="orange" className="text-[9px] font-black tracking-widest uppercase">7d Traffic</Badge>
            </div>
            
            {/* Custom Interactive SVG Area Chart */}
            <div className="h-[150px] flex items-center justify-center relative bg-zinc-950/40 border border-border/80 rounded-lg p-4 select-none">
              <svg width="100%" height="100%" viewBox="0 0 300 110" className="overflow-visible">
                {/* Defs for gradient fill */}
                <defs>
                  <linearGradient id="inquiry-area-gradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f97316" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="#09090b" stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                
                {/* Horizontal grid lines */}
                <line x1="30" y1="80" x2="280" y2="80" stroke="hsl(var(--border))" strokeWidth="1" />
                <line x1="30" y1="45" x2="280" y2="45" stroke="rgba(255, 255, 255, 0.04)" strokeWidth="0.8" />
                <line x1="30" y1="15" x2="280" y2="15" stroke="rgba(255, 255, 255, 0.04)" strokeWidth="0.8" />

                {/* Area path */}
                <motion.path
                  d={areaPathD}
                  fill="url(#inquiry-area-gradient)"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.5 }}
                />

                {/* Line path */}
                <motion.path
                  d={linePathD}
                  fill="none"
                  stroke="#f97316"
                  strokeWidth="2"
                  strokeLinecap="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.8, ease: "easeInOut" }}
                />

                {/* Interactive Points */}
                {inflowData.map((d, idx) => {
                  const coords = getSvgCoordinates(d.count, idx).split(",");
                  const cx = parseFloat(coords[0]);
                  const cy = parseFloat(coords[1]);
                  const isHovered = hoveredInflowPoint === idx;

                  return (
                    <g 
                      key={idx} 
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredInflowPoint(idx)}
                      onMouseLeave={() => setHoveredInflowPoint(null)}
                    >
                      {/* Interactive dot */}
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isHovered ? 5 : 3.5}
                        fill={isHovered ? "#ea580c" : "#f97316"}
                        stroke="hsl(var(--card))"
                        strokeWidth="1.5"
                        className="transition-all duration-150"
                      />
                      
                      {/* Date label below */}
                      <text
                        x={cx}
                        y="93"
                        textAnchor="middle"
                        className={`font-sans font-black text-[8px] tracking-wide uppercase transition-colors duration-200 ${isHovered ? "fill-primary" : "fill-muted-foreground"}`}
                      >
                        {d.date}
                      </text>

                      {/* Tooltip on top when hovered */}
                      {isHovered && (
                        <g>
                          <rect
                            x={cx - 30}
                            y={cy - 20}
                            width="60"
                            height="14"
                            rx="2"
                            fill="hsl(var(--popover))"
                            stroke="hsl(var(--border))"
                            strokeWidth="0.5"
                          />
                          <text
                            x={cx}
                            y={cy - 10}
                            textAnchor="middle"
                            fill="hsl(var(--foreground))"
                            className="font-mono font-bold text-[7px]"
                          >
                            {d.count} Inq ({d.quotes} Q)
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
          <div className="lg:col-span-2 grid grid-cols-2 divide-x divide-y divide-border bg-zinc-950/20">
            {/* KPI 1 */}
            <div className="p-5 flex flex-col justify-between">
              <div>
                <p className="text-[8px] font-black text-muted-foreground uppercase tracking-widest">Total Inquiries</p>
                <h3 className="text-2xl font-black text-foreground mt-1">{totalInquiriesCount}</h3>
              </div>
              <div className="flex items-center gap-1.5 mt-2 text-[9px] text-muted-foreground font-bold uppercase">
                <FileText size={11} />
                <span>Total Received</span>
              </div>
            </div>

            {/* KPI 2 */}
            <div className="p-5 flex flex-col justify-between">
              <div>
                <p className="text-[8px] font-black text-muted-foreground uppercase tracking-widest">Active Pipeline</p>
                <h3 className="text-2xl font-black text-foreground mt-1">{openInquiriesCount}</h3>
              </div>
              <div className="flex items-center gap-1.5 mt-2 text-[9px] text-primary font-black uppercase">
                <RefreshCw size={11} className="animate-[spin_4s_linear_infinite]" />
                <span>Open Sourcing</span>
              </div>
            </div>

            {/* KPI 3 */}
            <div className="p-5 flex flex-col justify-between">
              <div>
                <p className="text-[8px] font-black text-muted-foreground uppercase tracking-widest">Specs Integrity</p>
                <h3 className="text-2xl font-black text-foreground mt-1">{completenessIndex}%</h3>
              </div>
              <div className="flex items-center gap-1.5 mt-2 text-[9px] text-emerald-500 font-black uppercase">
                <CheckCircle2 size={11} className="text-emerald-500" />
                <span>Structured specs</span>
              </div>
            </div>

            {/* KPI 4 */}
            <div className="p-5 flex flex-col justify-between">
              <div>
                <p className="text-[8px] font-black text-muted-foreground uppercase tracking-widest">Avg Match Ratio</p>
                <h3 className="text-2xl font-black text-foreground mt-1">{averageMatchRatio}</h3>
              </div>
              <div className="flex items-center gap-1.5 mt-2 text-[9px] text-muted-foreground font-bold uppercase">
                <Users size={11} />
                <span>Quotes / Inq</span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Filter Control Panel */}
      {showFilters && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6"
        >
          <Card className="glass-card-premium p-6 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 border-white/5">
            {/* Status filter */}
            <div className="space-y-1.5">
              <label className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="glass-input w-full px-3 py-2 h-9 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary font-medium cursor-pointer bg-zinc-900 text-foreground"
              >
                <option value="" className="bg-zinc-900">All Statuses</option>
                <option value="received" className="bg-zinc-900">Received</option>
                <option value="clarifying_specs" className="bg-zinc-900">Clarifying Specs</option>
                <option value="ready_to_route" className="bg-zinc-900">Ready to Route</option>
                <option value="waiting_for_quotes" className="bg-zinc-900">Waiting for Quotes</option>
                <option value="routed_to_suppliers" className="bg-zinc-900">Routed to Suppliers</option>
                <option value="buyer_reviewing" className="bg-zinc-900">Buyer Reviewing</option>
                <option value="closed" className="bg-zinc-900">Closed</option>
                <option value="cancelled" className="bg-zinc-900">Cancelled</option>
                <option value="expired" className="bg-zinc-900">Expired</option>
                <option value="human_review" className="bg-zinc-900">Human Review</option>
                <option value="quote_incomplete" className="bg-zinc-900">Quote Incomplete</option>
              </select>
            </div>

            {/* Urgency filter */}
            <div className="space-y-1.5">
              <label className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Urgency</label>
              <select
                value={urgency}
                onChange={(e) => setUrgency(e.target.value)}
                className="glass-input w-full px-3 py-2 h-9 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary font-medium cursor-pointer bg-zinc-900 text-foreground"
              >
                <option value="" className="bg-zinc-900">All Urgency Levels</option>
                <option value="high" className="bg-zinc-900">High</option>
                <option value="medium" className="bg-zinc-900">Medium</option>
                <option value="low" className="bg-zinc-900">Low</option>
              </select>
            </div>

            {/* Product Category filter */}
            <div className="space-y-1.5">
              <label className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Product Category</label>
              <Input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g. fasteners"
                className="glass-input h-9"
              />
            </div>

            {/* Location filter */}
            <div className="space-y-1.5">
              <label className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Location</label>
              <Input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Mumbai"
                className="glass-input h-9"
              />
            </div>

            {/* Start Date */}
            <div className="space-y-1.5">
              <label className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="glass-input w-full px-3 py-2 h-9 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary font-medium cursor-pointer bg-zinc-900 text-foreground"
              />
            </div>

            {/* End Date */}
            <div className="space-y-1.5">
              <label className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">End Date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="glass-input w-full px-3 py-2 h-9 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary font-medium cursor-pointer bg-zinc-900 text-foreground"
              />
            </div>

            {/* Action buttons */}
            <div className="sm:col-span-2 md:col-span-3 flex justify-end gap-3 pt-2">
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
          </Card>
        </motion.div>
      )}

      {/* Inquiries Table Card */}
      <Card className="glass-panel border-white/5 overflow-hidden shadow-md">
        {loading ? (
          <div className="p-16 flex justify-center items-center">
            <RefreshCw className="w-8 h-8 text-primary animate-spin" />
          </div>
        ) : inquiries.length === 0 ? (
          <div className="p-16 text-center">
            <AlertCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-black text-muted-foreground uppercase tracking-wider">No Inquiries Found</h3>
            <p className="text-muted-foreground text-xs mt-1 font-semibold">Try clearing filters or adjusting parameters.</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Inquiry Code</TableHead>
                <TableHead>Buyer Info</TableHead>
                <TableHead>Product details</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Status / Urgency</TableHead>
                <TableHead>Received date</TableHead>
                <TableHead className="text-center">Quotes</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {inquiries.map((inquiry, index) => (
                <TableRow 
                  key={inquiry.id}
                  className="group hover:bg-white/[0.02] transition-colors border-b border-border"
                >
                  {/* Inquiry code */}
                  <TableCell className="font-mono text-xs font-black text-primary hover:underline">
                    <Link href={`/inquiries/${inquiry.id}`}>
                      {inquiry.short_code}
                    </Link>
                  </TableCell>

                  {/* Buyer info */}
                  <TableCell>
                    <div className="font-black text-foreground">{inquiry.buyer_name}</div>
                    <div className="text-[10px] text-muted-foreground font-bold mt-0.5">{inquiry.buyer_phone}</div>
                  </TableCell>

                  {/* Product details */}
                  <TableCell>
                    <div className="font-bold text-foreground">{inquiry.product_name}</div>
                    <div className="flex gap-2 items-center text-[10px] text-muted-foreground mt-1 font-semibold">
                      <Badge variant="zinc">
                        {inquiry.product_category}
                      </Badge>
                      <span>Qty: {inquiry.quantity}</span>
                    </div>
                  </TableCell>

                  {/* Location */}
                  <TableCell className="text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <MapPin size={12} className="text-muted-foreground/80" />
                      <span>{inquiry.location || "N/A"}</span>
                    </div>
                  </TableCell>

                  {/* Status / Urgency */}
                  <TableCell>
                    <div className="flex flex-col gap-1.5 items-start">
                      <StatusBadge status={inquiry.status} />
                      <Badge variant={inquiry.urgency === "high" ? "destructive" : inquiry.urgency === "medium" ? "orange" : "zinc"}>
                        {inquiry.urgency} Urgency
                      </Badge>
                    </div>
                  </TableCell>

                  {/* Received date */}
                  <TableCell className="text-[10px] text-muted-foreground font-bold">
                    {formatDate(inquiry.created_at)}
                  </TableCell>

                  {/* Quotes count */}
                  <TableCell className="text-center">
                    <Badge variant={inquiry.quotes_received > 0 ? "default" : "zinc"}>
                      {inquiry.quotes_received}
                    </Badge>
                  </TableCell>

                  {/* Actions */}
                  <TableCell className="text-right">
                    <Button
                      onClick={() => router.push(`/inquiries/${inquiry.id}`)}
                      variant="outline"
                      size="sm"
                    >
                      <span>Manage</span>
                      <ChevronRight size={11} className="group-hover:translate-x-0.5 transition-transform" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </PageTransition>
  )
}

export default function InquiriesPage() {
  return (
    <Suspense fallback={
      <div className="flex-1 flex items-center justify-center min-h-[60vh]">
        <RefreshCw className="w-8 h-8 text-[#f97316] animate-spin" />
      </div>
    }>
      <InquiriesContent />
    </Suspense>
  )
}
