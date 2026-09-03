"use client"

import { useMemo, useState } from "react"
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

import { Input } from "@/components/ui/input"
import type { SupplierNetwork } from "@/lib/api"

type CoverageNodeData = {
  title: string
  detail: string
  lines: string[]
  kind: "root" | "product" | "supplier" | "empty"
  target?: boolean
  source?: boolean
}

type CoverageNode = Node<CoverageNodeData>

const MAX_SUPPLIERS = 24
const MAX_PRODUCTS = 24

const nodeStyles: Record<CoverageNodeData["kind"], string> = {
  root: "border-orange-400/60 bg-orange-500/15",
  product: "border-blue-400/50 bg-blue-500/10",
  supplier: "border-violet-400/50 bg-violet-500/10",
  empty: "border-amber-400/50 bg-amber-500/10",
}

function CoverageNodeView({ data }: NodeProps<CoverageNode>) {
  return (
    <div className={`w-[220px] rounded-lg border px-3 py-2.5 shadow-xl shadow-black/30 ${nodeStyles[data.kind]}`}>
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
          {data.lines.map((line) => <p key={line} className="truncate text-[10px] leading-4 text-white/75" title={line}>{line}</p>)}
        </div>
      )}
      {data.source && <Handle type="source" position={Position.Right} className="!h-2 !w-2 !border-0 !bg-orange-300" />}
    </div>
  )
}

const nodeTypes = { coverage: CoverageNodeView }

export default function SupplierCapabilityCoverageGraph({ network }: { network: SupplierNetwork }) {
  const [query, setQuery] = useState("")
  const [activeOnly, setActiveOnly] = useState(true)

  const { nodes, edges, shownSuppliers, shownProducts, omittedSuppliers, omittedProducts } = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    const suppliers = network.suppliers.filter((supplier) => {
      const supplierProducts = supplier.products || []
      if (activeOnly && !supplier.is_active) return false
      if (!normalizedQuery) return true
      return [supplier.shop_name, ...supplierProducts.map((product) => product.name), ...supplierProducts.map((product) => product.product_key)]
        .some((value) => value.toLowerCase().includes(normalizedQuery))
    })

    const productMap = new Map<string, { id: string; name: string; supplierCount: number; variantCount: number; inStockVariantCount: number; supplierIds: string[] }>()
    suppliers.forEach((supplier) => (supplier.products || []).forEach((product) => {
      const id = product.product_key || product.id
      const current = productMap.get(id) || { id, name: product.name, supplierCount: 0, variantCount: 0, inStockVariantCount: 0, supplierIds: [] }
      current.name = current.name || product.name
      current.variantCount += product.variant_count
      current.inStockVariantCount += product.in_stock_variant_count
      if (!current.supplierIds.includes(supplier.id)) current.supplierIds.push(supplier.id)
      current.supplierCount = current.supplierIds.length
      productMap.set(id, current)
    }))

    const products = Array.from(productMap.values()).sort((left, right) => right.supplierCount - left.supplierCount || right.variantCount - left.variantCount).slice(0, MAX_PRODUCTS)
    const productIds = new Set(products.map((product) => product.id))
    const visibleSuppliers = suppliers.filter((supplier) => (supplier.products || []).some((product) => productIds.has(product.product_key || product.id))).slice(0, MAX_SUPPLIERS)
    const visibleSupplierIds = new Set(visibleSuppliers.map((supplier) => supplier.id))
    const graphNodes: CoverageNode[] = [{
      id: "coverage-root",
      type: "coverage",
      position: { x: 0, y: 170 },
      data: {
        title: "Supplier capability coverage",
        detail: `${network.summary.active_mapped_suppliers} active mapped suppliers`,
        lines: [`${products.length} product families shown`, `${network.summary.average_radius_km} km average radius`],
        kind: "root",
        source: true,
      },
    }]

    products.forEach((product, index) => graphNodes.push({
      id: `coverage-product-${product.id}`,
      type: "coverage",
      position: { x: 300, y: 20 + index * 112 },
      data: {
        title: product.name,
        detail: `${product.supplierCount} supplier${product.supplierCount === 1 ? "" : "s"} · ${product.variantCount} variants`,
        lines: [`In-stock variants: ${product.inStockVariantCount}`, product.id],
        kind: "product",
        target: true,
        source: true,
      },
    }))

    visibleSuppliers.forEach((supplier, index) => graphNodes.push({
      id: `coverage-supplier-${supplier.id}`,
      type: "coverage",
      position: { x: 650, y: 20 + index * 112 },
      data: {
        title: supplier.shop_name,
        detail: `${(supplier.products || []).filter((product) => productIds.has(product.product_key || product.id)).length} product families`,
        lines: [`${(supplier.products || []).reduce((total, product) => total + product.in_stock_variant_count, 0)} in-stock variants`, `${supplier.place.service_radius_km} km radius`],
        kind: "supplier",
        target: true,
      },
    }))

    if (!products.length || !visibleSuppliers.length) graphNodes.push({
      id: "coverage-empty",
      type: "coverage",
      position: { x: 300, y: 170 },
      data: {
        title: "No capability coverage found",
        detail: "Publish product schemas and add exact supplier variants",
        lines: ["Legacy profiles without active offerings need migration"],
        kind: "empty",
        target: true,
      },
    })

    const graphEdges: Edge[] = products.flatMap((product) => [
      { id: `root-${product.id}`, source: "coverage-root", target: `coverage-product-${product.id}`, label: "catalog", style: { stroke: "#60a5fa" } },
      ...product.supplierIds.filter((supplierId) => visibleSupplierIds.has(supplierId)).map((supplierId) => ({ id: `${product.id}-${supplierId}`, source: `coverage-product-${product.id}`, target: `coverage-supplier-${supplierId}`, label: "capability", style: { stroke: "#a78bfa" } })),
    ])

    return {
      nodes: graphNodes,
      edges: graphEdges,
      shownSuppliers: visibleSuppliers.length,
      shownProducts: products.length,
      omittedSuppliers: Math.max(0, suppliers.length - visibleSuppliers.length),
      omittedProducts: Math.max(0, productMap.size - products.length),
    }
  }, [activeOnly, network, query])

  return (
    <div>
      <div className="flex flex-col gap-3 border-b border-border px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full max-w-md">
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search supplier or product family" className="h-10" />
        </div>
        <button type="button" onClick={() => setActiveOnly((value) => !value)} className={`h-9 rounded-md border px-3 text-xs font-semibold ${activeOnly ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-300" : "border-border text-muted-foreground"}`}>
          {activeOnly ? "Active suppliers" : "All mapped suppliers"}
        </button>
      </div>
      <div className="grid grid-cols-2 gap-px border-b border-border bg-border sm:grid-cols-4">
        {[["Suppliers shown", shownSuppliers], ["Products shown", shownProducts], ["Supplier overflow", omittedSuppliers], ["Product overflow", omittedProducts]].map(([label, value]) => <div key={label} className="bg-card px-4 py-2.5"><p className="text-[10px] font-semibold uppercase text-muted-foreground">{label}</p><p className="mt-1 text-base font-bold text-foreground">{value}</p></div>)}
      </div>
      <div className="h-[520px] overflow-hidden bg-[#071015]">
        <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} fitView fitViewOptions={{ padding: 0.18 }} nodesDraggable={false} nodesConnectable={false} panOnScroll zoomOnDoubleClick={false} proOptions={{ hideAttribution: true }}>
          <Background color="#17323b" gap={22} size={1} />
          <Controls showInteractive={false} />
          <MiniMap pannable zoomable nodeColor={(node) => node.id === "coverage-root" ? "#fb923c" : node.id.startsWith("coverage-product-") ? "#60a5fa" : "#8b5cf6"} />
        </ReactFlow>
      </div>
    </div>
  )
}
