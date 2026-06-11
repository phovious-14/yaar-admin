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
  X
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

  return (
    <PageTransition>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-black text-zinc-900 uppercase tracking-wider">Inquiries</h1>
          <p className="text-zinc-500 text-xs mt-1.5 font-bold uppercase tracking-wider">Browse, filter, and inspect sourcing inquiries</p>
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

      {/* Filter Control Panel */}
      {showFilters && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6"
        >
          <Card className="p-6 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {/* Status filter */}
            <div className="space-y-1.5">
              <label className="text-[9px] font-black text-zinc-500 uppercase tracking-wider">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3 py-2 h-9 rounded-md border border-zinc-200 bg-white text-zinc-700 text-xs focus:outline-none focus:ring-1 focus:ring-[#f97316] focus:border-[#f97316] font-medium cursor-pointer"
              >
                <option value="">All Statuses</option>
                <option value="received">Received</option>
                <option value="clarifying_specs">Clarifying Specs</option>
                <option value="ready_to_route">Ready to Route</option>
                <option value="waiting_for_quotes">Waiting for Quotes</option>
                <option value="routed_to_suppliers">Routed to Suppliers</option>
                <option value="buyer_reviewing">Buyer Reviewing</option>
                <option value="closed">Closed</option>
                <option value="cancelled">Cancelled</option>
                <option value="expired">Expired</option>
                <option value="human_review">Human Review</option>
                <option value="quote_incomplete">Quote Incomplete</option>
              </select>
            </div>

            {/* Urgency filter */}
            <div className="space-y-1.5">
              <label className="text-[9px] font-black text-zinc-500 uppercase tracking-wider">Urgency</label>
              <select
                value={urgency}
                onChange={(e) => setUrgency(e.target.value)}
                className="w-full px-3 py-2 h-9 rounded-md border border-zinc-200 bg-white text-zinc-700 text-xs focus:outline-none focus:ring-1 focus:ring-[#f97316] focus:border-[#f97316] font-medium cursor-pointer"
              >
                <option value="">All Urgency Levels</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>

            {/* Product Category filter */}
            <div className="space-y-1.5">
              <label className="text-[9px] font-black text-zinc-500 uppercase tracking-wider">Product Category</label>
              <Input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g. fasteners"
              />
            </div>

            {/* Location filter */}
            <div className="space-y-1.5">
              <label className="text-[9px] font-black text-zinc-500 uppercase tracking-wider">Location</label>
              <Input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Mumbai"
              />
            </div>

            {/* Start Date */}
            <div className="space-y-1.5">
              <label className="text-[9px] font-black text-zinc-500 uppercase tracking-wider">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 h-9 rounded-md border border-zinc-200 bg-white text-zinc-750 text-xs focus:outline-none focus:ring-1 focus:ring-[#f97316] focus:border-[#f97316] font-medium cursor-pointer"
              />
            </div>

            {/* End Date */}
            <div className="space-y-1.5">
              <label className="text-[9px] font-black text-zinc-500 uppercase tracking-wider">End Date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 h-9 rounded-md border border-zinc-200 bg-white text-zinc-755 text-xs focus:outline-none focus:ring-1 focus:ring-[#f97316] focus:border-[#f97316] font-medium cursor-pointer"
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
      <Card className="overflow-hidden shadow-sm bg-white border border-zinc-200">
        {loading ? (
          <div className="p-16 flex justify-center items-center">
            <RefreshCw className="w-8 h-8 text-[#f97316] animate-spin" />
          </div>
        ) : inquiries.length === 0 ? (
          <div className="p-16 text-center">
            <AlertCircle className="w-12 h-12 text-zinc-400 mx-auto mb-4" />
            <h3 className="text-lg font-black text-zinc-400 uppercase tracking-wider">No Inquiries Found</h3>
            <p className="text-zinc-500 text-xs mt-1 font-semibold">Try clearing filters or adjusting parameters.</p>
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
                  className="group"
                >
                  {/* Inquiry code */}
                  <TableCell className="font-mono text-xs font-black text-[#ea580c] hover:underline">
                    <Link href={`/inquiries/${inquiry.id}`}>
                      {inquiry.short_code}
                    </Link>
                  </TableCell>

                  {/* Buyer info */}
                  <TableCell>
                    <div className="font-black text-zinc-900">{inquiry.buyer_name}</div>
                    <div className="text-[10px] text-zinc-500 font-bold mt-0.5">{inquiry.buyer_phone}</div>
                  </TableCell>

                  {/* Product details */}
                  <TableCell>
                    <div className="font-bold text-zinc-900">{inquiry.product_name}</div>
                    <div className="flex gap-2 items-center text-[10px] text-zinc-500 mt-1 font-semibold">
                      <Badge variant="zinc">
                        {inquiry.product_category}
                      </Badge>
                      <span>Qty: {inquiry.quantity}</span>
                    </div>
                  </TableCell>

                  {/* Location */}
                  <TableCell className="text-zinc-600">
                    <div className="flex items-center gap-1">
                      <MapPin size={12} className="text-zinc-400" />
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
                  <TableCell className="text-[10px] text-zinc-500 font-bold">
                    {formatDate(inquiry.created_at)}
                  </TableCell>

                  {/* Quotes count */}
                  <TableCell className="text-center">
                    <Badge variant={inquiry.quotes_received > 0 ? "black" : "zinc"}>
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
