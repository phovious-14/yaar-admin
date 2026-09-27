// API client for Yaar Admin Panel

import {
  assertSupplierEditorContract,
  type SupplierEditorContract,
} from "@/lib/supplier-editor-contract"

export interface Inquiry {
  id: string
  short_code: string
  buyer_name: string
  buyer_phone: string
  product_category: string
  product_name: string
  quantity: number
  location: string
  status: string
  urgency: string
  created_at: string
  quotes_received: number
}

export interface InquiryDetail {
  inquiry: {
    id: string
    short_code: string
    raw_message: string
    structured_json: Record<string, any>
    status: string
    missing_fields: string[]
    location: string
    urgency: string
    expires_at: string
    created_at: string
    metadata_json: Record<string, any>
  }
  buyer: {
    id: string
    business_name: string
    location: string
    industry_type: string
    name: string
    phone: string
  }
  routed_suppliers: Array<{
    route_id: string
    supplier_id: string
    shop_name: string
    phone: string
    status: string
    sent_at: string | null
    replied_at: string | null
    retry_count: number
    last_error: string | null
    delivery_status: string | null
    delivery_attempts: number
    score?: number | null
    reasons?: string[]
    catalog_product_id?: string | null
    offering_schema_version?: number | null
    matched_fields?: string[]
    matched_variant_id?: string | null
    matched_attributes?: Record<string, string[]>
  }>
  quotes: Array<{
    quote_id: string
    supplier_id: string
    supplier_name: string
    raw_reply: string
    price: number | null
    currency: string
    unit: string
    availability: string
    delivery_time: string
    minimum_order_qty: number
    notes: string | null
    created_at: string
    parse_status: string
  }>
  message_logs: Array<{
    id: string
    direction: string
    phone: string
    role: string
    message_type: string
    text: string
    processed: boolean
    provider_status: string | null
    created_at: string
  }>
}

export interface Buyer {
  id: string
  business_name: string
  location: string
  industry_type: string
  contact_name: string
  phone: string
  is_active: boolean
  created_at: string
  inquiries_count: number
}

export interface Supplier {
  id: string
  shop_name: string
  phone: string
  location: string
  categories: string[]
  products: string[]
  product_ids?: string[]
  product_keys?: string[]
  materials: string[]
  response_score: number
  quote_quality_score: number
  is_active: boolean
  delivery_available: boolean
  verification_status: string
  onboarding_status?: string
  business_type?: string | null
  gps?: {
    latitude: number
    longitude: number
  } | null
  service_radius_km?: number
  can_remove?: boolean
  place?: SupplierPlace | null
}

export interface SupplierPlace {
  id?: string | null
  provider: string
  provider_place_id?: string | null
  source_url?: string | null
  maps_url?: string | null
  display_name?: string | null
  formatted_address?: string | null
  area?: string | null
  city?: string | null
  state?: string | null
  postal_code?: string | null
  country_code?: string | null
  latitude: number
  longitude: number
  service_radius_km?: number
  resolved_by?: "places_api" | "url_coordinates"
}

export interface SupplierDiscoveryResult {
  place_id: string
  supplier_name: string
  phone_number: string | null
  formatted_address: string | null
  location_link: string | null
  latitude: number
  longitude: number
  distance_km: number
  business_status: string | null
}

export interface SupplierDiscoveryResponse {
  items: SupplierDiscoveryResult[]
  count: number
  phone_count: number
  provider: "google_places"
  temporary: true
  export_policy: "place_ids_only"
}

export interface SupplierOnboardingOptions {
  contract: SupplierEditorContract
  environment: "local" | "staging" | "production"
  test_numbers_available: boolean
  test_numbers: Array<{
    id: string
    country_code: string
    national_number: string
    phone_e164: string
    label: string | null
    routing_state: "staging" | "quarantined"
    expires_at: string | null
    selectable: boolean
  }>
  business_types: Array<{
    id: string
    label: string
  }>
  product_groups: Array<{
    id: string
    label: string
    products: Array<{
      id: string
      name: string
      aliases: string[]
      product_key: string
      product_specification_id: string | null
      schema_status: "published" | "draft" | "archived" | "missing"
      schema_ready: boolean
      supplier_fields: Array<{
        key: string
        label: string
        input_type: "text" | "number" | "single_select" | "multi_select"
        unit_type: string | null
        options: string[]
      }>
    }>
  }>
}

export interface CreateSupplierPayload {
  phone: string
  shop_name: string
  contact_name?: string | null
  location?: string | null
  gps?: {
    latitude: number
    longitude: number
    accuracy?: number
  } | null
  service_radius_km: number
  place?: SupplierPlace | null
  business_type?: string | null
  gstin?: string | null
  product_ids: string[]
  product_capabilities: Record<string, Record<string, string[]>>
  product_variants: Record<string, Array<{
    attributes: Record<string, string[]>
    availability_status: "in_stock" | "available_on_request" | "out_of_stock"
    stock_quantity?: number | null
    stock_unit?: string | null
    source?: string | null
    notes?: string | null
  }>>
  custom_products: string[]
  delivery_available: boolean
  cities_served: string[]
  notes?: string | null
  action: "save_draft" | "activate"
  onboarding_step: number
}

export interface ProductSpecificationField {
  id?: string
  key: string
  label: string
  question: string
  requirement_level: "required" | "conditional" | "optional"
  display_order: number
  input_type: "text" | "number" | "single_select" | "multi_select"
  unit_type: string | null
  options: string[]
  aliases: Record<string, string>
  validation: Record<string, unknown>
  condition: Record<string, unknown>
  allow_custom: boolean
  allow_unknown: boolean
  asked_from: "buyer" | "supplier" | "both"
  is_active: boolean
}

export interface ProductSpecificationSummary {
  id: string
  category_key: string
  product_key: string
  product_name: string
  aliases: string[]
  status: "draft" | "published" | "archived"
  published_version: number
  draft_version: number | null
  published_at: string | null
  required_field_count: number
  updated_at: string
  supplier_offering_count: number
  inquiry_reference_count: number
  can_delete: boolean
}

export interface ProductSpecificationDetail extends Omit<ProductSpecificationSummary, "required_field_count"> {
  versions: Array<{
    id: string
    version_number: number
    status: "draft" | "published" | "archived"
    product_name: string
    aliases: string[]
    source_summary: string | null
    published_at: string | null
    published_by: string | null
    fields: ProductSpecificationField[]
  }>
  resources: Array<{
    id: string
    source_type: string
    file_name: string | null
    mime_type: string | null
    source_url: string | null
    parse_status: string
    parse_error: string | null
    created_at: string
  }>
}

export interface ProductSchemaReleaseAssessment {
  ready: boolean
  state: "current" | "missing" | "changed"
  candidate_status: "candidate" | "activated" | null
  candidate_id: string | null
  product_key: string
  product_name: string
  source_version: number
  source_schema_sha256: string
  production_version: number | null
  production_schema_sha256: string | null
  changes: {
    added_fields: string[]
    removed_fields: string[]
    changed_fields: string[]
  }
  supplier_impact: {
    active_offerings: number
    offerings_needing_review: number
  }
  blockers: Array<{ key: string; message: string }>
  warnings: Array<{ key: string; message: string }>
}

export interface WhatsAppRoutingRule {
  id: string
  country_code: string
  national_number: string
  phone_e164: string
  target_environment: "staging" | "production"
  label: string | null
  notes: string | null
  enabled: boolean
  expired: boolean
  expires_soon: boolean
  effective: boolean
  routing_state: "staging" | "quarantined" | "production"
  expires_at: string | null
  released_at: string | null
  released_by: string | null
  release_notes: string | null
  status_forward_until: string | null
  staging_cleanup_pending: boolean
  staging_identity: {
    type: "supplier" | "buyer" | "both" | "registered" | "unregistered" | "unavailable"
    user_id: string | null
    user_role: string | null
    user_active: boolean | null
    display_name: string | null
    buyer_id: string | null
    supplier_id: string | null
    supplier_shop_name: string | null
    supplier_active: boolean | null
    can_preview_supplier_release: boolean
    supplier_release_block_reason: string | null
    can_preview_buyer_release: boolean
    buyer_release_block_reason: string | null
    can_release_test_identity: boolean
  }
  created_at: string | null
  updated_at: string | null
}

export interface WhatsAppRoutingSettings {
  source_environment: "production"
  target_environment: "staging"
  staging_webhook_configured: boolean
  identity_directory_available: boolean
  cache_ttl_seconds: number
  active_count: number
  quarantined_count: number
  expiring_soon_count: number
  items: WhatsAppRoutingRule[]
}

export interface BuyerPromotionPreview {
  source_revision: string
  ready: boolean
  checks: Array<{ key: string; label: string; ok: boolean; detail: string }>
  conflicts: Array<{ key: string; message: string }>
  profile: {
    phone_e164: string
    display_name: string | null
    business_name: string | null
    location: string | null
    industry_type: string | null
    consent_recorded: boolean
  }
  transfer_scope: string[]
  excluded_scope: string[]
}

export interface TestRollbackPreview {
  source_revision: string
  ready: boolean
  mode: "promoted_supplier" | "promoted_buyer" | "route_only"
  checks: Array<{ key: string; label: string; ok: boolean; detail: string }>
  profile: {
    phone_e164: string
    identity_type: "supplier" | "buyer" | "registered" | "unregistered"
    source_identity_id: string | null
    display_name: string | null
    supplier_shop_name: string | null
    currently_active: boolean
  }
  consequences: string[]
}

export interface SupplierPromotionPreview {
  promotion_id: string
  status: "ready" | "blocked" | "completed"
  source_revision: string
  ready: boolean
  checks: Array<{ key: string; label: string; ok: boolean; detail: string }>
  conflicts: Array<{ key: string; message: string }>
  warnings: Array<{ key: string; message: string }>
  profile: {
    shop_name: string | null
    phone_e164: string
    location: string | null
    maps_url: string | null
    service_radius_km: number | null
    product_count: number
    capability_count: number
    products: Array<string | null>
    product_releases: Array<{
      catalog_product_id: string
      product_key: string
      product_name: string
      schema_version: number
      schema_release_sha256: string | null
      state: "ready" | "needs_candidate" | "needs_activation" | "invalid"
      messages: string[]
      ready: boolean
    }>
  }
  schema_actions: {
    needs_candidate: boolean
    needs_activation: boolean
  }
}

export interface SupplierReleaseSchemaPushResult {
  status: string
  release_count: number
  releases: Array<{
    release_id: string
    product_key: string
    product_name: string
    source_version: number
    production_version: number | null
    source_schema_sha256: string
    status: "candidate" | "activated" | "already_activated" | "already_current"
  }>
  remaining_conflicts: Array<{ key: string; message: string }>
  promotion: SupplierPromotionPreview | null
}

export interface SupplierDetail {
  contract: SupplierEditorContract
  supplier: {
    id: string
    shop_name: string
    contact_name: string
    phone: string
    location: string
    categories: string[]
    products: string[]
    product_ids: string[]
    product_keys: string[]
    materials: string[]
    minimum_order_qty: number | null
    delivery_available: boolean
    cities_served: string[]
    response_score: number
    quote_quality_score: number
    is_active: boolean
    notes: string | null
    metadata_json: Record<string, any>
    place?: SupplierPlace | null
  }
  offerings: SupplierProductOffering[]
  inquiry_history: Array<{
    route_id: string
    inquiry_id: string
    short_code: string
    status: string
    sent_at: string
    replied_at: string | null
    retry_count: number
    product_name: string
  }>
  quote_history: Array<{
    quote_id: string
    inquiry_id: string
    short_code: string
    raw_reply: string
    price: number | null
    currency: string
    unit: string
    availability: string
    delivery_time: string
    created_at: string
  }>
}

export interface SupplierProductOffering {
  id: string | null
  catalog_product_id: string
  product_name: string
  product_key: string
  product_specification_id: string | null
  schema_version: number | null
  schema_release_sha256: string | null
  schema_ready: boolean
  schema_status: "draft" | "published" | "archived" | "missing"
  capabilities: Record<string, string[]>
  variants: SupplierCapabilityVariant[]
  is_active: boolean
  notes: string | null
  fields: Array<{
    key: string
    label: string
    input_type: "text" | "number" | "single_select" | "multi_select"
    unit_type: string | null
    options: string[]
  }>
}

export interface SupplierCapabilityVariant {
  id: string
  supplier_product_offering_id?: string
  catalog_product_id?: string | null
  product_key: string
  schema_version: number | null
  schema_release_sha256: string | null
  canonical_key?: string
  attributes: Record<string, string[]>
  availability_status: "in_stock" | "available_on_request" | "out_of_stock"
  stock_quantity: number | null
  stock_unit: string | null
  stock_verified_at?: string | null
  source?: string
  is_active: boolean
  notes: string | null
}

export interface Quote {
  id: string
  inquiry_id: string
  short_code: string
  supplier_id: string
  supplier_name: string
  raw_reply: string
  price: number | null
  currency: string
  unit: string
  availability: string
  delivery_time: string
  created_at: string
  parse_status: string
}

export interface MessageLog {
  id: string
  whatsapp_message_id: string | null
  phone: string
  direction: string
  role: string
  message_type: string
  text: string
  processed: boolean
  provider_status: string | null
  inquiry_id: string | null
  created_at: string
}

export interface SupportRequest {
  id: string
  phone: string
  role: string
  message: string
  category: string
  channel: "app"
  status: "open" | "in_progress" | "waiting_for_user" | "resolved"
  processed: boolean
  admin_response: string | null
  assigned_to: string | null
  responded_at: string | null
  resolved_at: string | null
  user_id: string | null
  created_at: string
  messages: Array<{
    id: string
    sender: "user" | "admin"
    message: string
    created_at: string | null
  }>
}

export interface HumanReviewInquiry {
  id: string
  short_code: string
  buyer_name: string
  buyer_phone: string
  raw_message: string
  structured_json: Record<string, any>
  missing_fields: string[]
  reason: string
  created_at: string
}

export interface DashboardMetrics {
  total_inquiries: number
  open_inquiries: number
  inquiries_waiting_for_supplier_replies: number
  quotes_received_today: number
  suppliers_onboarded: number
  buyer_inquiries_today: number
  average_supplier_response_time: string
  inquiries_needing_human_review: number
  pending_supplier_registrations: number
  total_buyers: number
  routed_inquiries: number
  inquiries_with_quotes: number
  completed_inquiries: number
  total_current_quotes: number
  routing_yield_percent: number
  quote_response_percent: number
}

export interface SupplierNetwork {
  summary: {
    total_suppliers: number
    mapped_suppliers: number
    unmapped_suppliers: number
    active_mapped_suppliers: number
    inactive_mapped_suppliers: number
    average_radius_km: number
  }
  suppliers: Array<{
    id: string
    shop_name: string
    is_active: boolean
    verification_status: string
    product_count: number
    delivery_available: boolean
    response_score: number
    place: SupplierPlace
    products?: Array<{
      id: string
      name: string
      product_key: string
      variant_count: number
      in_stock_variant_count: number
    }>
  }>
  refreshed_at: string
}

export interface CreditTransaction {
  id: string
  supplier_id: string
  shop_name: string
  phone: string
  transaction_type: "purchase" | "deduction" | "refund" | "admin_adjustment"
  amount: number
  balance_after: number
  description: string
  metadata: Record<string, any> | null
  created_at: string
  inquiry: {
    id: string
    short_code: string
    product_name: string
  } | null
}

export interface CreditStats {
  total_purchased: number
  total_revenue: number
  total_spent: number
  total_outstanding_balance: number
}

export interface WaitlistContact {
  id: string
  name: string | null
  email: string
  city: string | null
  role: string
  position: number | null
  email_consent: boolean
  email_status: string
  created_at: string
}

export interface EmailCampaign {
  id: string
  name: string
  subject: string
  preview_text: string | null
  headline: string
  body_text: string
  cta_label: string | null
  cta_url: string | null
  design_json: Record<string, unknown> | null
  html_body: string | null
  plain_text: string | null
  status: string
  recipient_count: number
  status_counts: Record<string, number>
  test_sent_at: string | null
  launched_at: string | null
  created_at: string
}

// Global fetch wrapper with credentials automatically included
function getCookie(name: string): string | undefined {
  if (typeof document === "undefined") return undefined;
  const prefix = `${encodeURIComponent(name)}=`;
  return document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith(prefix))
    ?.slice(prefix.length);
}

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const absoluteUrl = path.startsWith("/") ? path : `/${path}`;
  const method = (options.method ?? "GET").toUpperCase();
  const csrfToken = !["GET", "HEAD", "OPTIONS"].includes(method)
    ? getCookie("admin_csrf")
    : undefined;
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  const response = await fetch(absoluteUrl, {
    ...options,
    headers: {
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...(csrfToken ? { "X-CSRF-Token": decodeURIComponent(csrfToken) } : {}),
      ...options.headers,
    },
    credentials: "include", // Essential to send admin_session cookie
  });

  if (!response.ok) {
    if (response.status === 401 && !path.includes("check-auth") && !path.includes("login")) {
      // If we get an unauthorized status, trigger a redirect to login
      if (typeof window !== "undefined") {
        window.location.href = "/login";
      }
    }
    const errorText = await response.text();
    let errorMessage = "API error";
    try {
      const errJson = JSON.parse(errorText);
      errorMessage = errJson.detail || errorMessage;
    } catch {
      errorMessage = errorText || errorMessage;
    }
    throw new Error(errorMessage);
  }

  return response.json() as Promise<T>;
}

let supplierEditorContractRequest: Promise<SupplierEditorContract> | null = null

async function requireSupplierEditorContract(): Promise<SupplierEditorContract> {
  supplierEditorContractRequest ??= apiRequest<SupplierEditorContract>("/admin/api/contracts/supplier-editor")
    .then((contract) => {
      assertSupplierEditorContract(contract)
      return contract
    })
    .catch((error) => {
      supplierEditorContractRequest = null
      throw error
    })
  return supplierEditorContractRequest
}

export const api = {
  // Auth
  async login(payload: Record<string, any>): Promise<{ status: string }> {
    return apiRequest<{ status: string }>("/admin/api/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async logout(): Promise<{ status: string }> {
    return apiRequest<{ status: string }>("/admin/api/logout", {
      method: "POST",
    });
  },

  async checkAuth(): Promise<{ authenticated: boolean }> {
    return apiRequest<{ authenticated: boolean }>("/admin/api/check-auth");
  },

  // Dashboard
  async getDashboard(): Promise<DashboardMetrics> {
    return apiRequest<DashboardMetrics>("/admin/api/dashboard");
  },

  async getSupplierNetwork(): Promise<SupplierNetwork> {
    return apiRequest<SupplierNetwork>("/admin/api/supplier-network")
  },

  // Inquiries
  async getInquiries(params?: Record<string, any>): Promise<Inquiry[]> {
    const query = params
      ? "?" + new URLSearchParams(
          Object.entries(params)
            .filter(([_, v]) => v !== undefined && v !== null && v !== "")
            .map(([k, v]) => [k, String(v)])
        ).toString()
      : "";
    return apiRequest<Inquiry[]>(`/admin/api/inquiries${query}`);
  },

  async getInquiryDetail(id: string): Promise<InquiryDetail> {
    return apiRequest<InquiryDetail>(`/admin/api/inquiries/${id}`);
  },

  async updateInquiryFields(id: string, payload: Record<string, any>): Promise<{ status: string; inquiry: any }> {
    return apiRequest<{ status: string; inquiry: any }>(`/admin/api/inquiries/${id}/update-fields`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async routeSuppliers(id: string, supplierIds: string[]): Promise<{ status: string; message: string }> {
    return apiRequest<{ status: string; message: string }>(`/admin/api/inquiries/${id}/route-suppliers`, {
      method: "POST",
      body: JSON.stringify({ supplier_ids: supplierIds }),
    });
  },

  async sendSummary(id: string): Promise<{ status: string; message: string }> {
    return apiRequest<{ status: string; message: string }>(`/admin/api/inquiries/${id}/send-summary`, {
      method: "POST",
    });
  },

  async closeInquiry(id: string): Promise<{ status: string }> {
    return apiRequest<{ status: string }>(`/admin/api/inquiries/${id}/close`, {
      method: "POST",
    });
  },

  async retryParsing(id: string): Promise<{ status: string; inquiry: any }> {
    return apiRequest<{ status: string; inquiry: any }>(`/admin/api/inquiries/${id}/retry-parsing`, {
      method: "POST",
    });
  },

  // Buyers
  async getBuyers(): Promise<Buyer[]> {
    return apiRequest<Buyer[]>("/admin/api/buyers");
  },

  async activateBuyer(id: string): Promise<{ status: string }> {
    return apiRequest<{ status: string }>(`/admin/api/buyers/${id}/activate`, {
      method: "POST",
    });
  },

  async deactivateBuyer(id: string): Promise<{ status: string }> {
    return apiRequest<{ status: string }>(`/admin/api/buyers/${id}/deactivate`, {
      method: "POST",
    });
  },

  // Suppliers
  async getSuppliers(params?: Record<string, any>): Promise<Supplier[]> {
    const query = params
      ? "?" + new URLSearchParams(
          Object.entries(params)
            .filter(([_, v]) => v !== undefined && v !== null && v !== "")
            .map(([k, v]) => [k, String(v)])
        ).toString()
      : "";
    return apiRequest<Supplier[]>(`/admin/api/suppliers${query}`);
  },

  async getSupplierDetail(id: string): Promise<SupplierDetail> {
    const detail = await apiRequest<SupplierDetail>(`/admin/api/suppliers/${id}`)
    assertSupplierEditorContract(detail.contract)
    return detail
  },

  async getSupplierOnboardingOptions(): Promise<SupplierOnboardingOptions> {
    const options = await apiRequest<SupplierOnboardingOptions>("/admin/api/supplier-onboarding/options")
    assertSupplierEditorContract(options.contract)
    return options
  },

  async resolveGoogleMapsPlace(url: string): Promise<SupplierPlace> {
    return apiRequest<SupplierPlace>("/admin/api/places/resolve-google-maps", {
      method: "POST",
      body: JSON.stringify({ url }),
    })
  },

  async discoverSupplierPlaces(payload: {
    latitude: number
    longitude: number
    radius_km: number
    query: string
    max_results?: number
  }): Promise<SupplierDiscoveryResponse> {
    return apiRequest<SupplierDiscoveryResponse>("/admin/api/places/discover-suppliers", {
      method: "POST",
      body: JSON.stringify(payload),
    })
  },

  async createSupplier(payload: CreateSupplierPayload): Promise<{
    status: string
    supplier_id: string
    onboarding_status: string
  }> {
    return apiRequest<{
      status: string
      supplier_id: string
      onboarding_status: string
    }>("/admin/api/suppliers/create", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async updateSupplier(id: string, payload: Record<string, any>): Promise<{ status: string }> {
    return apiRequest<{ status: string }>(`/admin/api/suppliers/${id}/update`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async updateSupplierOfferings(
    id: string,
    offerings: Array<{
      catalog_product_id: string
      capabilities: Record<string, string[]>
      is_active: boolean
      notes: string | null
    }>,
  ): Promise<{ status: string; offerings: SupplierProductOffering[] }> {
    return apiRequest(`/admin/api/suppliers/${id}/offerings`, {
      method: "PUT",
      body: JSON.stringify({ offerings }),
    })
  },

  async updateSupplierCapabilityVariants(
    supplierId: string,
    catalogProductId: string,
    variants: Array<{
      attributes: Record<string, string[]>
      availability_status: SupplierCapabilityVariant["availability_status"]
      stock_quantity?: number | null
      stock_unit?: string | null
      source?: string | null
      notes?: string | null
    }>,
    schemaReleaseSha256?: string | null,
  ): Promise<{ status: string; variants: SupplierCapabilityVariant[] }> {
    return apiRequest(`/admin/api/suppliers/${supplierId}/offerings/${encodeURIComponent(catalogProductId)}/variants`, {
      method: "PUT",
      body: JSON.stringify({ variants, schema_release_sha256: schemaReleaseSha256 || undefined }),
    })
  },

  async approveSupplier(id: string): Promise<{ status: string }> {
    return apiRequest<{ status: string }>(`/admin/api/suppliers/${id}/approve`, {
      method: "POST",
    });
  },

  async activateSupplier(id: string): Promise<{ status: string }> {
    return apiRequest<{ status: string }>(`/admin/api/suppliers/${id}/activate`, {
      method: "POST",
    });
  },

  async deactivateSupplier(id: string): Promise<{ status: string }> {
    return apiRequest<{ status: string }>(`/admin/api/suppliers/${id}/deactivate`, {
      method: "POST",
    });
  },

  async removeSupplier(id: string): Promise<{ status: string; supplier_id: string; requires_onboarding: boolean }> {
    return apiRequest<{ status: string; supplier_id: string; requires_onboarding: boolean }>(`/admin/api/suppliers/${id}`, {
      method: "DELETE",
    });
  },

  async getProductSpecifications(): Promise<ProductSpecificationSummary[]> {
    await requireSupplierEditorContract()
    return apiRequest<ProductSpecificationSummary[]>("/admin/api/product-specifications")
  },

  async getProductSpecification(id: string): Promise<ProductSpecificationDetail> {
    return apiRequest<ProductSpecificationDetail>(`/admin/api/product-specifications/${id}`)
  },

  async saveProductSpecificationDraft(payload: {
    category_key: "fasteners"
    product_key: string
    product_name: string
    aliases: string[]
    fields: ProductSpecificationField[]
    source_summary?: string | null
  }, id?: string): Promise<{ status: string; id: string; draft_version: number }> {
    return apiRequest(id ? `/admin/api/product-specifications/${id}/draft` : "/admin/api/product-specifications", {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(payload),
    })
  },

  async publishProductSpecification(id: string): Promise<{ status: string; template: Record<string, unknown> }> {
    return apiRequest(`/admin/api/product-specifications/${id}/publish`, { method: "POST" })
  },

  async previewProductSchemaProductionRelease(id: string): Promise<ProductSchemaReleaseAssessment> {
    return apiRequest(`/admin/api/product-specifications/${id}/production/preview`, {
      method: "POST",
    })
  },

  async pushProductSchemaToProduction(id: string): Promise<{
    status: "candidate" | "already_activated"
    release_id: string
    product_key: string
    source_version: number
    source_schema_sha256: string
    production_version: number | null
    assessment: ProductSchemaReleaseAssessment
  }> {
    return apiRequest(`/admin/api/product-specifications/${id}/production/push`, {
      method: "POST",
      body: JSON.stringify({ confirm_tested: true }),
    })
  },

  async activateProductSchemaInProduction(id: string): Promise<{
    status: "activated"
    release_id: string
    product_key: string
    source_version: number
    source_schema_sha256: string
    production_version: number
    assessment: ProductSchemaReleaseAssessment
  }> {
    return apiRequest(`/admin/api/product-specifications/${id}/production/activate`, {
      method: "POST",
      body: JSON.stringify({ confirm_tested: true }),
    })
  },

  async archiveProductSpecification(id: string): Promise<{ status: string; product_status: string }> {
    return apiRequest(`/admin/api/product-specifications/${id}/archive`, { method: "POST" })
  },

  async restoreProductSpecification(id: string): Promise<{ status: string; product_status: string }> {
    return apiRequest(`/admin/api/product-specifications/${id}/restore`, { method: "POST" })
  },

  async deleteProductSpecification(id: string): Promise<{ status: string }> {
    return apiRequest(`/admin/api/product-specifications/${id}`, { method: "DELETE" })
  },

  async previewProductSpecification(id: string, answers: Record<string, unknown>): Promise<{
    template: Record<string, unknown>
    plan: { missing_fields: string[]; next_label: string | null; question: string | null; ready: boolean }
    prompt: Record<string, unknown> | null
  }> {
    return apiRequest(`/admin/api/product-specifications/${id}/preview`, {
      method: "POST",
      body: JSON.stringify({ answers }),
    })
  },

  async seedFastenerSpecificationDrafts(): Promise<{ status: string; count: number }> {
    return apiRequest("/admin/api/product-specifications/seed-fasteners", { method: "POST" })
  },

  async uploadProductSpecificationResource(file: File, productSpecificationId?: string): Promise<{
    status: string
    resource: { id: string; file_name: string; parse_status: string }
  }> {
    const form = new FormData()
    form.append("file", file)
    if (productSpecificationId) form.append("product_specification_id", productSpecificationId)
    return apiRequest("/admin/api/product-specifications/resources", { method: "POST", body: form })
  },

  async importProductSpecificationResource(resourceId: string): Promise<{ status: string; count: number }> {
    return apiRequest(`/admin/api/product-specifications/resources/${resourceId}/import`, { method: "POST" })
  },

  async generateProductSpecificationFromResource(resourceId: string, payload: {
    product_key: string
    product_name: string
    aliases: string[]
  }): Promise<{ status: string; id: string; draft_version: number }> {
    return apiRequest(`/admin/api/product-specifications/resources/${resourceId}/generate-draft`, {
      method: "POST",
      body: JSON.stringify(payload),
    })
  },

  // Quotes
  async getQuotes(): Promise<Quote[]> {
    return apiRequest<Quote[]>("/admin/api/quotes");
  },

  async updateQuote(id: string, payload: Record<string, any>): Promise<{ status: string }> {
    return apiRequest<{ status: string }>(`/admin/api/quotes/${id}/update`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async askQuoteClarification(id: string, message: string): Promise<{ status: string; message: string }> {
    return apiRequest<{ status: string; message: string }>(`/admin/api/quotes/${id}/ask-clarification`, {
      method: "POST",
      body: JSON.stringify({ message }),
    });
  },

  // Message Logs
  async getMessages(params?: Record<string, any>): Promise<MessageLog[]> {
    const query = params
      ? "?" + new URLSearchParams(
          Object.entries(params)
            .filter(([_, v]) => v !== undefined && v !== null && v !== "")
            .map(([k, v]) => [k, String(v)])
        ).toString()
      : "";
    return apiRequest<MessageLog[]>(`/admin/api/messages${query}`);
  },

  async getSupportRequests(processed?: boolean): Promise<SupportRequest[]> {
    const query = processed === undefined ? "" : `?processed=${processed}`;
    return apiRequest<SupportRequest[]>(`/admin/api/support-requests${query}`);
  },

  async resolveSupportRequest(id: string): Promise<{ status: string; id: string; processed: boolean }> {
    return apiRequest<{ status: string; id: string; processed: boolean }>(`/admin/api/support-requests/${id}/resolve`, {
      method: "POST",
    });
  },

  async respondToSupportRequest(id: string, response: string, resolve = false): Promise<{ status: string; id: string; request_status: string }> {
    return apiRequest<{ status: string; id: string; request_status: string }>(`/admin/api/support-requests/${id}/respond`, {
      method: "POST",
      body: JSON.stringify({ response, resolve }),
    });
  },

  // Human Review
  async getHumanReview(): Promise<HumanReviewInquiry[]> {
    return apiRequest<HumanReviewInquiry[]>("/admin/api/human-review");
  },

  // Settings
  async getCreditSystemSetting(): Promise<{ enabled: boolean }> {
    return apiRequest<{ enabled: boolean }>("/admin/api/settings/credit-system");
  },

  async updateCreditSystemSetting(enabled: boolean): Promise<{ status: string; enabled: boolean }> {
    return apiRequest<{ status: string; enabled: boolean }>("/admin/api/settings/credit-system", {
      method: "POST",
      body: JSON.stringify({ enabled }),
    });
  },

  async getWhatsAppRoutingSettings(): Promise<WhatsAppRoutingSettings> {
    return apiRequest<WhatsAppRoutingSettings>("/admin/api/settings/whatsapp-routing")
  },

  async addWhatsAppRoutingNumber(payload: {
    country_code: string
    national_number: string
    label?: string
    notes?: string
    expires_at?: string | null
    confirm_staging_identity: boolean
  }): Promise<{ status: string; rule: WhatsAppRoutingRule }> {
    return apiRequest<{ status: string; rule: WhatsAppRoutingRule }>("/admin/api/settings/whatsapp-routing/numbers", {
      method: "POST",
      body: JSON.stringify(payload),
    })
  },

  async addWhatsAppRoutingNumbersBulk(payload: {
    country_code: string
    numbers: string[]
    label?: string
    expires_at?: string | null
    confirm_staging_identity: boolean
  }): Promise<{ count: number; items: Array<{ status: string; rule: WhatsAppRoutingRule }> }> {
    return apiRequest<{ count: number; items: Array<{ status: string; rule: WhatsAppRoutingRule }> }>("/admin/api/settings/whatsapp-routing/bulk", {
      method: "POST",
      body: JSON.stringify(payload),
    })
  },

  async updateWhatsAppRoutingNumber(id: string, payload: {
    label?: string | null
    notes?: string | null
    enabled?: boolean
    expires_at?: string | null
    clear_expiry?: boolean
  }): Promise<{ status: string; rule: WhatsAppRoutingRule }> {
    return apiRequest<{ status: string; rule: WhatsAppRoutingRule }>(`/admin/api/settings/whatsapp-routing/numbers/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    })
  },

  async removeWhatsAppRoutingNumber(id: string): Promise<{ status: string; id: string }> {
    return apiRequest<{ status: string; id: string }>(`/admin/api/settings/whatsapp-routing/numbers/${id}`, {
      method: "DELETE",
    })
  },

  async previewWhatsAppSupplierPromotion(id: string): Promise<SupplierPromotionPreview> {
    return apiRequest<SupplierPromotionPreview>(`/admin/api/settings/whatsapp-routing/numbers/${id}/release/preview`, {
      method: "POST",
    })
  },

  async previewWhatsAppBuyerPromotion(id: string): Promise<BuyerPromotionPreview> {
    return apiRequest<BuyerPromotionPreview>(`/admin/api/settings/whatsapp-routing/numbers/${id}/release/buyer/preview`, {
      method: "POST",
    })
  },

  async releaseWhatsAppBuyer(id: string, payload: {
    source_revision: string
    confirm_profile_transfer: boolean
    notes?: string
  }): Promise<{ status: string; rule: WhatsAppRoutingRule; buyer_id: string; staging_acknowledged: boolean }> {
    return apiRequest<{ status: string; rule: WhatsAppRoutingRule; buyer_id: string; staging_acknowledged: boolean }>(`/admin/api/settings/whatsapp-routing/numbers/${id}/release/buyer/confirm`, {
      method: "POST",
      body: JSON.stringify(payload),
    })
  },

  async releaseWhatsAppTestIdentity(id: string, payload: {
    confirm_release: boolean
    notes?: string
  }): Promise<{ status: string; rule: WhatsAppRoutingRule }> {
    return apiRequest<{ status: string; rule: WhatsAppRoutingRule }>(`/admin/api/settings/whatsapp-routing/numbers/${id}/release/identity`, {
      method: "POST",
      body: JSON.stringify(payload),
    })
  },

  async previewWhatsAppTestRollback(id: string): Promise<TestRollbackPreview> {
    return apiRequest<TestRollbackPreview>(`/admin/api/settings/whatsapp-routing/numbers/${id}/rollback/preview`, {
      method: "POST",
    })
  },

  async rollbackWhatsAppTestToStaging(id: string, payload: {
    source_revision: string
    confirm_rollback: boolean
    expires_in_days?: number
    notes?: string
  }): Promise<{ status: string; mode: TestRollbackPreview["mode"]; rule: WhatsAppRoutingRule }> {
    return apiRequest<{ status: string; mode: TestRollbackPreview["mode"]; rule: WhatsAppRoutingRule }>(`/admin/api/settings/whatsapp-routing/numbers/${id}/rollback/confirm`, {
      method: "POST",
      body: JSON.stringify(payload),
    })
  },

  async pushWhatsAppSupplierReleaseSchemas(id: string, payload: {
    confirm_tested: boolean
    notes?: string
  }): Promise<SupplierReleaseSchemaPushResult> {
    return apiRequest<SupplierReleaseSchemaPushResult>(`/admin/api/settings/whatsapp-routing/numbers/${id}/release/schemas`, {
      method: "POST",
      body: JSON.stringify(payload),
    })
  },

  async activateWhatsAppSupplierReleaseSchemas(id: string, payload: {
    confirm_tested: boolean
    notes?: string
  }): Promise<SupplierReleaseSchemaPushResult> {
    return apiRequest<SupplierReleaseSchemaPushResult>(`/admin/api/settings/whatsapp-routing/numbers/${id}/release/schemas/activate`, {
      method: "POST",
      body: JSON.stringify(payload),
    })
  },

  async releaseWhatsAppRoutingNumber(id: string, payload: {
    promotion_id: string
    confirm_profile_transfer: boolean
    notes?: string
  }): Promise<{ status: string; rule: WhatsAppRoutingRule; promotion_id: string; staging_acknowledged: boolean }> {
    return apiRequest<{ status: string; rule: WhatsAppRoutingRule; promotion_id: string; staging_acknowledged: boolean }>(`/admin/api/settings/whatsapp-routing/numbers/${id}/release/confirm`, {
      method: "POST",
      body: JSON.stringify(payload),
    })
  },

  async retryWhatsAppSupplierCleanup(id: string): Promise<{ status: string; promotion_id: string }> {
    return apiRequest<{ status: string; promotion_id: string }>(`/admin/api/settings/whatsapp-routing/numbers/${id}/release/cleanup`, {
      method: "POST",
    })
  },

  async checkWhatsAppRoutingNumber(countryCode: string, nationalNumber: string): Promise<{ phone_e164: string; target_environment: "staging" | "quarantined" | "production" }> {
    return apiRequest<{ phone_e164: string; target_environment: "staging" | "quarantined" | "production" }>("/admin/api/settings/whatsapp-routing/check", {
      method: "POST",
      body: JSON.stringify({ country_code: countryCode, national_number: nationalNumber }),
    })
  },

  // Credits Analytics
  async getCreditTransactions(): Promise<CreditTransaction[]> {
    return apiRequest<CreditTransaction[]>("/admin/api/credits/transactions");
  },

  async getCreditStats(): Promise<CreditStats> {
    return apiRequest<CreditStats>("/admin/api/credits/stats");
  },

  // Production waitlist email campaigns
  async getWaitlistContacts(params?: { q?: string; status?: string }): Promise<{ total: number; items: WaitlistContact[] }> {
    const query = new URLSearchParams({ limit: "500" })
    if (params?.q) query.set("q", params.q)
    if (params?.status) query.set("status", params.status)
    return apiRequest<{ total: number; items: WaitlistContact[] }>(`/admin/api/email/contacts?${query}`)
  },

  async getEmailCampaigns(): Promise<EmailCampaign[]> {
    return apiRequest<EmailCampaign[]>("/admin/api/email/campaigns")
  },

  async createEmailCampaign(payload: {
    name: string
    subject: string
    preview_text?: string
    headline: string
    body_text: string
    cta_label?: string
    cta_url?: string
    design_json?: Record<string, unknown>
    html_body?: string
    plain_text?: string
  }): Promise<EmailCampaign> {
    return apiRequest<EmailCampaign>("/admin/api/email/campaigns", {
      method: "POST",
      body: JSON.stringify(payload),
    })
  },

  async updateEmailCampaign(id: string, payload: {
    name: string
    subject: string
    preview_text?: string
    headline: string
    body_text: string
    design_json?: Record<string, unknown>
    html_body?: string
    plain_text?: string
  }): Promise<EmailCampaign> {
    return apiRequest<EmailCampaign>(`/admin/api/email/campaigns/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    })
  },

  async testEmailCampaign(id: string, email: string): Promise<{ status: string }> {
    return apiRequest<{ status: string }>(`/admin/api/email/campaigns/${id}/test`, {
      method: "POST",
      body: JSON.stringify({ email }),
    })
  },

  async launchEmailCampaign(id: string, contactIds: string[]): Promise<{
    status: string
    recipient_count: number
    enqueue_failures: number
  }> {
    return apiRequest<{
      status: string
      recipient_count: number
      enqueue_failures: number
    }>(`/admin/api/email/campaigns/${id}/launch`, {
      method: "POST",
      body: JSON.stringify({ confirmation: "SEND", contact_ids: contactIds }),
    })
  },

  async retryEmailCampaign(id: string): Promise<{
    status: string
    recipient_count: number
    enqueue_failures: number
  }> {
    return apiRequest(`/admin/api/email/campaigns/${id}/retry`, {
      method: "POST",
    })
  },
}
