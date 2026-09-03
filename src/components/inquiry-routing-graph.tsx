"use client"

import { useMemo } from "react"
import {
  Background,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react"
import "@xyflow/react/dist/style.css"

import type { InquiryDetail } from "@/lib/api"

type RoutingNodeData = {
  title: string
  detail: string
  lines: string[]
  kind: "inquiry" | "spec" | "location" | "decision" | "supplier" | "quote" | "empty"
  source?: boolean
  target?: boolean
}

type RoutingNode = Node<RoutingNodeData>

type RoutingGraphProps = {
  inquiry: InquiryDetail["inquiry"]
  routedSuppliers: InquiryDetail["routed_suppliers"]
  quotes: InquiryDetail["quotes"]
}

const kindStyles: Record<RoutingNodeData["kind"], string> = {
  inquiry: "border-orange-400/60 bg-orange-500/15",
  spec: "border-blue-400/50 bg-blue-500/10",
  location: "border-emerald-400/50 bg-emerald-500/10",
  decision: "border-cyan-400/60 bg-cyan-500/15",
  supplier: "border-violet-400/50 bg-violet-500/10",
  quote: "border-lime-400/50 bg-lime-500/10",
  empty: "border-red-400/50 bg-red-500/10",
}

function displayLabel(value: string) {
  return value.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function displayValue(value: unknown) {
  if (Array.isArray(value)) return value.join(", ")
  if (value === null || value === undefined || value === "") return "Not provided"
  return String(value)
}

function RoutingNodeView({ data }: NodeProps<RoutingNode>) {
  return (
    <div className={`w-[218px] rounded-lg border px-3 py-2.5 shadow-xl shadow-black/30 ${kindStyles[data.kind]}`}>
      {data.target && <Handle type="target" position={Position.Left} className="!h-2 !w-2 !border-0 !bg-cyan-300" />}
      <div className="flex items-start gap-2">
        <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-white/70" />
        <div className="min-w-0">
          <p className="truncate text-xs font-black text-white">{data.title}</p>
          <p className="mt-1 text-[10px] leading-4 text-white/60">{data.detail}</p>
        </div>
      </div>
      {data.lines.length > 0 && (
        <div className="mt-2 space-y-1 border-t border-white/10 pt-2">
          {data.lines.map((line) => (
            <p key={line} className="truncate text-[10px] leading-4 text-white/75" title={line}>
              {line}
            </p>
          ))}
        </div>
      )}
      {data.source && <Handle type="source" position={Position.Right} className="!h-2 !w-2 !border-0 !bg-orange-300" />}
    </div>
  )
}

const nodeTypes = { routing: RoutingNodeView }

export default function InquiryRoutingGraph({ inquiry, routedSuppliers, quotes }: RoutingGraphProps) {
  const { nodes, edges } = useMemo(() => {
    const structured = inquiry.structured_json || {}
    const productName = displayValue(structured.item || structured.product || structured.type || "Inquiry")
    const specEntries = Object.entries(structured)
      .filter(([key, value]) => !["item", "product", "type", "location", "quantity", "urgency"].includes(key) && value !== null && value !== "")
      .slice(0, 6)
    const specLines = specEntries.map(([key, value]) => `${displayLabel(key)}: ${displayValue(value)}`)
    const metadata = inquiry.metadata_json || {}
    const gps = metadata.gps || metadata.location_coordinates || metadata.coordinates
    const locationLines = [
      inquiry.location || "Location not provided",
      gps && typeof gps === "object" ? `GPS: ${displayValue((gps as Record<string, unknown>).latitude)}, ${displayValue((gps as Record<string, unknown>).longitude)}` : "GPS coordinates unavailable",
    ]

    const suppliers = [
      ...routedSuppliers,
      ...quotes
        .filter((quote) => !routedSuppliers.some((route) => route.supplier_id === quote.supplier_id))
        .map((quote) => ({
          route_id: `quote-only-${quote.supplier_id}`,
          supplier_id: quote.supplier_id,
          shop_name: quote.supplier_name,
          phone: "",
          status: "quote_received",
          sent_at: null,
          replied_at: quote.created_at,
          retry_count: 0,
          last_error: null,
          delivery_status: null,
          delivery_attempts: 0,
        })),
    ]

    const supplierY = new Map(suppliers.map((supplier, index) => [supplier.supplier_id, 50 + index * 142]))
    const graphNodes: RoutingNode[] = [
      {
        id: "inquiry",
        type: "routing",
        position: { x: 0, y: 184 },
        data: {
          title: productName,
          detail: `${inquiry.short_code} · ${inquiry.status.replace(/_/g, " ")}`,
          lines: [`Quantity: ${displayValue(structured.quantity)}`, `Urgency: ${displayValue(inquiry.urgency)}`],
          kind: "inquiry",
          source: true,
        },
      },
      {
        id: "specifications",
        type: "routing",
        position: { x: 292, y: 30 },
        data: {
          title: "Required specifications",
          detail: `${specEntries.length} captured field${specEntries.length === 1 ? "" : "s"}`,
          lines: specLines.length > 0 ? specLines : ["No structured specifications"],
          kind: "spec",
          target: true,
          source: true,
        },
      },
      {
        id: "location",
        type: "routing",
        position: { x: 292, y: 300 },
        data: {
          title: "Buyer delivery location",
          detail: "Used for radius and proximity ranking",
          lines: locationLines,
          kind: "location",
          target: true,
          source: true,
        },
      },
      {
        id: "decision",
        type: "routing",
        position: { x: 596, y: 184 },
        data: {
          title: routedSuppliers.length > 0 ? "Exact variant match" : "Routing decision",
          detail: routedSuppliers.length > 0 ? `${routedSuppliers.length} supplier route${routedSuppliers.length === 1 ? "" : "s"} recorded` : "No supplier route recorded",
          lines: ["Product catalog", "Supplier capability variant", "Location eligibility"],
          kind: routedSuppliers.length > 0 ? "decision" : "empty",
          target: true,
          source: suppliers.length > 0,
        },
      },
    ]

    if (suppliers.length === 0) {
      graphNodes.push({
        id: "no-suppliers",
        type: "routing",
        position: { x: 930, y: 184 },
        data: {
          title: "No suppliers routed",
          detail: "Run matching or route a supplier manually",
          lines: ["This is not a failed product match by itself"],
          kind: "empty",
          target: true,
        },
      })
    }

    suppliers.forEach((supplier) => {
      const route = routedSuppliers.find((candidate) => candidate.supplier_id === supplier.supplier_id)
      const supplierQuotes = quotes.filter((quote) => quote.supplier_id === supplier.supplier_id)
      const matchedAttributes = route?.matched_attributes || {}
      const variantLines = Object.entries(matchedAttributes).slice(0, 3).map(([key, value]) => `${displayLabel(key)}: ${displayValue(value)}`)
      const status = route?.status || "quote_received"
      graphNodes.push({
        id: `supplier-${supplier.supplier_id}`,
        type: "routing",
        position: { x: 930, y: supplierY.get(supplier.supplier_id) || 50 },
        data: {
          title: supplier.shop_name,
          detail: `${status.replace(/_/g, " ")}${route?.score !== null && route?.score !== undefined ? ` · score ${route.score}` : ""}`,
          lines: [
            route?.matched_variant_id ? `Variant: ${route.matched_variant_id}` : "Variant metadata unavailable",
            ...variantLines,
            ...(route?.reasons || []).slice(0, 1).map((reason) => `Why: ${reason}`),
          ].slice(0, 4),
          kind: status === "failed" ? "empty" : "supplier",
          target: true,
          source: supplierQuotes.length > 0,
        },
      })

      supplierQuotes.forEach((quote, quoteIndex) => {
        graphNodes.push({
          id: `quote-${quote.quote_id}`,
          type: "routing",
          position: { x: 1240, y: (supplierY.get(supplier.supplier_id) || 50) + quoteIndex * 94 },
          data: {
            title: `${quote.supplier_name} quote`,
            detail: quote.price !== null ? `₹${quote.price} per ${quote.unit || "unit"}` : "Price not provided",
            lines: [`Availability: ${quote.availability || "Unknown"}`, `Delivery: ${quote.delivery_time || "Unknown"}`],
            kind: "quote",
            target: true,
          },
        })
      })
    })

    const graphEdges: Edge[] = [
      { id: "inquiry-specifications", source: "inquiry", target: "specifications", label: "extract", style: { stroke: "#60a5fa" } },
      { id: "inquiry-location", source: "inquiry", target: "location", label: "deliver to", style: { stroke: "#34d399" } },
      { id: "specifications-decision", source: "specifications", target: "decision", label: "exact fields", style: { stroke: "#22d3ee" } },
      { id: "location-decision", source: "location", target: "decision", label: "within radius", style: { stroke: "#34d399" } },
    ]

    suppliers.forEach((supplier) => {
      const supplierId = `supplier-${supplier.supplier_id}`
      graphEdges.push({ id: `decision-${supplierId}`, source: "decision", target: supplierId, label: "route", style: { stroke: "#a78bfa" } })
      quotes.filter((quote) => quote.supplier_id === supplier.supplier_id).forEach((quote) => {
        graphEdges.push({ id: `${supplierId}-quote-${quote.quote_id}`, source: supplierId, target: `quote-${quote.quote_id}`, label: "reply", style: { stroke: "#bef264" } })
      })
    })

    return { nodes: graphNodes, edges: graphEdges }
  }, [inquiry, quotes, routedSuppliers])

  return (
    <div className="h-[470px] overflow-hidden rounded-lg border border-cyan-400/20 bg-[#071015]">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.18 }}
        nodesDraggable={false}
        nodesConnectable={false}
        panOnScroll
        zoomOnDoubleClick={false}
        proOptions={{ hideAttribution: true }}
      >
        <Background color="#17323b" gap={22} size={1} />
        <Controls showInteractive={false} />
        <MiniMap
          pannable
          zoomable
          nodeColor={(node) => node.id === "inquiry" ? "#fb923c" : node.id === "decision" ? "#22d3ee" : "#8b5cf6"}
        />
      </ReactFlow>
    </div>
  )
}
