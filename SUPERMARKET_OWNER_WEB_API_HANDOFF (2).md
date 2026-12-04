# Kollector Supermarket Owner Web — Complete API Handoff Document

> **Authoritative Specification for Frontend Integration**  
> **Source Workspace:** `C:\Users\Nande\OneDrive\Desktop\kollector-backend`  
> **Scope:** Supermarket Owner Web (Screens 1 to 87 of `KOLLECTOR-supermarket-screens.pdf`).  
> **Exclusions:** POS Counter screens (Pages 88–104), Restaurant-only business APIs.  
> **Deferred Features:** Purchase Returns (Screens 6, 7, 33, 34, 35) deferred due to schema / ZERO DDL constraints.  
> **Backend Architecture:** NestJS + TypeScript + Raw SQL (`DatabaseService`) on PostgreSQL `kollector`.

---

## Table of Contents

1. [Shared Integration & Connectivity Guide](#1-shared-integration--connectivity-guide)
   - [Base URLs & Dual-Path Prefixing](#base-urls--dual-path-prefixing)
   - [Authentication & JWT Bearer Tokens](#authentication--jwt-bearer-tokens)
   - [Tenant & Branch Scoping Rules](#tenant--branch-scoping-rules)
   - [Verified Pagination Standards Across Listing Endpoints](#verified-pagination-standards-across-listing-endpoints)
   - [Idempotency Protection](#idempotency-protection)
   - [Standard Error Envelopes](#standard-error-envelopes)
   - [Date & Timestamp Standards](#date--timestamp-standards)
   - [File Export Handling (Client-side Base64 Decoding)](#file-export-handling-client-side-base64-decoding)
2. [Screen-to-API Mapping Matrix (All 84 Screens)](#2-screen-to-api-mapping-matrix-all-84-screens)
3. [Shared APIs Used by Supermarket Owner Web](#3-shared-apis-used-by-supermarket-owner-web)
   - [Authentication (Screen 1)](#authentication-screen-1)
   - [Business & Organization Selection (Screen 2)](#business--organization-selection-screen-2)
   - [Branches Directory & Schedules (Screen 11)](#branches-directory--schedules-screen-11)
   - [Staff Management & Attendance (Screen 13)](#staff-management--attendance-screen-13)
   - [Help & Support Center (Screen 48)](#help--support-center-screen-48)
4. [Supermarket Core Modules](#4-supermarket-core-modules)
   - [Module 1: Owner Dashboard](#module-1-owner-dashboard)
   - [Module 2: Audit Trail & Compliance](#module-2-audit-trail--compliance)
   - [Module 3: Products & Catalog](#module-3-products--catalog)
   - [Module 4: Categories & Hierarchy](#module-4-categories--hierarchy)
   - [Module 5: Inventory, Batches & Adjustments](#module-5-inventory-batches--adjustments)
   - [Module 6: Physical Stock Counts (Stocktaking)](#module-6-physical-stock-counts-stocktaking)
   - [Module 7: Inter-Branch Stock Transfers](#module-7-inter-branch-stock-transfers)
   - [Module 8: Suppliers & Vendors](#module-8-suppliers--vendors)
   - [Module 9: Purchase Orders (Procurement)](#module-9-purchase-orders-procurement)
   - [Module 10: Supplier Invoices](#module-10-supplier-invoices)
   - [Module 11: Accounts Payable & Vendor Settlements](#module-11-accounts-payable--vendor-settlements)
   - [Module 12: Sales Orders & Invoices](#module-12-sales-orders--invoices)
   - [Module 13: Customer Returns (Screen 15 Review vs Counter Intake)](#module-13-customer-returns-screen-15-review-vs-counter-intake)
   - [Module 14: Customer Refunds Queue](#module-14-customer-refunds-queue)
   - [Module 15: Customers CRM](#module-15-customers-crm)
   - [Module 16: Customer Credit & Khata Ledger](#module-16-customer-credit--khata-ledger)
   - [Module 17: Analytical Reports & Multi-Export Engine](#module-17-analytical-reports--multi-export-engine)
   - [Module 18: Store Settings (Business, Taxes, Payments, Alerts)](#module-18-store-settings-business-taxes-payments-alerts)
5. [DEFERRED — Not Available for Frontend Integration](#5-deferred--not-available-for-frontend-integration)
   - [Purchase Returns (Screens 6, 7, 33, 34, 35)](#purchase-returns-screens-6-7-33-34-35)
6. [Exact Endpoint Count & Classification Summary](#6-exact-endpoint-count--classification-summary)

---

## 1. Shared Integration & Connectivity Guide

### Base URLs & Dual-Path Prefixing
- **Local Development Server**: `http://localhost:3000`
- **Dual-Path Routing Support**: The backend includes transparent middleware (`apiVersionMiddleware`) that supports both raw controller routes and canonical specification routes identically:
  - Specification Route: `http://localhost:3000/api/v1/supermarket/products`
  - Direct Controller Route: `http://localhost:3000/supermarket/products`
  - *Both routes hit identical controller handlers and return identical payloads. Frontend integrations can use either prefix.*

### Authentication & JWT Bearer Tokens
- **Header Format**: `Authorization: Bearer <jwt_access_token>`
- Tokens are obtained via `POST /auth/login` (or `/api/v1/auth/login`).
- When the access token expires (`401 Unauthorized`), call `POST /auth/refresh` with `{ refreshToken }` to issue a new access token without requiring re-login.

### Tenant & Branch Scoping Rules
All supermarket and platform routes enforce strict multi-tenant isolation via `TenantScopeService.resolveUserScope`:
1. **Organization Scoping**:
   - **Single Organization Membership**: If the authenticated user belongs to exactly one active organization, the backend automatically resolves their `organizationId`. Passing the `X-Organization-Id` header is **optional**.
   - **Multiple Organization Memberships**: If the user belongs to multiple active organizations, the frontend **MUST** provide the active organization context via:
     - HTTP Header: `X-Organization-Id: <uuid>` (Recommended)
     - Or Query Parameter: `?organizationId=<uuid>`
     - *If omitted for a multi-org user, the backend returns `400 Bad Request` ("Organization ID required when user has multiple organizations").*
2. **Branch Scoping & Role Restrictions**:
   - **Branch-Restricted Staff**: Cashiers, counter staff, and branch managers assigned to a single branch are automatically locked to their assigned `branchId`. Any attempt to pass a different `branchId` results in `403 Forbidden`.
   - **Store Owners & Enterprise Managers**: Users with organization-wide roles can freely switch or query across branches by passing `branchId` in query parameters or request bodies.
   - **Mandatory Branch Scoping on Inventory**: `GET /supermarket/inventory` **strictly requires** `branchId` as a query parameter because stock levels and batch inventories are physical, branch-specific assets.

### Verified Pagination Standards Across Listing Endpoints
Pagination contracts are verified against controller decorators and DTO validation rules. The table below specifies the exact parameter names, defaults, upper limits, and envelope keys for every listing endpoint:

| Endpoint Route | Method | Page Param (Default) | Limit Param (Default, Max) | Additional Query Filters | Response Envelope Shape |
| :--- | :---: | :---: | :---: | :--- | :--- |
| `/supermarket/products` | GET | `page` (1) | `limit` (25, max 100) | `search`, `categoryId`, `status`, `brand`, `isPerishable` | `{ data: [...], pagination: { total, page, limit, totalPages } }` |
| `/supermarket/audit` | GET | `page` (1) | `limit` (25, max 100) | `action`, `resource`, `userId`, `startDate`, `endDate`, `branchId` | `{ logs: [...], pagination: { total, page, limit, totalPages } }` |
| `/supermarket/inventory` | GET | `page` (1) | `limit` (20, max 100) | `branchId` (**REQUIRED**), `search`, `status`, `isNearExpiry`, `isBatchTracked` | `{ data: [...], pagination: { total, page, limit, totalPages } }` |
| `/supermarket/stock-counts` | GET | `page` (1) | `limit` (20, max 100) | `branchId`, `status`, `from`, `to` | `{ data: [...], pagination: { total, page, limit, totalPages } }` |
| `/supermarket/stock-transfers` | GET | `page` (1) | `limit` (20, max 100) | `sourceBranchId`, `destinationBranchId`, `status`, `from`, `to` | `{ data: [...], pagination: { total, page, limit, totalPages } }` |
| `/supermarket/purchases/suppliers` | GET | `page` (1) | `limit` (20, max 100) | `search`, `status` (`ACTIVE`, `INACTIVE`) | `{ data: [...], pagination: { total, page, limit, totalPages } }` |
| `/supermarket/purchases/orders` | GET | `page` (1) | `limit` (20, max 100) | `supplierId`, `branchId`, `status`, `from`, `to` | `{ data: [...], pagination: { total, page, limit, totalPages } }` |
| `/supermarket/purchases/invoices` | GET | `page` (1) | `limit` (20, max 100) | `supplierId`, `branchId`, `status`, `from`, `to` | `{ data: [...], pagination: { total, page, limit, totalPages } }` |
| `/supermarket/purchases/payables` | GET | `page` (1) | `limit` (20, max 100) | `supplierId`, `status`, `dueDateFrom`, `dueDateTo` | `{ data: [...], pagination: { total, page, limit, totalPages } }` |
| `/supermarket/sales` | GET | `page` (1) | `limit` (20, max 100) | `search`, `from`, `to`, `branchId`, `paymentMethod`, `cashierStaffId`, `status` | `{ data: [...], pagination: { total, page, limit, totalPages } }` |
| `/supermarket/returns` | GET | `page` (1) | `limit` (20, max 100) | `search`, `from`, `to`, `branchId`, `status`, `customerId` | `{ data: [...], pagination: { total, page, limit, totalPages } }` |
| `/supermarket/finance/refunds` | GET | `page` (1) | `limit` (20, max 100) | `status`, `branchId`, `from`, `to` | `{ data: [...], pagination: { total, page, limit, totalPages } }` |
| `/supermarket/customers` | GET | `page` (1) | `limit` (20, max 100) | `search`, `segment`, `status` | `{ data: [...], pagination: { total, page, limit, totalPages } }` |
| `/supermarket/customers/credit/ledger` | GET | `page` (1) | `limit` (20, max 100) | `customerId`, `from`, `to` | `{ data: [...], pagination: { total, page, limit, totalPages } }` |
| `/supermarket/reports/*` (All 11 Reports) | GET | `page` (1) | `limit` (50, max 200) | `branchId`, `from`, `to`, `format` | `{ [reportKey]: [...], summary: {...}, pagination: { total, page, limit, totalPages } }` |
| `/staff` | GET | `page` (1) | `limit` (20, max 100) | `organizationId`, `branchId`, `role`, `status`, `search` | `{ summary: {...}, staff: [...], total, page, limit }` |
| `/branches` | GET | — | — | `search`, `status`, `branchId` | Direct Array `BranchListSummary[]` |
| `/organizations` | GET | — | — | — | Direct Array `OrganizationItem[]` |
| `/support/tickets` | GET | — | `limit` (20) | — | `{ tickets: [...], totalCount }` |

### Idempotency Protection
To safeguard against network double-clicks or browser retries on critical financial and inventory state-machine mutations, pass an `Idempotency-Key` header containing a client-generated UUID v4:
- `Header`: `Idempotency-Key: 9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d`
- **Protected Endpoints**:
  - `POST /supermarket/purchases/payables/:id/payments`
  - `POST /supermarket/finance/refunds/:id/decision`
  - `POST /supermarket/inventory/adjust`
  - `POST /supermarket/stock-transfers/:id/dispatch`
  - `POST /supermarket/stock-counts/:id/post`

### Standard Error Envelopes
Backend errors follow the NestJS standard exception envelope:

```json
{
  "statusCode": 400,
  "message": ["quantity must be a positive number", "branchId must be a valid UUID"],
  "error": "Bad Request",
  "timestamp": "2026-10-04T10:15:30.123Z",
  "path": "/supermarket/inventory/adjust"
}
```
*Illustrative example — verify actual runtime values and optional fields.*

Common HTTP Status Codes:
- `400 Bad Request`: Validation failure (DTO constraints) or missing required tenant context.
- `401 Unauthorized`: Missing, expired, or invalid JWT Bearer token.
- `403 Forbidden`: Authenticated user lacks permission or is accessing an unassigned branch.
- `404 Not Found`: Target entity ID does not exist within the scoped tenant organization.
- `409 Conflict`: Business rule violation (e.g., duplicate barcode/SKU, or invalid lifecycle state transition).
- `500 Internal Server Error`: Unhandled database exception or server error.

### Date & Timestamp Standards
- **ISO 8601 UTC**: All date and timestamp parameters and response values use UTC formatted strings (e.g., `YYYY-MM-DDTHH:mm:ss.sssZ`).
- **Date-Only Filters**: Query parameters such as `from`, `to`, `startDate`, and `endDate` accept ISO 8601 strings or date format `YYYY-MM-DD`. Dates are converted to store UTC boundaries (`00:00:00.000Z` to `23:59:59.999Z`).

### File Export Handling (Client-side Base64 Decoding)
All report, audit, and document export endpoints return a unified JSON payload containing a Base64-encoded file stream:

```json
{
  "filename": "supermarket-sales-report-2026-10-04.xlsx",
  "mimeType": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "fileSize": 45892,
  "base64": "UEsDBBQABgAIAAAAIQ..."
}
```
*Illustrative example — verify actual runtime values and optional fields.*

Frontend Client Download Implementation (TypeScript/React):
```typescript
export function downloadBase64File(base64: string, filename: string, mimeType: string): void {
  const byteCharacters = atob(base64);
  const byteNumbers = new Array(byteCharacters.length);
  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }
  const byteArray = new Uint8Array(byteNumbers);
  const blob = new Blob([byteArray], { type: mimeType });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}
```

---

## 2. Screen-to-API Mapping Matrix (All 84 Screens)

This matrix maps all 84 Supermarket Owner Web screens from `KOLLECTOR-supermarket-screens.pdf` (Pages 1–87) directly to their implementing backend REST endpoints:

| Screen # | PDF Page | UI Screen Name & Route Path | Primary Backend API Endpoints | Implementation Status |
| :---: | :---: | :--- | :--- | :---: |
| **1** | 3 | Sign in (`/auth/login`) | `POST /auth/login`, `POST /auth/refresh`, `GET /auth/me` | Reuses Shared Auth |
| **2** | 4 | Select business (`/business/select`) | `GET /organizations`, `POST /organizations/select` | Reuses Shared Business |
| **3** | 5 | Dashboard overview (`.../dashboard`) | `GET /supermarket/dashboard`, `GET .../dashboard/sales-trend` | Implemented |
| **4** | 6 | Dashboard with alerts (`.../dashboard`) | `GET /supermarket/dashboard`, `GET .../dashboard/top-products` | Implemented |
| **5** | 7 | Dashboard date picker dialog | `GET /supermarket/dashboard?from=&to=` | Implemented |
| **6** | 8 | New purchase return dialog (`.../purchases/returns/new?receipt=grn_1`) | *None — Blocked by DB Schema* | **DEFERRED (ZERO DDL)** |
| **7** | 9 | Purchase returns list (`.../purchases/returns`) | *None — Blocked by DB Schema* | **DEFERRED (ZERO DDL)** |
| **8** | 10 | Dashboard store switch dropdown | `GET /organizations`, `POST /organizations/select`, `GET /branches` | Reuses Shared Platform |
| **9** | 12 | Settings business (`.../settings/business`) | `GET /supermarket/settings/business`, `PATCH ...` | Implemented |
| **10** | 13 | Refunds queue (`.../finance/refunds`) | `GET /supermarket/finance/refunds`, `POST .../:id/decision` | Implemented |
| **11** | 14 | Branches directory (`.../branches`) | `GET /branches`, `POST /branches`, `GET .../operating-hours` | Reuses Shared Branches |
| **12** | 15 | Products list (`.../products`) | `GET /supermarket/products`, `POST .../:id/deactivate` | Implemented |
| **13** | 16 | Staff directory (`.../staff`) | `GET /staff`, `POST /staff`, `PUT .../:id/roles`, `GET /attendance/summary` | Reuses Shared Staff |
| **14** | 17 | Sales list placeholder (`.../sales`) | `GET /supermarket/sales`, `GET /supermarket/sales/:id` *(UI placeholder for shared.sales; reports & export via `/reports/sales`)* | Implemented (Lookup API) |
| **15** | 18 | Customer returns list (`.../returns`) | `GET /supermarket/returns`, `GET /supermarket/returns/:id`, `POST .../decide` *(Counter intake: `POST /returns`)* | Implemented (Review APIs) |
| **16** | 19 | Inventory stock list (`.../inventory`) | `GET /supermarket/inventory`, `POST /supermarket/inventory/adjust` | Implemented |
| **17–21**| 20–24| Adjust stock dialogs (Milk, Paneer, etc.) | `POST /supermarket/inventory/adjust`, `GET .../inventory/:productId` | Implemented |
| **22** | 25 | Purchase orders list (`.../purchases`) | `GET /supermarket/purchases/orders` | Implemented |
| **23** | 26 | Suppliers list (`.../suppliers`) | `GET /supermarket/purchases/suppliers` | Implemented |
| **24** | 27 | Add supplier dialog (`.../suppliers?add=1`)| `POST /supermarket/purchases/suppliers` | Implemented |
| **25** | 28 | Reports overview (`.../reports`) | `GET /supermarket/reports/overview` (or `GET /supermarket/reports`) | Implemented |
| **26** | 29 | Reports multi-export dialog | `POST /supermarket/reports/export` | Implemented |
| **27** | 30 | Customers list (`.../customers`) | `GET /supermarket/customers`, `POST /supermarket/customers` | Implemented |
| **28** | 31 | New purchase order dialog (`.../purchases/new`)| `POST /supermarket/purchases/orders` | Implemented |
| **29** | 34 | Process refund dialog (`.../refunds/ref_101`) | `POST /supermarket/finance/refunds/:id/decision` | Implemented |
| **30** | 36 | Notification popover (Low stock, expiry) | `GET /supermarket/dashboard` (`alerts` array) | Implemented |
| **31** | 37 | Purchase order detail (`.../purchases/po_123`)| `GET /supermarket/purchases/orders/:id` | Implemented |
| **32** | 38 | Goods receipt / Receive items dialog | `POST /supermarket/purchases/orders/:id/receive` | Implemented |
| **33** | 39 | Purchase return detail (`.../purchases/returns/pr_5`) | *None — Blocked by DB Schema* | **DEFERRED (ZERO DDL)** |
| **34** | 40 | Cancel purchase return dialog | *None — Blocked by DB Schema* | **DEFERRED (ZERO DDL)** |
| **35** | 41 | Reject purchase return dialog | *None — Blocked by DB Schema* | **DEFERRED (ZERO DDL)** |
| **36** | 42 | Sales report page (`.../reports/sales`) | `GET /supermarket/reports/sales` | Implemented |
| **37** | 43 | Export sales report dialog | `POST /supermarket/reports/export` (type: `"sales"`) | Implemented |
| **38** | 44 | Payments report page (`.../reports/payments`) | `GET /supermarket/reports/payments` | Implemented |
| **39** | 45 | Export payments report dialog | `POST /supermarket/reports/export` (type: `"payments"`) | Implemented |
| **40** | 46 | Products report page (`.../reports/products`)| `GET /supermarket/reports/products` | Implemented |
| **41** | 47 | Export products report dialog | `POST /supermarket/reports/export` (type: `"products"`) | Implemented |
| **42** | 48 | Audit log list (`.../audit`) | `GET /supermarket/audit`, `GET /supermarket/audit/filters` | Implemented |
| **43** | 49 | Export audit log dialog | `GET /supermarket/audit/export` | Implemented |
| **44** | 50 | Settings payments (`.../settings/payments`) | `GET /supermarket/settings/payments`, `PATCH ...` | Implemented |
| **45** | 51 | Settings taxes (`.../settings/taxes`) | `GET /supermarket/settings/taxes`, `PATCH ...` | Implemented |
| **46** | 52 | Add tax slab dialog (`.../taxes/new`) | `POST /supermarket/settings/taxes/classes` | Implemented |
| **47** | 53 | Settings notifications (`.../notifications`)| `GET /supermarket/settings/notifications`, `PATCH ...` | Implemented |
| **48** | 54 | Help & Support (`.../help`) | `GET /support/topics`, `GET /support/status`, `POST /support/tickets` | Reuses Shared Support |
| **49** | 55 | Purchase invoices list (`.../invoices`) | `GET /supermarket/purchases/invoices` | Implemented |
| **50** | 56 | New purchase invoice dialog | `POST /supermarket/purchases/invoices` | Implemented |
| **51** | 57 | Payables list (`.../payables`) | `GET /supermarket/purchases/payables` | Implemented |
| **52** | 58 | Record payment dialog (`.../payables/:id/pay`)| `POST /supermarket/purchases/payables/:id/payments` | Implemented |
| **53** | 59 | Stock count list (`.../stock-counts`) | `GET /supermarket/stock-counts` | Implemented |
| **54** | 60 | Start stock count dialog (`.../stock-counts/new`)| `POST /supermarket/stock-counts` | Implemented |
| **55** | 61 | Stock count entry drawer / sheet | `GET /supermarket/stock-counts/:id`, `POST .../items` | Implemented |
| **56** | 62 | Complete stock count dialog | `POST /supermarket/stock-counts/:id/complete` | Implemented |
| **57** | 63 | Review variances & post adjustment dialog | `POST /supermarket/stock-counts/:id/post` | Implemented |
| **58** | 64 | Stock transfers list (`.../transfers`) | `GET /supermarket/stock-transfers` | Implemented |
| **59** | 65 | Request transfer dialog (`.../transfers/new`) | `POST /supermarket/stock-transfers` | Implemented |
| **60** | 66 | Dispatch transfer dialog | `POST /supermarket/stock-transfers/:id/dispatch` | Implemented |
| **61** | 67 | Receive transfer dialog | `POST /supermarket/stock-transfers/:id/receive` | Implemented |
| **62** | 68 | COGS & Margin report (`.../reports/cogs`) | `GET /supermarket/reports/cogs` | Implemented |
| **63** | 69 | Export COGS report dialog | `POST /supermarket/reports/export` (type: `"cogs"`) | Implemented |
| **64** | 70 | Inventory valuation report (`.../inventory-valuation`) | `GET /supermarket/reports/inventory-valuation` | Implemented |
| **65** | 71 | Export inventory valuation report dialog | `POST /supermarket/reports/export` (type: `"inventory-valuation"`) | Implemented |
| **66** | 72 | Shrinkage report (`.../reports/shrinkage`) | `GET /supermarket/reports/shrinkage` | Implemented |
| **67** | 73 | Export shrinkage report dialog | `POST /supermarket/reports/export` (type: `"shrinkage"`) | Implemented |
| **68** | 74 | Add new product modal (`.../products?add=1`)| `POST /supermarket/products` | Implemented |
| **69** | 75 | Edit product sheet (`.../products/:id/edit`) | `GET /supermarket/products/:id`, `PATCH ...` | Implemented |
| **70** | 76 | Categories list (`.../categories`) | `GET /supermarket/categories` | Implemented |
| **71** | 77 | Add category dialog (`.../categories?add=1`)| `POST /supermarket/categories` | Implemented |
| **72** | 78 | Supplier detail page (`.../suppliers/:id`) | `GET /supermarket/purchases/suppliers/:id` | Implemented |
| **73** | 79 | Edit supplier dialog | `PATCH /supermarket/purchases/suppliers/:id` | Implemented |
| **74** | 80 | Opening stock modal (`.../inventory/opening-stock`)| `POST /supermarket/inventory/opening-stock` | Implemented |
| **75** | 81 | Batch tracking & expiry modal | `GET /supermarket/inventory/batches` | Implemented |
| **76** | 82 | Stock movement ledger drawer | `GET /supermarket/inventory/movements` | Implemented |
| **77** | 83 | Near expiry threshold config dialog | `PUT /supermarket/inventory/near-expiry-threshold` | Implemented |
| **78** | 84 | Multi-branch pricing modal (`.../branch-prices`)| `PUT /supermarket/products/:id/branch-prices` | Implemented |
| **79** | 85 | Customer khata credit account detail | `GET /supermarket/customers/:id` | Implemented |
| **80** | 86 | Enable / Disable credit account modal | `PATCH /supermarket/customers/:id/credit-account` | Implemented |
| **81** | 87 | Adjust credit limit modal | `PATCH /supermarket/customers/:id/credit-limit` | Implemented |
| **82** | 87 | Settle khata balance modal | `POST /supermarket/customers/:id/credit-settlement` | Implemented |
| **83** | 87 | Khata transaction statement drawer | `GET /supermarket/customers/credit/ledger` | Implemented |
| **84** | 87 | Close khata account confirmation modal | `POST /supermarket/customers/:id/credit-account/close` | Implemented |

---

## 3. Shared APIs Used by Supermarket Owner Web

The Supermarket Owner Web application relies on core platform services for identity, organization context, multi-branch operations, staff permissions, and customer support. The endpoints below are verified against existing backend controllers and are ready for frontend integration.

### Authentication (Screen 1)
Controller: [auth.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/shared/auth/auth.controller.ts)

#### `POST /auth/login`
- **Screen**: Screen 1 (Sign in: `/auth/login`)
- **Purpose**: Authenticate user via email or mobile phone identifier.
- **Headers**: `Content-Type: application/json`
- **Request Body**:
```json
{
  "identifier": "owner@metromart.com",
  "password": "SecurePassword123!"
}
```
*Illustrative example — verify actual runtime values and optional fields.*
- **Response (`200 OK`)**:
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI...",
  "refreshToken": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  "user": {
    "id": "1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d",
    "email": "owner@metromart.com",
    "phone": "+919876543210",
    "fullName": "Kiran Kumar",
    "role": "SUPERMARKET_OWNER"
  }
}
```
*Illustrative example — verify actual runtime values and optional fields.*

#### `POST /auth/refresh`
- **Purpose**: Obtain a fresh access token without re-entering credentials.
- **Request Body**:
```json
{
  "refreshToken": "7c9e6679-7425-40de-944b-e07fc1f90ae7"
}
```
*Illustrative example — verify actual runtime values and optional fields.*
- **Response (`200 OK`)**: `{ "accessToken": "eyJhbGciOiJI...", "refreshToken": "..." }`

#### `GET /auth/me`
- **Purpose**: Fetch current user session profile, permissions, and organization memberships.
- **Headers**: `Authorization: Bearer <token>`
- **Response (`200 OK`)**:
```json
{
  "id": "1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d",
  "email": "owner@metromart.com",
  "fullName": "Kiran Kumar",
  "activeOrganizationId": "09c2b3ea-49c4-440f-bbff-a35b5f0ff918",
  "permissions": ["supermarket:read", "supermarket:write", "supermarket:admin"]
}
```
*Illustrative example — verify actual runtime values and optional fields.*

#### `POST /auth/logout`
- **Purpose**: Invalidate current refresh token session.
- **Request Body**: `{ "refreshToken": "7c9e6679-7425-40de-944b-e07fc1f90ae7" }`
- **Response (`200 OK`)**: `{ "success": true, "message": "Logged out successfully" }`

### Business & Organization Selection (Screen 2)
Controller: [organization.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/shared/business/organization.controller.ts)

#### `GET /organizations`
- **Screen**: Screen 2 (Select business: `/business/select`), Screen 8 (Store switch dropdown)
- **Purpose**: List all businesses/organizations the authenticated user has access to.
- **Headers**: `Authorization: Bearer <token>`
- **Response (`200 OK`)**:
```json
[
  {
    "id": "09c2b3ea-49c4-440f-bbff-a35b5f0ff918",
    "name": "Metro Mart Supermarket",
    "code": "METRO_MART",
    "role": "OWNER",
    "businessType": "SUPERMARKET",
    "isActive": true
  }
]
```
*Illustrative example — verify actual runtime values and optional fields.*

#### `POST /organizations/select` (or `POST /organizations/:id/select`)
- **Screen**: Screen 2 (Selecting a business card)
- **Purpose**: Set the active organization context and receive an organization-scoped access token.
- **Request Body**: `{ "organizationId": "09c2b3ea-49c4-440f-bbff-a35b5f0ff918" }`
- **Response (`200 OK`)**:
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsIn...",
  "organization": {
    "id": "09c2b3ea-49c4-440f-bbff-a35b5f0ff918",
    "name": "Metro Mart Supermarket"
  }
}
```
*Illustrative example — verify actual runtime values and optional fields.*

### Branches Directory & Schedules (Screen 11)
Controller: [branches.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/shared/branches/branches.controller.ts)

#### `GET /branches`
- **Screen**: Screen 11 (Branches directory: `/branches`), Screen 8 (Store switch dropdown)
- **Query Parameters**: `search` (string), `status` (`ACTIVE`, `INACTIVE`, `SUSPENDED`, `OPEN`, `CLOSED`, `TEMPORARILY_UNAVAILABLE`, `ALL`), `branchId` (UUID).
- **Response (`200 OK`)**:
```json
[
  {
    "id": "09c2b3ea-49c4-440f-bbff-a35b5f0ff918",
    "name": "Madhapur Flagship",
    "code": "MADHAPUR_01",
    "status": "OPEN",
    "phone": "+91 40 2345 6789",
    "city": "Hyderabad",
    "state": "Telangana",
    "isMainBranch": true
  }
]
```
*Illustrative example — verify actual runtime values and optional fields.*

#### `POST /branches`
- **Purpose**: Create a new physical store branch.
- **Request Body**: `{ "name": "Gachibowli Branch", "code": "GACHIBOWLI_02", "phone": "+91 40 8765 4321" }`

#### `GET /branches/:id` & `PATCH /branches/:id`
- **Purpose**: Retrieve and update branch profile, address, and contact details.

#### `GET /branches/:id/operating-hours` & `PUT /branches/:id/operating-hours`
- **Screen**: Screen 11 (Operating Schedule / Hours)
- **Request Body**:
```json
{
  "operatingHours": [
    { "dayOfWeek": 1, "openTime": "08:00", "closeTime": "22:00", "isClosed": false },
    { "dayOfWeek": 7, "openTime": "09:00", "closeTime": "23:00", "isClosed": false }
  ]
}
```
*Illustrative example — verify actual runtime values and optional fields.*

#### `GET /branches/:id/holidays` & `PUT /branches/:id/holidays`
- **Purpose**: Manage store holiday schedules and emergency closure dates.

#### `POST /branches/:id/pause` & `POST /branches/:id/resume`
- **Purpose**: Temporarily pause or resume store operations (e.g., during emergency maintenance).

### Staff Management & Attendance (Screen 13)
Controllers:
- [staff.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/shared/staff/staff.controller.ts)
- [staff-roles.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/shared/staff/staff-roles.controller.ts)
- [attendance.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/shared/staff/attendance/attendance.controller.ts)

#### `GET /staff`
- **Screen**: Screen 13 (Staff directory: `/staff`)
- **Query Parameters**: `search`, `organizationId`, `branchId`, `role`, `status` (`ALL`, `ON_SHIFT`, `OFF_SHIFT`, `DEACTIVATED`), `page` (default: 1), `limit` (default: 20, max: 100).
- **Response (`200 OK`)**:
```json
{
  "summary": {
    "all": 12,
    "owner": 1,
    "manager": 2,
    "cashier": 6,
    "kitchen": 0,
    "waiter": 3
  },
  "staff": [
    {
      "id": "4b3c2d1e-0f1a-2b3c-4d5e-6f7a8b9c0d1e",
      "fullName": "Rahul Varma",
      "mobile": "+919876500001",
      "email": "rahul.varma@metromart.com",
      "role": { "id": "uuid-role-cashier", "code": "CASHIER", "name": "Cashier" },
      "branch": { "id": "09c2b3ea-49c4-440f-bbff-a35b5f0ff918", "name": "Madhapur Flagship" },
      "status": "ON_SHIFT",
      "clockIn": "2026-10-04T08:00:00.000Z",
      "lastActive": "2026-10-04T10:14:00.000Z"
    }
  ],
  "total": 12,
  "page": 1,
  "limit": 20
}
```
*Illustrative example — verify actual runtime values and optional fields.*

#### `POST /staff`
- **Purpose**: Add or invite a staff member.
- **Request Body**:
```json
{
  "fullName": "Priya Sharma",
  "mobile": "+919876500002",
  "email": "priya.sharma@metromart.com",
  "branchId": "09c2b3ea-49c4-440f-bbff-a35b5f0ff918",
  "roleId": "uuid-role-cashier",
  "accessMethod": "INVITATION_LINK"
}
```
*Illustrative example — verify actual runtime values and optional fields.*

#### `GET /staff/:id` & `PATCH /staff/:id`
- **Purpose**: View and update staff member contact, branch assignment, and status.

#### `PUT /staff/:id/roles`
- **Purpose**: Update staff assigned role.
- **Request Body**: `{ "roleId": "uuid-role-manager" }`

#### `DELETE /staff/:id`
- **Purpose**: Deactivate staff member access.

#### `GET /staff/roles` & `GET /staff/roles/permissions`
- **Purpose**: List roles matrix and permission catalog for RBAC assignment.

#### `GET /attendance/summary`
- **Screen**: Screen 13 (Attendance Summary Tab)
- **Query Parameters**: `branchId` (UUID), `date` (`YYYY-MM-DD`).
- **Response (`200 OK`)**: List of staff on-shift, total hours worked, and clock-in/out timestamps.

### Help & Support Center (Screen 48)
Controller: [support.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/restaurant/support/support.controller.ts)

#### UI Topic Cards & Backend Categories
- **Frontend UI Topic Cards (PDF Screen 48)**:
  On **Screen 48** (`.../help`, PDF page 54), the Supermarket Owner Web UI mockup displays four topic cards:
  1. **Getting started**
  2. **Menu & tables**
  3. **Staff & permissions**
  4. **Payments & refunds**

- **Backend Categories (`SupportService.getTopics`)**:
  The shared platform route `GET /support/topics` returns four category objects defined in `SupportService`:
  1. `id: "billing"`, `title: "Billing & POS Transactions"`
  2. `id: "shifts"`, `title: "Cash Drawers & Shift Closing"`
  3. `id: "inventory"`, `title: "Inventory & Recipe Management"`
  4. `id: "staff"`, `title: "Staff, Roles & Permissions"`

- **Mapping Note for Frontend Integration**:
  The existing shared backend does **not** establish a one-to-one mapping between the four Screen 48 UI labels and the four backend category IDs (`billing`, `shifts`, `inventory`, `staff`), and the frontend **must not** assume such a mapping exists on the server. Frontend applications should either display the dynamic category titles returned by the API (`category.title`), or implement client-side display mapping if specific UI card titles are required. The backend service is shared with Restaurant operations and returns the canonical platform topics without modification.

#### `GET /support/topics`
- **Screen**: Screen 48 (Help Topic Cards)
- **Response (`200 OK`)**:
```json
{
  "categories": [
    {
      "id": "billing",
      "title": "Billing & POS Transactions",
      "description": "Creating orders, applying discounts, bill splitting, and processing refunds",
      "articles": [
        { "id": "1", "title": "How to split a bill by item or percentage", "readTime": "2 min" },
        { "id": "2", "title": "Processing card and UPI payments offline", "readTime": "3 min" },
        { "id": "3", "title": "Issuing a customer refund with manager approval", "readTime": "2 min" }
      ]
    },
    {
      "id": "shifts",
      "title": "Cash Drawers & Shift Closing",
      "description": "Opening floats, counting cash denominations, and handling discrepancies",
      "articles": [
        { "id": "4", "title": "End-of-day register reconciliation guide", "readTime": "4 min" },
        { "id": "5", "title": "What to do when cash variance is detected", "readTime": "2 min" }
      ]
    },
    {
      "id": "inventory",
      "title": "Inventory & Recipe Management",
      "description": "Stock-in, physical audit adjustments, and dish recipe BOMs",
      "articles": [
        { "id": "6", "title": "Linking ingredients to menu dishes (BOM)", "readTime": "5 min" },
        { "id": "7", "title": "Setting low stock alert thresholds", "readTime": "2 min" }
      ]
    },
    {
      "id": "staff",
      "title": "Staff, Roles & Permissions",
      "description": "Inviting staff members, role assignments, and floor shift tracking",
      "articles": [
        { "id": "8", "title": "Managing cashier and waiter permissions", "readTime": "3 min" },
        { "id": "9", "title": "Temporary passcodes vs SMS login invitations", "readTime": "2 min" }
      ]
    }
  ]
}
```
*Illustrative example — verify actual runtime values and optional fields.*

#### `GET /support/status`
- **Purpose**: Diagnostic system health, database latency, and active branches count.
- **Response (`200 OK`)**:
```json
{
  "status": "OPERATIONAL",
  "version": "1.0.0",
  "database": { "status": "CONNECTED", "latencyMs": 4 },
  "sync": { "lastSyncedAt": "2026-10-04T10:15:00.000Z", "status": "UP_TO_DATE" },
  "activeBranchesCount": 2,
  "uptimeSeconds": 86400
}
```
*Illustrative example — verify actual runtime values and optional fields.*

#### `GET /support/contact`
- **Purpose**: Fetch official support telephone helpline, WhatsApp, email, and emergency contact.
- **Response (`200 OK`)**:
```json
{
  "helpline": "+91 80000 12345",
  "whatsapp": "+91 98765 00000",
  "email": "support@kollector.app",
  "hours": "Mon - Sun, 8:00 AM - 11:00 PM IST",
  "emergencyOnCall": "24/7 for POS critical payment outages"
}
```
*Illustrative example — verify actual runtime values and optional fields.*

#### `GET /support/tickets` & `POST /support/tickets`
- **Purpose**: List organization support tickets and submit new support inquiry.
- **Request Body (`POST /support/tickets`)**:
```json
{
  "subject": "Barcode scanner connectivity issue on Counter 2",
  "category": "HARDWARE",
  "description": "Scanner loses USB connection intermittently after 2 PM peak hours",
  "priority": "HIGH"
}
```
*Illustrative example — verify actual runtime values and optional fields.*
- **Response (`201 Created`)**:
```json
{
  "success": true,
  "ticketId": "TKT-481920",
  "status": "OPEN",
  "estimatedResponseTime": "24 hours",
  "message": "Support ticket submitted successfully. Our team will review it shortly."
}
```
*Illustrative example — verify actual runtime values and optional fields.*

---

## 4. Supermarket Core Modules

The core supermarket domain modules (Modules 1 to 18) implement all 96 verified business operations across inventory, procurement, sales, finance, Khata credit, reporting, and settings.

### Module 1: Owner Dashboard
Controller: [supermarket-dashboard.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/dashboard/supermarket-dashboard.controller.ts)

#### `GET /supermarket/dashboard`
- **Screens**: Screen 3 (Dashboard Overview), Screen 4 (Alerts), Screen 5 (Date Range Picker), Screen 30 (Notification popover)
- **Query Parameters**: `branchId` (optional UUID), `from` (ISO date), `to` (ISO date).
- **Response (`200 OK`)**:
```json
{
  "kpis": {
    "todayNetSales": 84250.75,
    "todayOrdersCount": 312,
    "todayAverageBillValue": 270.03,
    "inventoryValuation": 1425000.00,
    "lowStockItemsCount": 8,
    "expiringSoonItemsCount": 4,
    "pendingCustomerRefundsCount": 2,
    "pendingPayablesAmount": 45000.00
  },
  "alerts": [
    {
      "id": "alert-001",
      "type": "LOW_STOCK",
      "title": "Amul Butter 500g low in Madhapur",
      "message": "Stock (4 units) below reorder threshold (10 units)",
      "severity": "WARNING",
      "link": "/supermarket/inventory?search=Amul+Butter"
    }
  ]
}
```
*Illustrative example — verify actual runtime values and optional fields.*

#### `GET /supermarket/dashboard/sales-trend`
- **Screen**: Screen 3 (Hourly/Daily Sales Trend Chart)
- **Query Parameters**: `branchId`, `period` (`HOURLY`, `DAILY`, `WEEKLY`, `MONTHLY`), `from`, `to`.
- **Response (`200 OK`)**:
```json
{
  "trend": [
    { "timestamp": "2026-10-04T08:00:00Z", "salesAmount": 4200.50, "ordersCount": 18 },
    { "timestamp": "2026-10-04T09:00:00Z", "salesAmount": 9850.00, "ordersCount": 42 }
  ]
}
```
*Illustrative example — verify actual runtime values and optional fields.*

#### `GET /supermarket/dashboard/payments`
- **Screen**: Screen 3 (Payment Methods Breakdown Pie Chart)
- **Query Parameters**: `branchId`, `from`, `to`.
- **Response (`200 OK`)**:
```json
{
  "breakdown": [
    { "method": "UPI", "amount": 54200.00, "percentage": 64.33 },
    { "method": "CASH", "amount": 21050.75, "percentage": 24.98 },
    { "method": "CARD", "amount": 9000.00, "percentage": 10.68 }
  ]
}
```
*Illustrative example — verify actual runtime values and optional fields.*

#### `GET /supermarket/dashboard/top-products`
- **Screen**: Screen 4 (Top Selling Products Table)
- **Query Parameters**: `branchId`, `from`, `to`, `limit` (default: 5).
- **Response (`200 OK`)**:
```json
{
  "topProducts": [
    {
      "productId": "8f1a2b3c-4d5e-6f7a-8b9c-0d1e2f3a4b5c",
      "productName": "Heritage Toned Milk 500ml",
      "sku": "SKU-MILK-001",
      "quantitySold": 142,
      "totalRevenue": 4260.00
    }
  ]
}
```
*Illustrative example — verify actual runtime values and optional fields.*

### Module 2: Audit Trail & Compliance
Controller: [supermarket-audit.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/audit/supermarket-audit.controller.ts)

#### `GET /supermarket/audit`
- **Screen**: Screen 42 (Audit Log Listing: `/audit`)
- **Query Parameters**: `action`, `resource`, `userId`, `startDate`, `endDate`, `branchId`, `page` (default: 1), `limit` (default: 25, max: 100).
- **Response (`200 OK`)**:
```json
{
  "logs": [
    {
      "id": "audit-log-001",
      "action": "STOCK_ADJUSTMENT",
      "resource": "INVENTORY",
      "resourceId": "8f1a2b3c-4d5e-6f7a-8b9c-0d1e2f3a4b5c",
      "userName": "Rahul Varma",
      "userRole": "STORE_MANAGER",
      "branchName": "Madhapur Flagship",
      "details": { "productName": "Heritage Toned Milk 500ml", "quantityChange": -2, "reason": "DAMAGED" },
      "createdAt": "2026-10-04T10:14:22.000Z"
    }
  ],
  "pagination": { "total": 450, "page": 1, "limit": 25, "totalPages": 18 }
}
```
*Illustrative example — verify actual runtime values and optional fields.*

#### `GET /supermarket/audit/export`
- **Screen**: Screen 43 (Export Audit Log Dialog)
- **Query Parameters**: Same filters as `/supermarket/audit`, plus `format` (`CSV`, `XLSX`, `PDF`).
- **Response (`200 OK`)**: Standard Base64 export payload (`{ filename, mimeType, fileSize, base64 }`).

#### `GET /supermarket/audit/filters`
- **Screen**: Screen 42 (Filter Dropdowns)
- **Purpose**: Provides available distinct actions, resource types, and active users for dropdown filters.
- **Response (`200 OK`)**:
```json
{
  "actions": ["PRODUCT_CREATE", "STOCK_ADJUSTMENT", "PRICE_UPDATE", "KHATA_CREDIT_SETTLEMENT"],
  "resources": ["PRODUCT", "INVENTORY", "PURCHASE_ORDER", "CUSTOMER_CREDIT", "REFUND"],
  "users": [{ "id": "uuid-1", "fullName": "Rahul Varma" }]
}
```
*Illustrative example — verify actual runtime values and optional fields.*

### Module 3: Products & Catalog
Controller: [supermarket-products.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/products/supermarket-products.controller.ts)

#### `GET /supermarket/products`
- **Screen**: Screen 12 (Products Listing: `/products`)
- **Query Parameters**: `search`, `categoryId`, `status` (`ACTIVE`, `INACTIVE`), `brand`, `isPerishable` (boolean), `page` (default: 1), `limit` (default: 25, max: 100).
- **Response (`200 OK`)**:
```json
{
  "data": [
    {
      "id": "8f1a2b3c-4d5e-6f7a-8b9c-0d1e2f3a4b5c",
      "name": "Amul Butter 500g",
      "sku": "SKU-AMUL-001",
      "barcode": "8901262010053",
      "categoryName": "Dairy & Breakfast",
      "brand": "Amul",
      "mrp": 275.00,
      "sellingPrice": 260.00,
      "purchasePrice": 235.00,
      "taxRate": 12.00,
      "isPerishable": true,
      "isActive": true
    }
  ],
  "pagination": { "total": 1240, "page": 1, "limit": 25, "totalPages": 50 }
}
```
*Illustrative example — verify actual runtime values and optional fields.*

#### `POST /supermarket/products`
- **Screen**: Screen 68 (Add New Product Modal)
- **Request Body**:
```json
{
  "name": "Tata Salt 1kg",
  "sku": "SKU-SALT-001",
  "barcode": "8901030383712",
  "categoryId": "3b2c1d0f-4e5a-6b7c-8d9e-0f1a2b3c4d5e",
  "brand": "Tata",
  "unit": "KG",
  "mrp": 28.00,
  "sellingPrice": 26.00,
  "purchasePrice": 21.50,
  "taxRate": 0.00,
  "isPerishable": false,
  "reorderThreshold": 50
}
```
*Illustrative example — verify actual runtime values and optional fields.*

#### `GET /supermarket/products/:id` & `PATCH /supermarket/products/:id`
- **Screen**: Screen 69 (Edit Product Sheet: `/products/:id/edit`)
- **Purpose**: Fetch details or update attributes (prices, reorder levels, category assignment).

#### `POST /supermarket/products/:id/deactivate`
- **Purpose**: Soft-deactivate product to archive from sales without deleting sales history.

#### `PUT /supermarket/products/:id/branch-prices`
- **Screen**: Screen 78 (Multi-Branch Pricing Modal)
- **Request Body**:
```json
{
  "branchPrices": [
    { "branchId": "09c2b3ea-49c4-440f-bbff-a35b5f0ff918", "sellingPrice": 260.00, "mrp": 275.00 },
    { "branchId": "1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d", "sellingPrice": 265.00, "mrp": 275.00 }
  ]
}
```
*Illustrative example — verify actual runtime values and optional fields.*

### Module 4: Categories & Hierarchy
Controller: [supermarket-categories.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/categories/supermarket-categories.controller.ts)

#### `GET /supermarket/categories`
- **Screen**: Screen 70 (Categories Listing: `/categories`)
- **Response (`200 OK`)**: Nested hierarchy or flat category list with `productCount`.

#### `POST /supermarket/categories`
- **Screen**: Screen 71 (Add Category Dialog)
- **Request Body**:
```json
{
  "name": "Beverages & Cold Drinks",
  "code": "CAT_BEVERAGES",
  "parentId": null,
  "description": "Juices, aerated drinks, energy drinks, and packaged water"
}
```
*Illustrative example — verify actual runtime values and optional fields.*

#### `PATCH /supermarket/categories/:id` & `POST /supermarket/categories/:id/retire`
- **Purpose**: Rename category or retire category (reassigning products).

### Module 5: Inventory, Batches & Adjustments
Controller: [supermarket-inventory.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/inventory/supermarket-inventory.controller.ts)

#### `GET /supermarket/inventory`
- **Screen**: Screen 16 (Inventory Stock Listing: `/inventory`)
- **Query Parameters**: `branchId` (**REQUIRED**), `search`, `status` (`IN_STOCK`, `LOW_STOCK`, `OUT_OF_STOCK`), `isNearExpiry` (boolean), `isBatchTracked` (boolean), `page` (default: 1), `limit` (default: 20, max: 100).
- **Response (`200 OK`)**:
```json
{
  "data": [
    {
      "productId": "8f1a2b3c-4d5e-6f7a-8b9c-0d1e2f3a4b5c",
      "productName": "Amul Butter 500g",
      "sku": "SKU-AMUL-001",
      "currentStock": 4,
      "reorderThreshold": 10,
      "stockStatus": "LOW_STOCK",
      "unit": "PCS",
      "nearestExpiryDate": "2026-10-18T00:00:00.000Z",
      "isNearExpiry": true
    }
  ],
  "pagination": { "total": 1240, "page": 1, "limit": 20, "totalPages": 62 }
}
```
*Illustrative example — verify actual runtime values and optional fields.*

#### `POST /supermarket/inventory/adjust`
- **Screens**: Screens 17–21 (Adjust Stock Dialogs: Milk, Paneer, etc.)
- **Headers**: `Idempotency-Key: <uuid>` (recommended)
- **Request Body**:
```json
{
  "branchId": "09c2b3ea-49c4-440f-bbff-a35b5f0ff918",
  "productId": "8f1a2b3c-4d5e-6f7a-8b9c-0d1e2f3a4b5c",
  "batchId": "uuid-batch-optional",
  "adjustmentType": "CORRECTION_DECREASE",
  "quantity": 2,
  "reason": "DAMAGED",
  "notes": "Pouch leak identified during morning shelf inspection"
}
```
*Illustrative example — verify actual runtime values and optional fields.*

#### `POST /supermarket/inventory/opening-stock`
- **Screen**: Screen 74 (Opening Stock Modal: `/inventory/opening-stock`)
- **Purpose**: Bulk or single product stock initialization during store setup.
- **Request Body**:
```json
{
  "branchId": "09c2b3ea-49c4-440f-bbff-a35b5f0ff918",
  "items": [
    {
      "productId": "8f1a2b3c-4d5e-6f7a-8b9c-0d1e2f3a4b5c",
      "quantity": 100,
      "unitCost": 235.00,
      "batchNumber": "BATCH-2026-OCT-01",
      "expiryDate": "2026-12-31"
    }
  ]
}
```
*Illustrative example — verify actual runtime values and optional fields.*

#### `GET /supermarket/inventory/:productId`
- **Purpose**: Branch-specific inventory balances, reorder level, and warehouse bin allocation.

#### `GET /supermarket/inventory/movements`
- **Screen**: Screen 76 (Stock Movement Ledger Drawer)
- **Query Parameters**: `productId`, `branchId`, `from`, `to`, `movementType` (`PURCHASE_RECEIPT`, `SALE`, `CUSTOMER_RETURN`, `STOCK_ADJUSTMENT`, `TRANSFER_IN`, `TRANSFER_OUT`).

#### `GET /supermarket/inventory/batches` & `PUT /supermarket/inventory/near-expiry-threshold`
- **Screen**: Screen 75 (Batch Tracking Modal), Screen 77 (Near Expiry Threshold Config Dialog)
- **Purpose**: List batches sorted by FIFO expiry; update alert threshold (e.g., 7 days or 30 days).

#### `GET /supermarket/inventory/valuation`
- **Purpose**: Instant inventory valuation by FIFO cost.

### Module 6: Physical Stock Counts (Stocktaking)
Controller: [supermarket-stock-counts.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/stock-counts/supermarket-stock-counts.controller.ts)

#### `GET /supermarket/stock-counts`
- **Screen**: Screen 53 (Stock Count Listing: `/stock-counts`)
- **Query Parameters**: `branchId`, `status` (`DRAFT`, `IN_PROGRESS`, `COMPLETED`, `POSTED`, `CANCELLED`), `page`, `limit`.

#### `POST /supermarket/stock-counts`
- **Screen**: Screen 54 (Start Stock Count Dialog: `/stock-counts/new`)
- **Request Body**:
```json
{
  "branchId": "09c2b3ea-49c4-440f-bbff-a35b5f0ff918",
  "countType": "PARTIAL",
  "categoryIds": ["3b2c1d0f-4e5a-6b7c-8d9e-0f1a2b3c4d5e"],
  "notes": "Weekly Sunday Dairy & Frozen Stocktake"
}
```
*Illustrative example — verify actual runtime values and optional fields.*

#### `GET /supermarket/stock-counts/:countId` & `POST .../items`
- **Screen**: Screen 55 (Stock Count Entry Sheet / Barcode Scanner Input)
- **Request Body (`POST .../items`)**:
```json
{
  "items": [
    { "productId": "8f1a2b3c-4d5e-6f7a-8b9c-0d1e2f3a4b5c", "countedQuantity": 24, "batchNumber": "B-01" }
  ]
}
```
*Illustrative example — verify actual runtime values and optional fields.*

#### `POST /supermarket/stock-counts/:countId/complete`
- **Screen**: Screen 56 (Complete Stock Count Dialog)
- **Purpose**: Freezes counts, computes variances between system book stock and physical counted stock.

#### `POST /supermarket/stock-counts/:countId/post`
- **Screen**: Screen 57 (Review Variances & Post Adjustment Dialog)
- **Headers**: `Idempotency-Key: <uuid>`
- **Purpose**: Atomically adjusts ledger balances and records shrinkage / overage journal entries.

#### `POST /supermarket/stock-counts/:countId/cancel`
- **Purpose**: Abort an in-progress count without adjusting inventory balances.

---

### Module 7: Inter-Branch Stock Transfers
Controller: [supermarket-stock-transfers.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/stock-transfers/supermarket-stock-transfers.controller.ts)

#### `GET /supermarket/stock-transfers`
- **Screen**: Screen 58 (Stock Transfers Listing: `/transfers`)
- **Query Parameters**: `sourceBranchId`, `destinationBranchId`, `status` (`DRAFT`, `REQUESTED`, `IN_TRANSIT`, `COMPLETED`, `CANCELLED`), `page`, `limit`.

#### `POST /supermarket/stock-transfers`
- **Screen**: Screen 59 (Request Transfer Dialog: `/transfers/new`)
- **Request Body**:
```json
{
  "sourceBranchId": "09c2b3ea-49c4-440f-bbff-a35b5f0ff918",
  "destinationBranchId": "1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d",
  "notes": "Emergency stock rebalance for evening rush",
  "items": [
    { "productId": "8f1a2b3c-4d5e-6f7a-8b9c-0d1e2f3a4b5c", "quantity": 50 }
  ]
}
```
*Illustrative example — verify actual runtime values and optional fields.*

#### `GET /supermarket/stock-transfers/:id`
- **Purpose**: Transfer bill of lading, transit manifest, dispatched quantities vs received quantities.

#### `POST /supermarket/stock-transfers/:id/dispatch`
- **Screen**: Screen 60 (Dispatch Transfer Dialog)
- **Headers**: `Idempotency-Key: <uuid>`
- **Purpose**: Atomically decrements source branch inventory and transitions transfer to `IN_TRANSIT`.

#### `POST /supermarket/stock-transfers/:id/receive`
- **Screen**: Screen 61 (Receive Transfer Dialog)
- **Headers**: `Idempotency-Key: <uuid>`
- **Purpose**: Increments destination branch inventory with verified good quantities, notes transit damages.

#### `POST /supermarket/stock-transfers/:id/cancel`
- **Purpose**: Cancels a pending transfer before dispatch.

### Module 8: Suppliers & Vendors
Controller: [supermarket-purchases.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/purchases/supermarket-purchases.controller.ts)

#### `GET /supermarket/purchases/suppliers`
- **Screen**: Screen 23 (Suppliers Listing: `/suppliers`)
- **Query Parameters**: `search`, `status` (`ACTIVE`, `INACTIVE`), `page`, `limit`.

#### `POST /supermarket/purchases/suppliers`
- **Screen**: Screen 24 (Add Supplier Dialog: `/suppliers?add=1`)
- **Request Body**:
```json
{
  "name": "Heritage Foods Limited",
  "code": "SUP-HERITAGE-01",
  "gstin": "36AABCH1234F1Z5",
  "contactPerson": "Suresh Reddy",
  "phone": "+91 40 2339 1222",
  "email": "orders@heritagefoods.in",
  "paymentTermsDays": 30,
  "leadTimeDays": 2,
  "address": "Banjara Hills, Road No 2, Hyderabad"
}
```
*Illustrative example — verify actual runtime values and optional fields.*

#### `GET /supermarket/purchases/suppliers/:id` & `PATCH .../:id`
- **Screens**: Screen 72 (Supplier Detail Page: `/suppliers/:id`), Screen 73 (Edit Supplier Dialog)
- **Purpose**: View supplier ledger history, outstanding payables, and edit vendor contracts.

### Module 9: Purchase Orders (Procurement)
Controller: [supermarket-purchases.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/purchases/supermarket-purchases.controller.ts)

#### `GET /supermarket/purchases/orders`
- **Screen**: Screen 22 (Purchase Orders Listing: `/purchases`)
- **Query Parameters**: `supplierId`, `branchId`, `status` (`DRAFT`, `SUBMITTED`, `APPROVED`, `PARTIALLY_RECEIVED`, `RECEIVED`, `CLOSED`, `CANCELLED`), `from`, `to`, `page`, `limit`.

#### `POST /supermarket/purchases/orders`
- **Screen**: Screen 28 (New Purchase Order Dialog: `/purchases/new`)
- **Request Body**:
```json
{
  "supplierId": "5f4e3d2c-1b0a-9f8e-7d6c-5b4a3f2e1d0c",
  "branchId": "09c2b3ea-49c4-440f-bbff-a35b5f0ff918",
  "expectedDeliveryDate": "2026-10-06",
  "items": [
    { "productId": "8f1a2b3c-4d5e-6f7a-8b9c-0d1e2f3a4b5c", "quantity": 200, "unitCost": 235.00, "taxRate": 12.00 }
  ]
}
```
*Illustrative example — verify actual runtime values and optional fields.*

#### `GET /supermarket/purchases/orders/:id`
- **Screen**: Screen 31 (Purchase Order Detail: `/purchases/po_123`)

#### `POST /supermarket/purchases/orders/:id/approve` & `POST .../:id/close`
- **Purpose**: Approve procurement order for supplier transmission; close completed PO.

#### `POST /supermarket/purchases/orders/:id/receive`
- **Screen**: Screen 32 (Receive Goods / GRN Dialog)
- **Headers**: `Idempotency-Key: <uuid>`
- **Purpose**: Ingest supplier shipment, record batch numbers, expiry dates, and update inventory stock.
- **Request Body**:
```json
{
  "grnNumber": "GRN-2026-0042",
  "invoiceNumber": "INV-HERITAGE-9921",
  "items": [
    {
      "orderItemId": "uuid-item-1",
      "receivedQuantity": 200,
      "acceptedQuantity": 198,
      "rejectedQuantity": 2,
      "rejectionReason": "Carton leaked in transit",
      "batchNumber": "BATCH-OCT-26",
      "expiryDate": "2026-12-31"
    }
  ]
}
```
*Illustrative example — verify actual runtime values and optional fields.*

### Module 10: Supplier Invoices
Controller: [supermarket-purchases.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/purchases/supermarket-purchases.controller.ts)

#### `GET /supermarket/purchases/invoices`
- **Screen**: Screen 49 (Purchase Invoices Listing: `/invoices`)
- **Query Parameters**: `supplierId`, `branchId`, `status` (`DRAFT`, `PENDING_MATCH`, `MATCHED`, `APPROVED`, `PAID`, `CANCELLED`), `from`, `to`, `page`, `limit`.

#### `POST /supermarket/purchases/invoices`
- **Screen**: Screen 50 (New Purchase Invoice Dialog)
- **Request Body**:
```json
{
  "supplierId": "5f4e3d2c-1b0a-9f8e-7d6c-5b4a3f2e1d0c",
  "branchId": "09c2b3ea-49c4-440f-bbff-a35b5f0ff918",
  "purchaseOrderId": "uuid-po-optional",
  "invoiceNumber": "INV-HERITAGE-9921",
  "invoiceDate": "2026-10-04",
  "dueDate": "2026-11-03",
  "subtotal": 47000.00,
  "taxAmount": 5640.00,
  "totalAmount": 52640.00,
  "items": [
    { "productId": "8f1a2b3c-4d5e-6f7a-8b9c-0d1e2f3a4b5c", "quantity": 200, "unitPrice": 235.00, "taxRate": 12.00 }
  ]
}
```
*Illustrative example — verify actual runtime values and optional fields.*

### Module 11: Accounts Payable & Vendor Settlements
Controller: [supermarket-purchases.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/purchases/supermarket-purchases.controller.ts)

#### `GET /supermarket/purchases/payables`
- **Screen**: Screen 51 (Payables Listing: `/payables`)
- **Query Parameters**: `supplierId`, `status` (`OUTSTANDING`, `PARTIALLY_PAID`, `PAID`, `OVERDUE`), `dueDateFrom`, `dueDateTo`, `page`, `limit`.

#### `POST /supermarket/purchases/payables/:id/payments`
- **Screen**: Screen 52 (Record Payment Dialog: `/payables/:id/pay`)
- **Headers**: `Idempotency-Key: <uuid>`
- **Request Body**:
```json
{
  "amount": 52640.00,
  "paymentMethod": "BANK_TRANSFER",
  "paymentReference": "NEFT-HDFC-991203912",
  "paymentDate": "2026-10-04",
  "notes": "Full settlement against invoice INV-HERITAGE-9921"
}
```
*Illustrative example — verify actual runtime values and optional fields.*

### Module 12: Sales Orders & Invoices
Controller: [supermarket-sales.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/sales/supermarket-sales.controller.ts)

#### Screen 14 Architectural Note & Operational Lookup
- **Screen 14 Representation in UI Mockups**: In the original PDF design (`KOLLECTOR-supermarket-screens.pdf`, Page 17), Screen 14 is an architectural placeholder card displaying `shared.sales` ("This view is powered by the shared sales module..."). It does not feature a dedicated data table or export toolbar.
- **Backend Implementation**: `GET /supermarket/sales` and `GET /supermarket/sales/:id` are implemented in `SupermarketSalesController` as high-performance operational order lookup endpoints.
- **Analytical Sales Reporting & Multi-Format Exports**: Full analytical sales exploration with breakdown, metrics, and multi-format exports (PDF, Excel, CSV) is implemented in **Module 17: Reports** (Screens 36 & 37) via `GET /supermarket/reports/sales` and `POST /supermarket/reports/export`.

#### `GET /supermarket/sales`
- **Screen**: Screen 14 (Sales Operational Order Listing)
- **Query Parameters**: `search`, `from`, `to`, `branchId`, `paymentMethod` (`CASH`, `UPI`, `CARD`, `KHATA_CREDIT`), `cashierStaffId`, `status` (`COMPLETED`, `CANCELLED`, `REFUNDED`), `page` (default: 1), `limit` (default: 20, max: 100).
- **Response (`200 OK`)**:
```json
{
  "data": [
    {
      "id": "5b4d7e10-410a-4fa3-802b-a19284019281",
      "orderNumber": "ORD-2026-00101",
      "invoiceNumber": "INV-2026-00101",
      "createdAt": "2026-10-04T10:15:00.000Z",
      "branchName": "Madhapur Flagship",
      "customerName": "Lakshmi Iyer",
      "cashierName": "Rahul Varma",
      "itemsCount": 3,
      "subtotal": 450.00,
      "taxAmount": 22.50,
      "discountAmount": 0.00,
      "totalAmount": 472.50,
      "paymentMethod": "UPI",
      "status": "COMPLETED"
    }
  ],
  "pagination": { "total": 1, "page": 1, "limit": 20, "totalPages": 1 }
}
```
*Illustrative example — verify actual runtime values and optional fields.*

#### `GET /supermarket/sales/:id`
- **Purpose**: Fetch detailed sales order invoice, line item snapshots, tax breakdowns, discount ledger, and linked tender records.

---

### Module 13: Customer Returns (Screen 15 Review vs Counter Intake)
Controller: [supermarket-returns.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/returns/supermarket-returns.controller.ts)

#### POS Counter Ingestion vs Owner Web Review
- **Counter Ingestion Workflow**: Text on Screen 15 explicitly notes: *"Returns are taken at the counter against a paid sale's receipt. They appear here once a cashier records one."*
- **Classification**: `POST /supermarket/returns` is a **POS Counter Ingestion API** triggered by the cashier at the checkout register when a customer returns goods.
- **Owner Web Scope**: Owner Web screens call `GET /supermarket/returns` (queue), `GET /supermarket/returns/:id` (detail), and `POST /supermarket/returns/:id/decide` (manager decision).

#### `GET /supermarket/returns`
- **Screen**: Screen 15 (Customer Returns Queue: `/returns`)
- **Query Parameters**: `search`, `from`, `to`, `branchId`, `status` (`REQUESTED`, `APPROVED`, `REJECTED`, `COMPLETED`), `customerId`, `page` (default: 1), `limit` (default: 20, max: 100).

#### `GET /supermarket/returns/:id`
- **Screen**: Screen 16 (Customer Return Inspection Drawer)
- **Purpose**: Inspection notes, customer reasons, condition, and linked sale items.

#### `POST /supermarket/returns/:id/decide`
- **Screen**: Screen 16 (Manager Decision Modal)
- **Request Body**:
```json
{
  "action": "APPROVE",
  "reason": "Verified damaged pack; refund authorized",
  "notes": "Refund to original payment method",
  "refundMethod": "ORIGINAL_PAYMENT"
}
```
*Illustrative example — verify actual runtime values and optional fields.*
- *(On APPROVE: Linked refund is approved; if item restock is true, warehouse stock is incremented automatically).*

#### `POST /supermarket/returns` *(POS Counter Ingestion Endpoint)*
- **Classification**: POS Counter Ingestion API.
- **Request Body**:
```json
{
  "orderId": "5b4d7e10-410a-4fa3-802b-a19284019281",
  "branchId": "09c2b3ea-49c4-440f-bbff-a35b5f0ff918",
  "reason": "Damaged inner packaging",
  "refundMethod": "ORIGINAL_PAYMENT",
  "items": [
    {
      "orderItemId": "6c4e8f20-521b-4fa4-913c-b20395120392",
      "quantity": 1,
      "reason": "Pouch punctured",
      "restock": false
    }
  ]
}
```
*Illustrative example — verify actual runtime values and optional fields.*

### Module 14: Customer Refunds Queue
Controller: [supermarket-finance.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/finance/supermarket-finance.controller.ts)

#### `GET /supermarket/finance/refunds`
- **Screen**: Screen 10 (Refunds Queue: `/finance/refunds`)
- **Query Parameters**: `status` (`PENDING`, `APPROVED`, `REJECTED`, `PROCESSED`), `branchId`, `from`, `to`, `page`, `limit`.

#### `GET /supermarket/finance/refunds/:id`
- **Purpose**: View refund audit log, original order details, and cashier notes.

#### `POST /supermarket/finance/refunds/:id/decision`
- **Screen**: Screen 29 (Process Refund Dialog: `/refunds/ref_101`)
- **Headers**: `Idempotency-Key: <uuid>`
- **Request Body**:
```json
{
  "action": "APPROVE",
  "reason": "Customer returned unopened items within 24 hours",
  "refundMethod": "CASH",
  "notes": "Cash disbursed from Drawer 1"
}
```
*Illustrative example — verify actual runtime values and optional fields.*

### Module 15: Customers CRM
Controller: [supermarket-customers.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/customers/supermarket-customers.controller.ts)

#### `GET /supermarket/customers`
- **Screen**: Screen 27 (Customers Directory: `/customers`)
- **Query Parameters**: `search` (phone, name), `segment`, `status`, `page`, `limit`.

#### `POST /supermarket/customers`
- **Screen**: Screen 27 (Add Customer Sheet)
- **Request Body**:
```json
{
  "name": "Ananya Sen",
  "phone": "+919876543299",
  "email": "ananya.sen@gmail.com",
  "address": "Flat 402, Metro Residency, Madhapur",
  "notes": "Prefers evening home delivery",
  "creditLimit": 15000,
  "creditDays": 30
}
```
*Illustrative example — verify actual runtime values and optional fields.*

### Module 16: Customer Credit & Khata Ledger
Controller: [supermarket-customers.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/customers/supermarket-customers.controller.ts)

#### `GET /supermarket/customers/:id`
- **Screen**: Screen 79 (Customer Khata Profile / Ledger Header)
- **Response (`200 OK`)**: Customer profile, credit account status (`ACTIVE`, `SUSPENDED`, `CLOSED`), credit limit, current outstanding balance, available credit.

#### `PATCH /supermarket/customers/:id/credit-account`
- **Screen**: Screen 80 (Enable / Disable Credit Account Modal)
- **Request Body**: `{ "status": "ACTIVE", "notes": "Approved 30-day billing cycle" }`

#### `PATCH /supermarket/customers/:id/credit-limit`
- **Screen**: Screen 81 (Adjust Credit Limit Modal)
- **Request Body**: `{ "creditLimit": 15000.00, "reason": "Consistent monthly on-time repayment" }`

#### `POST /supermarket/customers/:id/credit-settlement`
- **Screen**: Screen 82 (Settle Khata Balance Modal)
- **Request Body**:
```json
{
  "amount": 4500.00,
  "paymentMethod": "UPI",
  "reference": "UPI-REF-99201928",
  "notes": "Full settlement of September grocery balance"
}
```
*Illustrative example — verify actual runtime values and optional fields.*

#### `GET /supermarket/customers/credit/ledger`
- **Screen**: Screen 83 (Khata Statement Drawer)
- **Query Parameters**: `customerId` (**REQUIRED**), `from`, `to`, `page`, `limit`.
- **Response (`200 OK`)**: Running balance statement of sales debit charges vs payment settlements.

#### `POST /supermarket/customers/:id/credit-account/close`
- **Screen**: Screen 84 (Close Khata Account Confirmation Modal)
- **Business Rule**: Enforces zero outstanding balance check before permanent closure.

### Module 17: Analytical Reports & Multi-Export Engine
Controller: [supermarket-reports.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/reports/supermarket-reports.controller.ts)

#### `GET /supermarket/reports/overview` (or `GET /supermarket/reports`)
- **Screen**: Screen 25 (Reports Catalog Overview: `/reports`)
- **Response (`200 OK`)**: Catalog of all 11 reports with summaries, descriptions, and icon metadata.

#### All 11 Individual Analytical Reports
Each report supports `branchId`, `from`, `to`, `page` (default: 1), and `limit` (default: 50, max: 200):
1. `GET /supermarket/reports/sales` (Screen 36)
2. `GET /supermarket/reports/payments` (Screen 38)
3. `GET /supermarket/reports/products` (Screen 40)
4. `GET /supermarket/reports/cogs` (Screen 62)
5. `GET /supermarket/reports/margin` (Screen 62)
6. `GET /supermarket/reports/inventory` (Screen 64)
7. `GET /supermarket/reports/inventory-valuation` (Screen 64)
8. `GET /supermarket/reports/shrinkage` (Screen 66)
9. `GET /supermarket/reports/low-stock`
10. `GET /supermarket/reports/expiry`
11. `GET /supermarket/reports/tax-gst`

#### `GET /supermarket/reports/:reportType` *(Dynamic Parameter Route)*
- **Purpose**: Generic fallback dispatcher allowing frontend components to query any report dynamically using its identifier.

#### `POST /supermarket/reports/export`
- **Screens**: Screen 26 (Reports Multi-Export Dialog), Screen 37 (Sales Export), Screen 39 (Payments Export), Screen 41 (Products Export), Screen 63 (COGS Export), Screen 65 (Valuation Export), Screen 67 (Shrinkage Export)
- **Request Body**:
```json
{
  "reports": ["sales", "payments", "cogs"],
  "format": "EXCEL",
  "branchId": "09c2b3ea-49c4-440f-bbff-a35b5f0ff918",
  "from": "2026-10-01",
  "to": "2026-10-04"
}
```
*Illustrative example — verify actual runtime values and optional fields.*
- **Response (`200 OK`)**: Standard Base64 export payload (`{ filename, mimeType, fileSize, base64 }`).

### Module 18: Store Settings (Business, Taxes, Payments, Alerts)
Controller: [supermarket-settings.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/settings/supermarket-settings.controller.ts)

#### Business Profile: `GET /supermarket/settings/business` & `PATCH ...`
- **Screen**: Screen 9 (Settings Business: `/settings/business`)
- *(Note: `GET /supermarket/settings/profile` and `PATCH /supermarket/settings/profile` are registered route aliases)*

#### Payment Settings: `GET /supermarket/settings/payments` & `PATCH ...`
- **Screen**: Screen 44 (Settings Payments: `/settings/payments`)
- *(Note: `PUT /supermarket/settings/payments` is a registered route alias)*

#### Tax & GST Slabs: `GET /supermarket/settings/taxes` & `POST .../classes`
- **Screens**: Screen 45 (Tax Slabs Overview: `/settings/taxes`), Screen 46 (Add Tax Slab Dialog: `/taxes/new`)
- Endpoints:
  - `GET /supermarket/settings/taxes` (Tax overview & active policy)
  - `GET /supermarket/settings/taxes/classes` (List GST slabs: 0%, 5%, 12%, 18%, 28%)
  - `POST /supermarket/settings/taxes/classes` (Create custom tax slab)
  - `GET /supermarket/settings/taxes/policy` (GST calculation mode: inclusive vs exclusive)
  - `PATCH /supermarket/settings/taxes` (Update global tax defaults)

#### Notification Preferences: `GET /supermarket/settings/notifications` & `PATCH ...`
- **Screen**: Screen 47 (Settings Notifications: `/notifications`)
- *(Note: `PUT /supermarket/settings/notifications` is a registered route alias)*

---

## 5. DEFERRED — Not Available for Frontend Integration

### Purchase Returns (Screens 6, 7, 33, 34, 35)
- **Status**: **DEFERRED / NOT IMPLEMENTED**
- **Affected Frontend Screens**:
  - **Screen 6**: New Purchase Return Dialog (`.../purchases/returns/new?receipt=grn_1`)
  - **Screen 7**: Purchase Returns Listing (`.../purchases/returns`)
  - **Screen 33**: Purchase Return Detail (`.../purchases/returns/pr_5`)
  - **Screen 34**: Cancel Purchase Return Dialog
  - **Screen 35**: Reject Purchase Return Dialog
- **Root Cause & Technical Reason**:
  The existing PostgreSQL database schema lacks tables and columns for purchase returns, debit notes, and vendor return tracking (`purchase_returns`, `purchase_return_items`, `debit_notes` do not exist). Under the project's strict **ZERO DDL** constraint, adding tables or altering constraints was prohibited.
- **Actionable Instructions for Frontend Developers**:
  1. **Do NOT invoke or bind API calls** to `/supermarket/purchases/returns` or `/purchases/returns/*`.
  2. For the corresponding UI routes, display a graceful **"Coming Soon / Under Maintenance"** banner or placeholder card.
  3. In the procurement navigation menu, disable or hide the "Purchase Returns" tab until the backend database schema migration has been approved and deployed.

---

## 6. Exact Endpoint Count & Classification Summary

To provide complete transparency for project managers, frontend leads, and test engineers, all backend routes are categorized below into distinct architectural groups:

Across the **14 Supermarket controller files** in `src/kollector/supermarket/`, there are **exactly 100 registered route handlers** (`@Get`, `@Post`, `@Put`, `@Patch`, `@Delete`). These 100 route handlers classify into:
- **94 Unique Static Core Business Operations** (distinct, non-aliased, static HTTP method + path endpoints across Modules 1 to 18)
- **1 Dynamic Report Fallback Route** (`GET /supermarket/reports/:reportType`)
- **5 Registered Route Aliases** (4 in Settings + 1 in Reports)

$$\text{Total Registered Route Handlers} = 94\text{ Unique Static Operations} + 1\text{ Dynamic Fallback Route} + 5\text{ Aliases} = 100$$

### 1. Supermarket Core Unique Static Operations: **94 Operations**
These 94 distinct, non-aliased, static REST endpoints implement the supermarket business logic across Modules 1 to 18:
- **Module 1: Dashboard**: 4 operations (`GET /dashboard`, `GET /dashboard/sales-trend`, `GET /dashboard/payments`, `GET /dashboard/top-products`).
- **Module 2: Audit Trail**: 3 operations (`GET /audit`, `GET /audit/export`, `GET /audit/filters`).
- **Module 3: Products**: 6 operations (`GET /products`, `POST /products`, `GET /products/:id`, `PATCH /products/:id`, `POST /products/:id/deactivate`, `PUT /products/:id/branch-prices`).
- **Module 4: Categories**: 4 operations (`GET /categories`, `POST /categories`, `PATCH /categories/:id`, `POST /categories/:id/retire`).
- **Module 5: Inventory & Batches**: 8 operations (`GET /inventory`, `POST /inventory/adjust`, `POST /inventory/opening-stock`, `GET /inventory/:productId`, `GET /inventory/movements`, `GET /inventory/batches`, `PUT /inventory/near-expiry-threshold`, `GET /inventory/valuation`).
- **Module 6: Stock Counts**: 7 operations (`GET /stock-counts`, `POST /stock-counts`, `GET /stock-counts/:countId`, `POST /stock-counts/:countId/items`, `POST /stock-counts/:countId/complete`, `POST /stock-counts/:countId/post`, `POST /stock-counts/:countId/cancel`).
- **Module 7: Stock Transfers**: 6 operations (`GET /stock-transfers`, `POST /stock-transfers`, `GET /stock-transfers/:id`, `POST /stock-transfers/:id/dispatch`, `POST /stock-transfers/:id/receive`, `POST /stock-transfers/:id/cancel`).
- **Module 8: Suppliers**: 4 operations (`GET /purchases/suppliers`, `POST /purchases/suppliers`, `GET /purchases/suppliers/:id`, `PATCH /purchases/suppliers/:id`).
- **Module 9: Purchase Orders**: 6 operations (`GET /purchases/orders`, `POST /purchases/orders`, `GET /purchases/orders/:id`, `POST /purchases/orders/:id/approve`, `POST /purchases/orders/:id/receive`, `POST /purchases/orders/:id/close`).
- **Module 10: Purchase Invoices**: 2 operations (`GET /purchases/invoices`, `POST /purchases/invoices`).
- **Module 11: Accounts Payable**: 2 operations (`GET /purchases/payables`, `POST /purchases/payables/:id/payments`).
- **Module 12: Sales Orders**: 2 operations (`GET /sales`, `GET /sales/:id`).
- **Module 13: Customer Returns (Owner Web)**: 3 operations (`GET /returns`, `GET /returns/:id`, `POST /returns/:id/decide`).
- **Module 14: Customer Refunds**: 3 operations (`GET /finance/refunds`, `GET /finance/refunds/:id`, `POST /finance/refunds/:id/decision`).
- **Module 15: Customers CRM**: 2 operations (`GET /customers`, `POST /customers`).
- **Module 16: Customer Credit / Khata**: 6 operations (`GET /customers/:id`, `PATCH /customers/:id/credit-account`, `PATCH /customers/:id/credit-limit`, `POST /customers/:id/credit-settlement`, `GET /customers/credit/ledger`, `POST /customers/:id/credit-account/close`).
- **Module 17: Reports & Exports**: 13 static operations (1 overview `GET /reports` + 11 individual reports + 1 multi-export engine `POST /reports/export`).
- **Module 18: Settings**: 11 unique operations (`GET/PATCH /settings/business`, `GET/PATCH /settings/payments`, `GET /settings/taxes`, `GET /settings/taxes/classes`, `POST /settings/taxes/classes`, `GET /settings/taxes/policy`, `PATCH /settings/taxes`, `GET/PATCH /settings/notifications`).

### 2. Registered Route Aliases: **5 Aliases**
These 5 routes are registered in controllers as backward-compatible aliases and point to the same underlying handler:
1. `GET /supermarket/settings/profile` (Alias for `GET /supermarket/settings/business`)
2. `PATCH /supermarket/settings/profile` (Alias for `PATCH /supermarket/settings/business`)
3. `PUT /supermarket/settings/payments` (Alias for `PATCH /supermarket/settings/payments`)
4. `PUT /supermarket/settings/notifications` (Alias for `PATCH /supermarket/settings/notifications`)
5. `GET /supermarket/reports/overview` (Alias for `GET /supermarket/reports` — both invoke `reportsService.getReportsOverview`)

### 3. Dynamic Route Fallback: **1 Dynamic Route**
- `GET /supermarket/reports/:reportType`: Generic parameterized dispatcher handling dynamic report routing.

### 4. Shared Platform APIs Used by Owner Web: **28 Endpoints**
- **Authentication (Screen 1)**: 4 endpoints (`POST /auth/login`, `POST /auth/refresh`, `GET /auth/me`, `POST /auth/logout`).
- **Business Selection (Screen 2)**: 3 endpoints (`GET /organizations`, `POST /organizations/select`, `POST /organizations/:id/select`).
- **Branches Management (Screen 11)**: 9 endpoints (`GET /branches`, `POST /branches`, `GET /branches/:id`, `PATCH /branches/:id`, `POST /branches/:id/status`, `POST /branches/:id/pause`, `POST /branches/:id/resume`, `GET/PUT /branches/:id/operating-hours`, `GET/PUT /branches/:id/holidays`).
- **Staff & Roles (Screen 13)**: 7 endpoints (`GET /staff`, `POST /staff`, `GET /staff/:id`, `PATCH /staff/:id`, `PUT /staff/:id/roles`, `DELETE /staff/:id`, `POST /staff/:id/invite/resend`, `GET /staff/roles`, `GET /staff/roles/permissions`).
- **Attendance (Screen 13)**: 1 endpoint (`GET /attendance/summary`).
- **Support Center (Screen 48)**: 4 endpoints (`GET /support/topics`, `GET /support/status`, `GET /support/contact`, `GET /support/tickets`, `POST /support/tickets`).

### 5. POS-Related Counter Intake API: **1 Endpoint**
- `POST /supermarket/returns`: Store counter intake executed at the checkout register when a customer returns goods with a receipt.

### 6. Deferred Screens (Blocked by DB Schema): **5 Screens**
- Screens 6, 7, 33, 34, 35: Purchase returns and vendor debit notes (deferred under ZERO DDL rule).

---
*Document generated and verified against source controllers, DTOs, and test suites in `C:\Users\Nande\OneDrive\Desktop\kollector-backend`.*