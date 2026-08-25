import { NextRequest, NextResponse } from "next/server"

const COOKIE_NAME = "yaar_admin_environment"
const DEFAULT_BACKEND_URLS = {
  staging: "https://yaar-backend-staging-1760994582.asia-south1.run.app",
  production: "https://yaar-backend-1760994582.asia-south1.run.app",
} as const

function backendUrl(environment: "staging" | "production") {
  const url = environment === "staging"
    ? process.env.BACKEND_STAGING_URL || DEFAULT_BACKEND_URLS.staging
    : process.env.BACKEND_PRODUCTION_URL || DEFAULT_BACKEND_URLS.production

  return url.replace(/\/$/, "")
}

async function proxy(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params
  const environment: "staging" | "production" =
    request.cookies.get(COOKIE_NAME)?.value === "staging" ? "staging" : "production"
  const url = `${backendUrl(environment)}/admin/api/${path.map(encodeURIComponent).join("/")}${request.nextUrl.search}`
  const headers = new Headers(request.headers)
  headers.delete("host")
  headers.delete("content-length")

  let response: Response
  try {
    response = await fetch(url, {
      method: request.method,
      headers,
      body: request.method === "GET" || request.method === "HEAD" ? undefined : await request.arrayBuffer(),
      redirect: "manual",
      cache: "no-store",
    })
  } catch (error) {
    console.error("Admin backend request failed", {
      environment,
      path: path.join("/"),
      error: error instanceof Error ? error.message : "Unknown error",
    })
    return NextResponse.json(
      { detail: `The ${environment} backend is temporarily unavailable` },
      { status: 502, headers: { "x-yaar-admin-environment": environment } },
    )
  }

  const responseHeaders = new Headers(response.headers)
  responseHeaders.set("x-yaar-admin-environment", environment)
  if (!response.ok) {
    const event = JSON.stringify({
      level: response.status >= 500 ? "error" : "warning",
      message: "admin_backend_response_failed",
      environment,
      method: request.method,
      path: `/admin/api/${path.join("/")}`,
      status: response.status,
      requestId: request.headers.get("x-vercel-id"),
    })
    if (response.status >= 500) console.error(event)
    else console.warn(event)
  }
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
