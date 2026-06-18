"use client"

import { motion, AnimatePresence } from "framer-motion"
import { AlertTriangle, Info, ShieldAlert } from "lucide-react"

interface ConfirmDialogProps {
  isOpen: boolean
  title: string
  description: string
  confirmText?: string
  cancelText?: string
  type?: "info" | "warning" | "danger"
  onConfirm: () => void
  onCancel: () => void
}

export default function ConfirmDialog({
  isOpen,
  title,
  description,
  confirmText = "Confirm",
  cancelText = "Cancel",
  type = "info",
  onConfirm,
  onCancel
}: ConfirmDialogProps) {
  
  const getIcon = () => {
    switch (type) {
      case "danger":
        return <ShieldAlert className="w-10 h-10 text-red-500" />
      case "warning":
        return <AlertTriangle className="w-10 h-10 text-[#f97316]" />
      default:
        return <Info className="w-10 h-10 text-[#f97316]" />
    }
  }

  const getConfirmBtnStyles = () => {
    switch (type) {
      case "danger":
        return "bg-red-650 hover:bg-red-700 text-white"
      case "warning":
        return "bg-zinc-800 hover:bg-zinc-700 text-white border border-border" // secondary action
      default:
        return "bg-primary hover:bg-primary/90 text-white" // primary orange action
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onCancel}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 10 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 10 }}
            transition={{ type: "spring", duration: 0.4 }}
            className="w-full max-w-md bg-card border border-border rounded-xl p-6 relative overflow-hidden shadow-2xl z-10 text-foreground"
          >
            <div className="flex gap-4 items-start">
              <div className="p-3 bg-zinc-900/60 border border-border rounded-xl">
                {getIcon()}
              </div>
              <div className="flex-1">
                <h3 className="text-base font-black text-foreground tracking-tight mb-2">{title}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed font-semibold">{description}</p>
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6">
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2 text-xs font-black uppercase tracking-wider text-muted-foreground hover:text-foreground bg-zinc-900 hover:bg-zinc-800/80 border border-border rounded-lg transition-all cursor-pointer"
              >
                {cancelText}
              </button>
              <button
                type="button"
                onClick={onConfirm}
                className={`px-4 py-2 text-xs font-black uppercase tracking-wider rounded-lg transition-all cursor-pointer ${getConfirmBtnStyles()}`}
              >
                {confirmText}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
