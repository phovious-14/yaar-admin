"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { Lock, User, Eye, EyeOff, Loader2, Server } from "lucide-react"
import { toast } from "sonner"
import { api } from "@/lib/api"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"

export default function LoginPage() {
  const router = useRouter()
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [switchingEnvironment, setSwitchingEnvironment] = useState(false)
  const [environment, setEnvironment] = useState<"production" | "staging">("production")

  // Redirect if already logged in
  useEffect(() => {
    fetch("/api/admin-environment", { cache: "no-store" })
      .then((response) => response.json())
      .then((data) => setEnvironment(data.environment === "staging" ? "staging" : "production"))
      .catch(() => setEnvironment("production"))

    async function checkAuth() {
      try {
        const { authenticated } = await api.checkAuth()
        if (authenticated) {
          router.replace("/dashboard")
        }
      } catch {
        // Not logged in
      }
    }
    checkAuth()
  }, [router])

  async function selectEnvironment(nextEnvironment: "production" | "staging") {
    if (nextEnvironment === environment || switchingEnvironment) return
    setSwitchingEnvironment(true)
    try {
      const response = await fetch("/api/admin-environment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ environment: nextEnvironment }),
      })
      if (!response.ok) throw new Error("Could not switch admin environment")
      setEnvironment(nextEnvironment)
      setPassword("")
      toast.success(`Switched to ${nextEnvironment}`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not switch environment")
    } finally {
      setSwitchingEnvironment(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!username || !password) {
      toast.error("Please enter both username and password")
      return
    }

    setLoading(true)
    try {
      const res = await api.login({ username, password })
      if (res.status === "success") {
        toast.success("Successfully logged in!")
        router.push("/dashboard")
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : ""
      const fallback = environment === "staging"
        ? "Invalid staging credentials. Staging uses a separate password."
        : "Invalid production credentials."
      toast.error(message === "Invalid credentials" ? fallback : message || fallback)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background relative px-4 overflow-hidden">
      {/* 1. Geometric Dot-Matrix Background */}
      <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.04)_1px,transparent_1px)] [background-size:20px_20px] opacity-70" />

      {/* 2. Layered Ambient Blur Orange Lights */}
      <div className="absolute -top-40 -left-40 w-96 h-96 rounded-full bg-primary/8 blur-[120px] pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 rounded-full bg-primary/4 blur-[120px] pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
        className="w-full max-w-sm relative z-10"
      >
        <Card className="relative border border-border bg-card text-card-foreground overflow-hidden shadow-2xl rounded-2xl">
          {/* Top border accent line */}
          <div className="absolute top-0 inset-x-0 h-[3px] bg-primary" />

          <CardHeader className="text-center pb-2 pt-8">
            <div className="w-12 h-12 rounded-xl bg-zinc-900 flex items-center justify-center font-black text-xl text-white mx-auto mb-4 shadow-lg shadow-black/10 border border-zinc-800">
              Y
            </div>
            <CardTitle className="text-foreground font-black tracking-widest text-lg uppercase">Yaar Sourcing</CardTitle>
            <CardDescription className="text-muted-foreground text-xs font-semibold">
              Internal Operations Sign In
            </CardDescription>
            <div className="mx-auto mt-4 grid w-full grid-cols-2 border border-border bg-zinc-950 p-1">
              {(["production", "staging"] as const).map((option) => {
                const active = environment === option
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => void selectEnvironment(option)}
                    disabled={switchingEnvironment || loading}
                    aria-pressed={active}
                    className={`flex h-8 items-center justify-center gap-2 px-3 text-[9px] font-black uppercase tracking-wider transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                      active
                        ? option === "staging"
                          ? "bg-amber-500/15 text-amber-300"
                          : "bg-emerald-500/15 text-emerald-300"
                        : "text-zinc-500 hover:bg-white/5 hover:text-zinc-200"
                    }`}
                  >
                    {switchingEnvironment && !active ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <Server size={12} />
                    )}
                    {option}
                  </button>
                )
              })}
            </div>
            <p className="mt-2 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
              {environment} credentials required
            </p>
          </CardHeader>

          <CardContent className="pt-4 pb-8">
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Username Input */}
              <div className="space-y-1.5">
                <label className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">Username</label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-muted-foreground">
                    <User size={14} />
                  </span>
                  <Input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Admin username"
                    className="pl-10 h-10 border-border bg-zinc-900/50 focus:border-primary text-foreground rounded-xl text-xs font-semibold"
                    required
                    disabled={loading}
                  />
                </div>
              </div>

              {/* Password Input */}
              <div className="space-y-1.5">
                <label className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">Password</label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-muted-foreground">
                    <Lock size={14} />
                  </span>
                  <Input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="pl-10 pr-10 h-10 border-border bg-zinc-900/50 focus:border-primary text-foreground rounded-xl text-xs font-semibold"
                    required
                    disabled={loading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                    disabled={loading}
                  >
                    {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <Button
                type="submit"
                disabled={loading}
                variant="orange"
                className="w-full mt-2 h-10 rounded-xl cursor-pointer font-black uppercase text-xs tracking-wider"
              >
                {loading ? (
                  <>
                    <Loader2 size={12} className="animate-spin text-white" />
                    <span>Verifying Credentials...</span>
                  </>
                ) : (
                  <span>Sign In</span>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  )
}
