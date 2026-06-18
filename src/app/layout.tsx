import type { Metadata } from "next"
import { Plus_Jakarta_Sans } from "next/font/google"
import "./globals.css"
import LayoutWrapper from "@/components/layout-wrapper"
import { Toaster } from "sonner"

const sansFont = Plus_Jakarta_Sans({ 
  subsets: ["latin"],
  variable: "--font-sans",
})

export const metadata: Metadata = {
  title: "Yaar Admin Control Panel",
  description: "Internal operations dashboard for Yaar WhatsApp Sourcing",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`${sansFont.variable} h-full antialiased`}>
      <body className="min-h-full bg-background font-sans antialiased text-foreground flex flex-col w-full overflow-x-hidden">
        <LayoutWrapper>
          {children}
        </LayoutWrapper>
        <Toaster theme="dark" position="top-right" richColors closeButton />
      </body>
    </html>
  )
}

