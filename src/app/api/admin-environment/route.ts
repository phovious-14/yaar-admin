import { NextRequest, NextResponse } from "next/server"

const COOKIE_NAME = "yaar_admin_environment"

export async function GET(request: NextRequest) {
  const environment = request.cookies.get(COOKIE_NAME)?.value === "staging" ? "staging" : "production"
  return NextResponse.json({ environment })
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}))
  const environment = body.environment === "staging" ? "staging" : body.environment === "production" ? "production" : null

  if (!environment) {
    return NextResponse.json({ detail: "Invalid environment" }, { status: 400 })
  }

  const response = NextResponse.json({ environment })
  response.cookies.set({
    name: COOKIE_NAME,
    value: environment,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  })
  for (const name of ["admin_session", "admin_csrf"]) {
    response.cookies.set({
      name,
      value: "",
      httpOnly: name === "admin_session",
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    })
  }
  return response
}
