import {
  assertSupplierEditorContract,
  type SupplierEditorContract,
} from "../src/lib/supplier-editor-contract.ts"
import { pathToFileURL } from "node:url"

const DEFAULT_BACKENDS = {
  staging: "https://yaar-backend-staging-1760994582.asia-south1.run.app",
  production: "https://yaar-backend-1760994582.asia-south1.run.app",
} as const

export async function checkBackendContract(
  environment: keyof typeof DEFAULT_BACKENDS,
  baseUrl: string,
  fetcher: typeof fetch = fetch,
) {
  const url = `${baseUrl.replace(/\/$/, "")}/health/contracts/admin-supplier-editor`
  const response = await fetcher(url, { signal: AbortSignal.timeout(15_000) })
  if (!response.ok) {
    throw new Error(`${environment} backend returned HTTP ${response.status} for ${url}`)
  }
  const contract = await response.json() as SupplierEditorContract
  assertSupplierEditorContract(contract)
  if (contract.environment !== environment) {
    throw new Error(`${environment} URL reports environment '${contract.environment}'`)
  }
  return contract
}

async function main() {
  if (process.env.VERCEL !== "1" && process.env.CHECK_BACKEND_CONTRACT !== "1") {
    console.log("Skipping remote backend contract check outside Vercel")
    return
  }
  const backends = {
    staging: process.env.BACKEND_STAGING_URL || DEFAULT_BACKENDS.staging,
    production: process.env.BACKEND_PRODUCTION_URL || DEFAULT_BACKENDS.production,
  }
  for (const [environment, url] of Object.entries(backends)) {
    const contract = await checkBackendContract(environment as keyof typeof backends, url)
    console.log(`Verified ${environment} ${contract.name} v${contract.version}`)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(`Backend contract check failed: ${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = 1
  })
}
