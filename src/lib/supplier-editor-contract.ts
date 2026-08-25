export const SUPPLIER_EDITOR_CONTRACT_NAME = "admin_supplier_editor"
export const SUPPLIER_EDITOR_CONTRACT_VERSION = 1
export const SUPPLIER_EDITOR_REQUIRED_FEATURES = [
  "catalog_product_ids",
  "supplier_product_capabilities",
  "supplier_draft_resume",
  "product_specification_versions",
  "atomic_supplier_profile_save",
] as const

export interface SupplierEditorContract {
  name: string
  version: number
  environment: string
  features: string[]
}

type ProductOption = {
  id: string
  schema_ready: boolean
}

type ProductOptions = {
  product_groups: Array<{ products: ProductOption[] }>
}

type SupplierProductDetail = {
  supplier: { product_ids?: string[] }
  offerings: Array<{
    catalog_product_id: string
    capabilities?: Record<string, unknown>
    is_active: boolean
  }>
}

export class SupplierEditorCompatibilityError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "SupplierEditorCompatibilityError"
  }
}

export function assertSupplierEditorContract(value: unknown): asserts value is SupplierEditorContract {
  const contract = value as Partial<SupplierEditorContract> | null
  if (!contract || contract.name !== SUPPLIER_EDITOR_CONTRACT_NAME) {
    throw new SupplierEditorCompatibilityError("The selected backend does not expose the Yaar supplier editor contract.")
  }
  if (!Number.isInteger(contract.version) || Number(contract.version) < SUPPLIER_EDITOR_CONTRACT_VERSION) {
    throw new SupplierEditorCompatibilityError(
      `The selected backend supplier editor contract is v${contract.version ?? "missing"}; v${SUPPLIER_EDITOR_CONTRACT_VERSION} is required. Deploy the backend before the admin.`,
    )
  }
  const features = new Set(Array.isArray(contract.features) ? contract.features : [])
  const missing = SUPPLIER_EDITOR_REQUIRED_FEATURES.filter((feature) => !features.has(feature))
  if (missing.length) {
    throw new SupplierEditorCompatibilityError(`The selected backend is missing supplier editor capability: ${missing[0]}.`)
  }
}

function cleanCapabilities(raw: Record<string, unknown> | undefined): Record<string, string[]> {
  return Object.fromEntries(
    Object.entries(raw || {}).flatMap(([key, rawValues]) => {
      const values = (Array.isArray(rawValues) ? rawValues : [rawValues])
        .map((value) => String(value).trim())
        .filter(Boolean)
      return values.length ? [[key, Array.from(new Set(values))]] : []
    }),
  )
}

export function hydrateSupplierProducts(options: ProductOptions, detail: SupplierProductDetail) {
  const available = new Set(options.product_groups.flatMap((group) => group.products.map((product) => product.id)))
  const storedIds = detail.offerings.length
    ? detail.offerings.filter((offering) => offering.is_active).map((offering) => offering.catalog_product_id)
    : detail.supplier.product_ids || []
  const selectedProductIds = Array.from(new Set(storedIds))
  const unavailable = selectedProductIds.filter((productId) => !available.has(productId))
  if (unavailable.length) {
    throw new SupplierEditorCompatibilityError(
      `This supplier contains catalog product '${unavailable[0]}' that is unavailable in the selected backend. No changes were saved.`,
    )
  }
  return {
    selectedProductIds,
    productCapabilities: Object.fromEntries(
      detail.offerings
        .filter((offering) => selectedProductIds.includes(offering.catalog_product_id))
        .map((offering) => [offering.catalog_product_id, cleanCapabilities(offering.capabilities)]),
    ),
  }
}

export function serializeSupplierProducts(
  options: ProductOptions,
  selectedProductIds: string[],
  productCapabilities: Record<string, Record<string, unknown>>,
) {
  const products = new Map(
    options.product_groups.flatMap((group) => group.products.map((product) => [product.id, product] as const)),
  )
  const productIds = Array.from(new Set(selectedProductIds))
  for (const productId of productIds) {
    const product = products.get(productId)
    if (!product) {
      throw new SupplierEditorCompatibilityError(`Catalog product '${productId}' is unavailable in the selected backend.`)
    }
    if (!product.schema_ready) {
      throw new SupplierEditorCompatibilityError(`Publish the product specification for '${productId}' before activation.`)
    }
  }
  return {
    product_ids: productIds,
    product_capabilities: Object.fromEntries(
      productIds.map((productId) => [productId, cleanCapabilities(productCapabilities[productId])]),
    ),
  }
}
