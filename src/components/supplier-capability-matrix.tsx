"use client"

import { useMemo, useRef } from "react"
import { useReactTable, getCoreRowModel, flexRender, type ColumnDef } from "@tanstack/react-table"
import { useVirtualizer } from "@tanstack/react-virtual"
import { Copy, Plus, Trash2 } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { SupplierCapabilityVariant, SupplierProductOffering } from "@/lib/api"

type MatrixVariant = SupplierCapabilityVariant

type Props = {
  offering: SupplierProductOffering
  onChange: (variants: MatrixVariant[]) => void
}

export default function SupplierCapabilityMatrix({ offering, onChange }: Props) {
  const fields = offering.fields
  const rows = offering.variants || []
  const parentRef = useRef<HTMLDivElement>(null)
  const columns = useMemo<ColumnDef<MatrixVariant>[]>(() => [
    ...fields.map((field) => ({
      id: field.key,
      header: () => (
        <div className="space-y-0.5">
          <div>{field.label}</div>
          <div className="font-normal normal-case tracking-normal text-zinc-500">
            {field.options.length ? `${field.options.length} schema options` : field.unit_type || "Free value"}
          </div>
        </div>
      ),
      cell: ({ row }: { row: { original: MatrixVariant } }) => (
        field.options.length ? (
          <select
            className="h-8 min-w-36 rounded-md border border-border bg-zinc-900 px-2 text-xs text-foreground"
            aria-label={`${field.label} from global schema options`}
            value={field.options.includes(row.original.attributes[field.key]?.[0] || "") ? row.original.attributes[field.key][0] : ""}
            onChange={(event) => updateCell(row.original.id, field.key, event.target.value)}
          >
            <option value="">Select {field.label.toLowerCase()}</option>
            {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
        ) : (
          <Input
            className="h-8 min-w-28 text-xs"
            type={field.input_type === "number" ? "number" : "text"}
            value={row.original.attributes[field.key]?.[0] || ""}
            placeholder={field.unit_type || "One exact value"}
            aria-label={`${field.label} exact value`}
            onChange={(event) => updateCell(row.original.id, field.key, event.target.value)}
          />
        )
      ),
    })),
    {
      id: "availability",
      header: "Availability",
      cell: ({ row }) => (
        <select
          className="h-8 min-w-36 rounded-md border border-border bg-zinc-900 px-2 text-xs text-foreground"
          value={row.original.availability_status}
          onChange={(event) => updateRow(row.original.id, { availability_status: event.target.value as MatrixVariant["availability_status"] })}
        >
          <option value="in_stock">In stock</option>
          <option value="available_on_request">On request</option>
          <option value="out_of_stock">Out of stock</option>
        </select>
      ),
    },
    {
      id: "stock",
      header: "Stock",
      cell: ({ row }) => (
        <Input
          className="h-8 min-w-24 text-xs"
          type="number"
          min="0"
          value={row.original.stock_quantity ?? ""}
          placeholder="Optional"
          onChange={(event) => updateRow(row.original.id, { stock_quantity: event.target.value ? Number(event.target.value) : null })}
        />
      ),
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => (
        <div className="flex gap-1">
          <Button type="button" size="icon" variant="ghost" aria-label="Duplicate capability variant" onClick={() => duplicateRow(row.original)}><Copy size={14} /></Button>
          <Button type="button" size="icon" variant="ghost" aria-label="Remove capability variant" onClick={() => onChange(rows.filter((item) => item.id !== row.original.id))}><Trash2 className="text-red-400" size={14} /></Button>
        </div>
      ),
    },
  ], [fields, rows, onChange])
  const table = useReactTable({ data: rows, columns, getCoreRowModel: getCoreRowModel() })
  const virtualizer = useVirtualizer({
    count: table.getRowModel().rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 58,
    overscan: 8,
  })

  function updateRow(id: string, patch: Partial<MatrixVariant>) {
    onChange(rows.map((row) => row.id === id ? { ...row, ...patch } : row))
  }

  function updateCell(id: string, fieldKey: string, value: string) {
    const normalized = value.trim()
    const values = normalized ? [normalized] : []
    onChange(rows.map((row) => row.id === id ? { ...row, attributes: { ...row.attributes, [fieldKey]: values } } : row))
  }

  function addRow() {
    const id = `draft-${Date.now()}-${rows.length}`
    onChange([
      ...rows,
      {
        id,
        product_key: offering.product_key,
        schema_version: offering.schema_version,
        schema_release_sha256: offering.schema_release_sha256,
        attributes: {},
        availability_status: "in_stock",
        stock_quantity: null,
        stock_unit: null,
        is_active: true,
        notes: null,
      },
    ])
  }

  function duplicateRow(row: MatrixVariant) {
    onChange([...rows, { ...row, id: `draft-${Date.now()}-${rows.length}`, canonical_key: undefined }])
  }

  return (
    <div className="mt-4 overflow-hidden rounded-lg border border-cyan-400/20 bg-cyan-500/[0.03]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-3 py-3">
        <div>
          <div className="flex items-center gap-2"><h4 className="text-[10px] font-black uppercase tracking-wider text-cyan-300">Exact stock combinations</h4><Badge variant="info">{rows.length} rows</Badge></div>
          <p className="mt-1 text-[10px] text-muted-foreground">Each row is matched as one combination. Values are never mixed across rows.</p>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={addRow}><Plus />Add combination</Button>
      </div>
      {!rows.length ? <div className="px-3 py-6 text-center text-xs text-muted-foreground">Add the first combination this supplier actually stocks.</div> : (
        <div ref={parentRef} className="max-h-[420px] overflow-auto">
          <table className="w-full min-w-max text-left">
            <thead className="sticky top-0 z-10 bg-zinc-950 text-[9px] uppercase text-muted-foreground">
              {table.getHeaderGroups().map((headerGroup) => <tr key={headerGroup.id}>{headerGroup.headers.map((header) => <th key={header.id} className="border-b border-border px-3 py-2 font-black">{flexRender(header.column.columnDef.header, header.getContext())}</th>)}</tr>)}
            </thead>
            <tbody style={{ height: `${virtualizer.getTotalSize()}px`, position: "relative", display: "block" }}>
              {virtualizer.getVirtualItems().map((virtualRow) => {
                const row = table.getRowModel().rows[virtualRow.index]
                return <tr key={row.id} style={{ position: "absolute", top: 0, left: 0, width: "100%", transform: `translateY(${virtualRow.start}px)` }} className="flex min-w-max items-center border-b border-border/60">
                  {row.getVisibleCells().map((cell) => <td key={cell.id} className="px-3 py-2 align-middle">{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>)}
                </tr>
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
