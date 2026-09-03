import assert from "node:assert/strict"
import test from "node:test"

import {
  SupplierEditorCompatibilityError,
  assertSupplierEditorContract,
  hydrateSupplierProducts,
  serializeSupplierProducts,
} from "../src/lib/supplier-editor-contract.ts"
import { checkBackendContract } from "../scripts/check-backend-contract.ts"

const contract = {
  name: "admin_supplier_editor",
  version: 2,
  environment: "production",
  features: [
    "catalog_product_ids",
    "supplier_product_capabilities",
    "supplier_draft_resume",
    "product_specification_versions",
    "atomic_supplier_profile_save",
    "supplier_capability_variants",
  ],
}

const options = {
  product_groups: [{ products: [{ id: "hex-bolts", schema_ready: true }] }],
}

test("accepts the deployed supplier editor contract", () => {
  assert.doesNotThrow(() => assertSupplierEditorContract(contract))
})

test("rejects an admin deployment ahead of its backend", () => {
  assert.throws(
    () => assertSupplierEditorContract({ ...contract, version: 0 }),
    SupplierEditorCompatibilityError,
  )
})

test("supplier product state round-trips without environment-specific specification ids", () => {
  const hydrated = hydrateSupplierProducts(options, {
    supplier: { product_ids: ["hex-bolts"] },
    offerings: [{
      catalog_product_id: "hex-bolts",
      capabilities: { material: ["SS 304"], retired_finish: ["zinc"] },
      is_active: true,
    }],
  })

  assert.deepEqual(serializeSupplierProducts(options, hydrated.selectedProductIds, hydrated.productCapabilities), {
    product_ids: ["hex-bolts"],
    product_capabilities: {
      "hex-bolts": { material: ["SS 304"], retired_finish: ["zinc"] },
    },
  })
})

test("drops unavailable products from a resumed supplier draft", () => {
  const hydrated = hydrateSupplierProducts(options, {
    supplier: { product_ids: ["removed-product"] },
    offerings: [],
  })

  assert.deepEqual(hydrated.selectedProductIds, [])
  assert.deepEqual(hydrated.unavailableProductIds, ["removed-product"])
})

test("inactive per-supplier offerings stay unselected during draft resume", () => {
  const hydrated = hydrateSupplierProducts(options, {
    supplier: { product_ids: ["hex-bolts"] },
    offerings: [{ catalog_product_id: "hex-bolts", capabilities: {}, is_active: false }],
  })

  assert.deepEqual(hydrated.selectedProductIds, [])
})

test("prebuild gate verifies the backend environment and contract", async () => {
  const fetcher = async () => new Response(JSON.stringify(contract), {
    status: 200,
    headers: { "content-type": "application/json" },
  })

  const result = await checkBackendContract("production", "https://backend.example", fetcher as typeof fetch)

  assert.equal(result.version, 2)
})

test("prebuild gate rejects an environment URL mix-up", async () => {
  const fetcher = async () => new Response(JSON.stringify({ ...contract, environment: "staging" }), {
    status: 200,
    headers: { "content-type": "application/json" },
  })

  await assert.rejects(
    checkBackendContract("production", "https://backend.example", fetcher as typeof fetch),
    /reports environment 'staging'/,
  )
})
