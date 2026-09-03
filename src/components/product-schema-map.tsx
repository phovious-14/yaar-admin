"use client"

import { useMemo } from "react"
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  Handle,
  Position,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react"
import "@xyflow/react/dist/style.css"

type SchemaMapProps = {
  productName: string
  productKey: string
  fields: Array<{
    key: string
    label: string
    input_type: string
    requirement_level: string
    options: string[]
    is_active: boolean
  }>
  onFieldSelect?: (index: number) => void
}

function SchemaNode({ data }: NodeProps<Node<{ label: string; detail: string; tone: "root" | "required" | "optional" }>>) {
  const tone = data.tone === "root"
    ? "border-orange-400/60 bg-orange-500/15"
    : data.tone === "required"
      ? "border-cyan-400/50 bg-cyan-500/10"
      : "border-emerald-400/40 bg-emerald-500/10"
  return (
    <div className={`min-w-44 rounded-lg border px-3 py-2 shadow-xl shadow-black/30 ${tone}`}>
      {data.tone !== "root" && <Handle type="target" position={Position.Left} className="!h-2 !w-2 !border-0 !bg-cyan-300" />}
      <p className="text-xs font-black text-white">{data.label}</p>
      <p className="mt-1 text-[10px] leading-4 text-white/60">{data.detail}</p>
      {data.tone === "root" && <Handle type="source" position={Position.Right} className="!h-2 !w-2 !border-0 !bg-orange-300" />}
    </div>
  )
}

const nodeTypes = { schema: SchemaNode }

export default function ProductSchemaMap({ productName, productKey, fields, onFieldSelect }: SchemaMapProps) {
  const nodes = useMemo<Node[]>(() => {
    const activeFields = fields.map((field, index) => ({ field, index })).filter(({ field }) => field.is_active)
    return [
      {
        id: "product",
        type: "schema",
        position: { x: 30, y: Math.max(80, activeFields.length * 34) },
        data: { label: productName || productKey || "Product", detail: `${productKey || "draft"} · ${activeFields.length} active fields`, tone: "root" },
      },
      ...activeFields.map(({ field, index }) => ({
        id: field.key,
        type: "schema",
        position: { x: 350, y: index * 86 },
        data: {
          label: field.label || field.key,
          detail: `${field.requirement_level} · ${field.input_type.replace("_", " ")}${field.options.length ? ` · ${field.options.length} options` : ""}`,
          tone: field.requirement_level === "required" ? "required" : "optional",
          fieldIndex: index,
        },
      })),
    ]
  }, [fields, productKey, productName])

  const edges = useMemo<Edge[]>(() => fields.filter((field) => field.is_active).map((field) => ({
    id: `product-${field.key}`,
    source: "product",
    target: field.key,
    animated: field.requirement_level === "required",
    style: { stroke: field.requirement_level === "required" ? "#22d3ee" : "#34d399", strokeWidth: 1.5 },
  })), [fields])

  return (
    <div className="h-[560px] overflow-hidden rounded-lg border border-cyan-400/20 bg-[#071015]">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        nodesDraggable={false}
        nodesConnectable={false}
        panOnScroll
        zoomOnDoubleClick={false}
        proOptions={{ hideAttribution: true }}
        onNodeClick={(_, node) => {
          if (node.id === "product" || !onFieldSelect) return
          const fieldIndex = Number((node.data as { fieldIndex?: number }).fieldIndex)
          if (Number.isInteger(fieldIndex)) onFieldSelect(fieldIndex)
        }}
      >
        <Background color="#17323b" gap={22} size={1} />
        <Controls showInteractive={false} />
        <MiniMap pannable zoomable nodeColor={(node) => node.id === "product" ? "#fb923c" : "#22d3ee"} />
      </ReactFlow>
    </div>
  )
}
