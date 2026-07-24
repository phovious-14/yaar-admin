import { NextRequest, NextResponse } from "next/server"

const COOKIE_NAME = "yaar_admin_environment"

function backendUrl(environment: string) {
  const url = environment === "staging"
    ? process.env.BACKEND_STAGING_URL
    : process.env.BACKEND_PRODUCTION_URL

  if (!url) {
    throw new Error(`Missing backend URL for ${environment}`)
  }
  return url.replace(/\/$/, "")
}

async function proxy(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params
  const environment = request.cookies.get(COOKIE_NAME)?.value === "staging" ? "staging" : "production"
  const url = `${backendUrl(environment)}/admin/api/${path.map(encodeURIComponent).join("/")}${request.nextUrl.search}`
  const headers = new Headers(request.headers)
  headers.delete("host")
  headers.delete("content-length")

  const response = await fetch(url, {
    method: request.method,
    headers,
    body: request.method === "GET" || request.method === "HEAD" ? undefined : await request.arrayBuffer(),
    redirect: "manual",
    cache: "no-store",
  })

  const responseHeaders = new Headers(response.headers)
  responseHeaders.set("x-yaar-admin-environment", environment)
  return new NextResponse(response.body, {
    status: response.status,
    headers: responseHeaders,
  })
}

export const GET = proxy
export const POST = proxy
export const PUT = proxy
export const PATCH = proxy
export const DELETE = proxy
