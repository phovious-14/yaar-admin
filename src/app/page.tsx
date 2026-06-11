"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { api } from "@/lib/api"

export default function Home() {
  const router = useRouter()

  useEffect(() => {
    async function check() {
      try {
        const { authenticated } = await api.checkAuth()
        if (authenticated) {
          router.replace("/dashboard")
        } else {
          router.replace("/login")
        }
      } catch {
        router.replace("/login")
      }
    }
    check()
  }, [router])

  return (
    <div className="flex h-screen w-screen items-center justify-center bg-white">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 rounded-xl bg-[#f97316] animate-spin flex items-center justify-center font-black text-white shadow-lg shadow-orange-500/20">
          Y
        </div>
        <p className="text-xs text-zinc-500 font-black tracking-widest uppercase">Loading Yaar Operations...</p>
      </div>
    </div>
  )
}
