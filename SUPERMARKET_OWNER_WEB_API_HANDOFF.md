# Kollector Supermarket Owner Web — Complete API Handoff Document

> **Authoritative Specification for Frontend Integration**  
> **Source Workspace:** `C:\Users\Nande\OneDrive\Desktop\kollector-backend`  
> **Scope:** Supermarket Owner Web (Screens 1 to 84 across Pages 4–87 of `KOLLECTOR-supermarket-screens.pdf`).  
> **Exclusions:** POS Counter screens (Screens 85–100, Pages 88–104), Restaurant-only business APIs.  
> **Purchase Returns:** Fully implemented across Screens 6, 7, 33, 34, 35 following authorized schema migration and complete Maker-Checker RBAC workflow.  
> **Backend Architecture:** NestJS + TypeScript + Raw SQL (`DatabaseService`) on PostgreSQL `kollector`.  
> **Shared Infrastructure:** 7 distinct shared controller files (`auth`, `organization`, `branches`, `staff`, `staff-roles`, `attendance`, `support`) hosting 54 registered route handlers (32 utilized by Owner Web).  
> **Screen Coverage Breakdown:** Exactly 84 Screens (82 Fully Implemented, 2 Implemented with Limitations, 0 Deferred, 0 Standalone Gaps).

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
   - [Authentication & Session Lifecycle (Screens 1 & 47)](#authentication--session-lifecycle-screens-1--47)
   - [Business & Organization Selection (Screen 2)](#business--organization-selection-screen-2)
   - [Branches Directory & Schedules (Screen 11)](#branches-directory--schedules-screen-11)
   - [Staff Management, RBAC & Authentication Lifecycle (Screens 1 & 13)](#staff-management-rbac--authentication-lifecycle-screens-1--13)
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
   - [Module 9b: Purchase Returns & Vendor Debit Notes (Screens 6, 7, 33, 34, 35)](#module-9b-purchase-returns--vendor-debit-notes-screens-6-7-33-34-35)
   - [Module 10: Supplier Invoices](#module-10-supplier-invoices)
   - [Module 11: Accounts Payable & Vendor Settlements](#module-11-accounts-payable--vendor-settlements)
   - [Module 12: Sales Orders & Invoices](#module-12-sales-orders--invoices)
   - [Module 13: Customer Returns (Review Queue & Counter Intake)](#module-13-customer-returns-review-queue--counter-intake)
   - [Module 14: Customer Refunds Queue](#module-14-customer-refunds-queue)
   - [Module 15: Customers CRM](#module-15-customers-crm)
   - [Module 16: Customer Credit & Khata Ledger](#module-16-customer-credit--khata-ledger)
   - [Module 17: Analytical Reports & Multi-Export Engine](#module-17-analytical-reports--multi-export-engine)
   - [Module 18: Store Settings (Business, Taxes, Payments, Alerts)](#module-18-store-settings-business-taxes-payments-alerts)
5. [Completed & Reconciled Modules (Previously Deferred)](#5-completed--reconciled-modules-previously-deferred)
   - [Purchase Returns & Vendor Debit Notes (Screens 6, 7, 33, 34, 35) — IMPLEMENTED](#purchase-returns--vendor-debit-notes-screens-6-7-33-34-35--implemented)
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
- Tokens are obtained via `POST /auth/login` (or `/api/v1/auth/login`) or via the OTP flow (`POST /auth/otp/request` followed by `POST /auth/otp/verify`).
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
| `/supermarket/customers` | GET | `page` (1) | `limit` (20, max 100) | `search`, `segment`, `status`, `hasKhata` | `{ data: [...], pagination: { total, page, limit, totalPages } }` |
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
  - `POST /supermarket/stock-counts/:countId/approve`
  - `POST /supermarket/customers/:id/payments`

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

This matrix maps all 84 Supermarket Owner Web screen captures from `KOLLECTOR-supermarket-screens.pdf` (Screens 1 to 84 across Pages 4–87) directly to their implementing backend REST endpoints:

| Screen # | PDF Page | UI Screen Name & Route Path | Primary Backend API Endpoints | Implementation Status |
| :---: | :---: | :--- | :--- | :---: |
| **1** | 4 | Owner sign-in (`/sign-in/owner`) | `POST /auth/login`, `POST /auth/refresh`, `GET /auth/me`, `POST /auth/logout` | Reuses Shared Auth |
| **2** | 5 | Choose business (`/businesses`) | `GET /organizations`, `POST /organizations/select`, `POST /organizations` | Reuses Shared Business |
| **3** | 6 | PO-000001 purchase order detail (`.../purchases/orders/po_seed`) | `GET /supermarket/purchases/orders/:id` | Implemented |
| **4** | 7 | PO-000001 — Record invoice dialog | `POST /supermarket/purchases/invoices` | Implemented |
| **5** | 8 | PO-000001 — Close order… dialog | `POST /supermarket/purchases/orders/:id/close` | Implemented |
| **6** | 9 | New purchase return (`.../purchases/returns/new?receipt=grn_1`) | `GET /supermarket/purchases/returns/context?receiptId={id}`, `POST /supermarket/purchases/returns` | Implemented |
| **7** | 10 | Purchases return list (`.../purchases/returns`) | `GET /supermarket/purchases/returns` | Implemented |
| **8** | 11 | Good evening, Kavya (Dashboard) (`.../dashboard`) | `GET /supermarket/dashboard`, `GET .../dashboard/sales-trend`, `GET .../dashboard/payments`, `GET .../dashboard/top-products` | Implemented |
| **9** | 12 | Settings business (`.../settings/business`) | `GET /supermarket/settings/business`, `PATCH /supermarket/settings/business` | Implemented |
| **10** | 13 | Refunds queue (`.../finance/refunds`) | `GET /supermarket/finance/refunds`, `GET /supermarket/finance/refunds/:id`, `POST .../decision` | Implemented |
| **11** | 14 | Branches directory (`.../branches`) | `GET /branches`, `POST /branches`, `GET /branches/:id`, `PATCH /branches/:id`, `GET/PUT .../operating-hours` | Reuses Shared Branches |
| **12** | 15 | Products directory (`.../products`) | `GET /supermarket/products`, `POST .../:id/deactivate` | Implemented |
| **13** | 16 | Staff directory (`.../staff`) | `GET /staff`, `POST /staff`, `GET /staff/:id`, `PATCH /staff/:id`, `PUT .../:id/roles`, `DELETE /staff/:id`, `GET /attendance/summary` | Reuses Shared Staff |
| **14** | 17 | Sales list placeholder (`.../sales`) | `GET /supermarket/sales`, `GET /supermarket/sales/:id` *(Lookup API; reporting via `/supermarket/reports/sales`)* | Implemented (Lookup API) |
| **15** | 18 | Customer returns queue (`.../returns`) | `GET /supermarket/returns`, `GET /supermarket/returns/:id`, `POST .../:id/decide`, `POST /supermarket/returns` | Implemented |
| **16** | 19 | Inventory stock list (`.../inventory`) | `GET /supermarket/inventory`, `POST /supermarket/inventory/adjust` | Implemented |
| **17** | 20 | Inventory — Adjust Toned Milk 1L dialog | `POST /supermarket/inventory/adjust`, `GET /supermarket/inventory/:productId` | Implemented |
| **18** | 21 | Inventory — Adjust Paneer 200g dialog | `POST /supermarket/inventory/adjust`, `GET /supermarket/inventory/:productId` | Implemented |
| **19** | 22 | Inventory — Adjust Detergent Powder 1kg dialog | `POST /supermarket/inventory/adjust`, `GET /supermarket/inventory/:productId` | Implemented |
| **20** | 23 | Inventory — Adjust Basmati Rice dialog | `POST /supermarket/inventory/adjust`, `GET /supermarket/inventory/:productId` | Implemented |
| **21** | 24 | Inventory — Adjust Bath Soap 100g dialog | `POST /supermarket/inventory/adjust`, `GET /supermarket/inventory/:productId` | Implemented |
| **22** | 25 | Purchases orders list (`.../purchases`) | `GET /supermarket/purchases/orders` | Implemented |
| **23** | 26 | Suppliers list (`.../suppliers`) | `GET /supermarket/purchases/suppliers` | Implemented with Limitations *(Listing/filters supported; row Edit action is NOT IMPLEMENTED / BACKEND GAP)* |
| **24** | 27 | Suppliers — Add supplier dialog (`.../suppliers?add=1`) | `POST /supermarket/purchases/suppliers` | Implemented |
| **25** | 28 | Reports catalog overview (`.../reports`) | `GET /supermarket/reports` (or alias `GET /supermarket/reports/overview`) | Implemented |
| **26** | 29 | Reports — Export several dialog | `POST /supermarket/reports/export` | Implemented |
| **27** | 30 | Customers directory (`.../customers`) | `GET /supermarket/customers`, `POST /supermarket/customers` | Implemented |
| **28** | 31 | Audit log (`.../audit`) | `GET /supermarket/audit`, `GET /supermarket/audit/filters`, `GET /supermarket/audit/export` | Implemented |
| **29** | 32 | Supplier invoices list (`.../purchases/invoices`) | `GET /supermarket/purchases/invoices` | Implemented |
| **30** | 33 | Supplier invoices — Record invoice dialog | `POST /supermarket/purchases/invoices` | Implemented |
| **31** | 34 | Payables list (`.../purchases/payables`) | `GET /supermarket/purchases/payables` | Implemented |
| **32** | 35 | Payables — Pay DD-7781 dialog | `POST /supermarket/purchases/payables/:id/payments` | Implemented |
| **33** | 36 | Purchase return PR-000001 detail | `GET /supermarket/purchases/returns/:id`, `POST /supermarket/purchases/returns/:id/approve` | Implemented |
| **34** | 37 | Purchase return PR-000001 — Cancel return… dialog | `POST /supermarket/purchases/returns/:id/cancel` | Implemented |
| **35** | 38 | Purchase return PR-000001 — Reject… dialog | `POST /supermarket/purchases/returns/:id/reject` | Implemented |
| **36** | 39 | Sales report (`.../reports/sales`) | `GET /supermarket/reports/sales` | Implemented |
| **37** | 40 | Sales report — Export dialog | `POST /supermarket/reports/export` (type: `"sales"`) | Implemented |
| **38** | 41 | Payments report (`.../reports/payments`) | `GET /supermarket/reports/payments` | Implemented |
| **39** | 42 | Payments report — Export dialog | `POST /supermarket/reports/export` (type: `"payments"`) | Implemented |
| **40** | 43 | Products report (`.../reports/products`) | `GET /supermarket/reports/products` | Implemented |
| **41** | 44 | Products report — Export dialog | `POST /supermarket/reports/export` (type: `"products"`) | Implemented |
| **42** | 45 | Settings (business profile) (`.../settings/business`) | `GET /supermarket/settings/business`, `PATCH /supermarket/settings/business` | Implemented |
| **43** | 46 | Settings (payments) (`.../settings/payments`) | `GET /supermarket/settings/payments`, `PATCH /supermarket/settings/payments` | Implemented |
| **44** | 47 | Settings (taxes) (`.../settings/taxes`) | `GET /supermarket/settings/taxes`, `PATCH /supermarket/settings/taxes` | Implemented |
| **45** | 48 | Settings — Add tax class dialog | `POST /supermarket/settings/taxes/classes` | Implemented |
| **46** | 49 | Settings (notifications) (`.../settings/notifications`) | `GET /supermarket/settings/notifications`, `PATCH /supermarket/settings/notifications` | Implemented |
| **47** | 50 | Settings (my profile) (`.../settings/profile`) | `GET /auth/me`, `GET /supermarket/settings/business` | Implemented |
| **48** | 51 | Help & support (`.../help`) | `GET /support/topics`, `GET /support/status`, `GET /support/contact`, `GET /support/tickets`, `POST /support/tickets` | Reuses Shared Support |
| **49** | 52 | Add product (`.../products/new`) | `POST /supermarket/products` | Implemented |
| **50** | 53 | Categories list (`.../products/categories`) | `GET /supermarket/categories` | Implemented |
| **51** | 54 | Categories — Add category dialog | `POST /supermarket/categories` | Implemented |
| **52** | 55 | Toned Milk 1L product detail & branch prices | `GET /supermarket/products/:id`, `PATCH /supermarket/products/:id`, `PUT .../branch-prices` | Implemented |
| **53** | 56 | Toned Milk 1L — Deactivate product… dialog | `POST /supermarket/products/:id/deactivate` | Implemented |
| **54** | 57 | Stock movements ledger (`.../inventory/movements`) | `GET /supermarket/inventory/movements` | Implemented |
| **55** | 58 | Batches and expiry (`.../inventory/batches`) | `GET /supermarket/inventory/batches`, `PUT .../near-expiry-threshold` | Implemented |
| **56** | 59 | Stock counts list (`.../inventory/counts`) | `GET /supermarket/stock-counts` | Implemented |
| **57** | 60 | Stock counts — Request count dialog | `POST /supermarket/stock-counts` | Implemented |
| **58** | 61 | Stock transfers list (`.../inventory/transfers`) | `GET /supermarket/stock-transfers` | Implemented |
| **59** | 62 | Stock transfers — Request transfer dialog | `POST /supermarket/stock-transfers` | Implemented |
| **60** | 63 | Stock valuation (`.../inventory/valuation`) | `GET /supermarket/inventory/valuation` (or `GET /supermarket/reports/inventory`) | Implemented |
| **61** | 64 | New purchase order (`.../purchases/orders/new`) | `POST /supermarket/purchases/orders` | Implemented |
| **62** | 65 | COGS and margin report (`.../reports/margin`) | `GET /supermarket/reports/margin` | Implemented |
| **63** | 66 | COGS and margin report — Export dialog | `POST /supermarket/reports/export` (type: `"margin"`) | Implemented |
| **64** | 67 | Inventory report (`.../reports/inventory`) | `GET /supermarket/reports/inventory` | Implemented |
| **65** | 68 | Inventory report — Export dialog | `POST /supermarket/reports/export` (type: `"inventory"`) | Implemented |
| **66** | 69 | Purchasing report (`.../reports/purchasing`) | `GET /supermarket/reports/purchasing` | Implemented |
| **67** | 70 | Purchasing report — Export dialog | `POST /supermarket/reports/export` (type: `"purchasing"`) | Implemented |
| **68** | 71 | Payables ageing report (`.../reports/payables`) | `GET /supermarket/reports/payables` | Implemented |
| **69** | 72 | Payables ageing report — Export dialog | `POST /supermarket/reports/export` (type: `"payables"`) | Implemented |
| **70** | 73 | Cash movements report (`.../reports/cash`) | `GET /supermarket/reports/cash` | Implemented |
| **71** | 74 | Cash movements report — Export dialog | `POST /supermarket/reports/export` (type: `"cash"`) | Implemented |
| **72** | 75 | Price overrides report (`.../reports/overrides`) | `GET /supermarket/reports/overrides` | Implemented |
| **73** | 76 | Price overrides report — Export dialog | `POST /supermarket/reports/export` (type: `"overrides"`) | Implemented |
| **74** | 77 | GST and HSN report (`.../reports/gst`) | `GET /supermarket/reports/gst` | Implemented |
| **75** | 78 | GST and HSN report — Export dialog | `POST /supermarket/reports/export` (type: `"gst"`) | Implemented |
| **76** | 79 | Customer dues report (`.../reports/dues`) | `GET /supermarket/reports/dues` | Implemented |
| **77** | 80 | Customer dues report — Export dialog | `POST /supermarket/reports/export` (type: `"dues"`) | Implemented |
| **78** | 81 | Lakshmi Iyer Khata account (`.../customers/accounts/cra_lakshmi`) | `GET /supermarket/customers/:id`, `POST .../payments`, `PATCH .../limit`, `POST .../suspend`, `POST .../reactivate`, `POST .../close` | Implemented |
| **79** | 82 | Stock count CNT-000001 details (`.../inventory/counts/cnt_9`) | `GET /supermarket/stock-counts/:countId`, `POST .../start`, `PUT .../items`, `POST .../submit-review`, `POST .../approve` | Implemented |
| **80** | 83 | Stock count CNT-000001 — Cancel count… dialog | `POST /supermarket/stock-counts/:countId/cancel` | Implemented |
| **81** | 84 | Transfer TRF-000001 details (`.../inventory/transfers/trf_10`) | `GET /supermarket/stock-transfers/:id`, `POST .../dispatch`, `POST .../receive` | Implemented |
| **82** | 85 | Transfer TRF-000001 — Approve… dialog | `POST /supermarket/stock-transfers/:id/approve` | Implemented |
| **83** | 86 | Transfer TRF-000001 — Reject… dialog | `POST /supermarket/stock-transfers/:id/reject` | Implemented |
| **84** | 87 | Transfer TRF-000001 — Cancel transfer… dialog | `POST /supermarket/stock-transfers/:id/cancel` | Implemented |

---

## 3. Shared APIs Used by Supermarket Owner Web

The Supermarket Owner Web application relies on core platform services across **7 distinct shared controller files** (hosting 54 registered route handlers, of which 32 are directly utilized by Owner Web) for identity, organization context, multi-branch operations, staff permissions, and customer support:

1. `src/kollector/shared/auth/auth.controller.ts` ([auth.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/shared/auth/auth.controller.ts)) — Session lifecycle, token refresh, OTP, invitations
2. `src/kollector/shared/organization/organization.controller.ts` ([organization.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/shared/organization/organization.controller.ts)) — Business switching and tenant context
3. `src/kollector/shared/branches/branches.controller.ts` ([branches.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/shared/branches/branches.controller.ts)) — Branch directory, operational hours, status
4. `src/kollector/shared/staff/staff.controller.ts` ([staff.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/shared/staff/staff.controller.ts)) — Staff creation, directory, profile updates, deactivation
5. `src/kollector/shared/staff/staff-roles.controller.ts` ([staff-roles.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/shared/staff/staff-roles.controller.ts)) — Role assignment, permissions discovery
6. `src/kollector/shared/staff/attendance/attendance.controller.ts` ([attendance.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/shared/staff/attendance/attendance.controller.ts)) — Attendance summaries for staff dashboard
7. `src/kollector/restaurant/support/support.controller.ts` ([support.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/restaurant/support/support.controller.ts)) — Shared helpdesk, topic categories, ticket submission

### Authentication & Session Lifecycle (Screens 1 & 47)
Controller: [auth.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/shared/auth/auth.controller.ts)

#### `POST /auth/login`
- **Screen**: Screen 1 (Owner sign-in: `/sign-in/owner`)
- **Purpose**: Authenticate user via email or mobile phone identifier with password.
- **Headers**: `Content-Type: application/json`
- **Request Body**:
```json
{
  "username": "+919876543210",
  "password": "SecurePassword123!"
}
```
- **Response (`200 OK` / `201 Created`)**:
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI...",
  "refreshToken": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  "user": {
    "id": "1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d",
    "email": "owner@metromart.com",
    "phone": "+919876543210",
    "fullName": "Kiran Kumar",
    "role": "OWNER"
  }
}
```

#### `POST /auth/otp/request` & `POST /auth/otp/verify`
- **Screen**: Screen 1 (Use OTP instead option)
- **Request Body (`POST /auth/otp/request`)**: `{ "phone": "+919876543210" }`
- **Request Body (`POST /auth/otp/verify`)**: `{ "phone": "+919876543210", "otp": "123456" }`
- **Response**: Issues primary authentication session token and user profile.

#### `POST /auth/refresh`
- **Purpose**: Obtain a fresh access token without re-entering credentials.
- **Request Body**: `{ "refreshToken": "7c9e6679-7425-40de-944b-e07fc1f90ae7" }`
- **Response (`200 OK`)**: `{ "accessToken": "eyJhbGciOiJI...", "refreshToken": "..." }`

#### `GET /auth/me`
- **Screen**: Screen 47 (My profile: `.../settings/profile`)
- **Purpose**: Fetch current user session profile, permissions, and active organization membership.
- **Headers**: `Authorization: Bearer <token>`
- **Response (`200 OK`)**:
```json
{
  "id": "1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d",
  "email": "kavya@example.com",
  "phone": "+919876543210",
  "fullName": "Kavya Reddy",
  "organizationId": "50f6a9b6-250c-4999-897d-53ef84bea377",
  "role": "OWNER"
}
```

#### `POST /auth/logout`
- **Purpose**: Invalidate current refresh token session.
- **Request Body**: `{ "refreshToken": "7c9e6679-7425-40de-944b-e07fc1f90ae7" }`
- **Response (`200 OK`)**: `{ "success": true, "message": "Logged out successfully" }`

### Business & Organization Selection (Screen 2)
Controller: [organization.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/shared/organization/organization.controller.ts)

#### `GET /organizations`
- **Screen**: Screen 2 (Choose business: `/businesses`), Screen 8 (Dashboard store switch dropdown)
- **Purpose**: List all businesses/organizations the authenticated user has active access to.
- **Headers**: `Authorization: Bearer <token>`
- **Response (`200 OK`)**:
```json
[
  {
    "id": "50f6a9b6-250c-4999-897d-53ef84bea377",
    "name": "Metro Mart",
    "businessType": "SUPERMARKET",
    "role": "OWNER",
    "isActive": true
  }
]
```

#### `POST /organizations/select` (or `POST /organizations/:id/select` / `POST /auth/switch-organization`)
- **Screen**: Screen 2 (Selecting a business card)
- **Purpose**: Set the active organization context and receive an organization-scoped access token.
- **Request Body**: `{ "organizationId": "50f6a9b6-250c-4999-897d-53ef84bea377" }`
- **Response (`200 OK`)**:
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsIn...",
  "organization": {
    "id": "50f6a9b6-250c-4999-897d-53ef84bea377",
    "name": "Metro Mart",
    "businessType": "SUPERMARKET"
  }
}
```

### Branches Directory & Schedules (Screen 11)
Controller: [branches.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/shared/branches/branches.controller.ts)

#### `GET /branches`
- **Screen**: Screen 11 (Branches directory: `.../branches`), Screen 8 (Dashboard branch selector)
- **Query Parameters**: `search`, `status` (`ACTIVE`, `INACTIVE`, `SUSPENDED`, `OPEN`, `CLOSED`, `TEMPORARILY_UNAVAILABLE`, `ALL`), `branchId`.
- **Response (`200 OK`)**: Direct Array of branches (`id`, `name`, `code`, `status`, `city`, `isMainBranch`).

#### `POST /branches`
- **Purpose**: Create a new physical store branch.
- **Request Body**: `{ "name": "Madhapur Flagship", "code": "BR-MADHAPUR-01", "phone": "+91 40 2345 6789" }`

#### `GET /branches/:id` & `PATCH /branches/:id`
- **Purpose**: Retrieve and update branch profile, address, and contact details.

#### `GET /branches/:id/operating-hours` & `PUT /branches/:id/operating-hours`
- **Screen**: Screen 11 (Operating Schedule / Hours)

### Staff Management, RBAC & Authentication Lifecycle (Screens 1 & 13)

Controllers:
- [staff.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/shared/staff/staff.controller.ts)
- [staff-roles.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/shared/staff/staff-roles.controller.ts)
- [attendance.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/shared/staff/attendance/attendance.controller.ts)
- [auth.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/shared/auth/auth.controller.ts)

#### End-to-End Staff Onboarding & Login Workflow

The Supermarket Owner Web reuses the existing shared platform authentication and staff management engine. **There is NO separate `/supermarket/login` endpoint.** Staff login operates across 8 verified stages:

1. **Owner Authentication**: Owner signs in via shared OTP or password flow and acquires an active Supermarket organization context JWT.
2. **Branch Requirement**: Organization must have at least one active branch (e.g. `Madhapur Flagship`) before creating staff.
3. **Staff Creation (`POST /staff`)**: Owner opens Staff Management (Screen 13) and submits:
   ```json
   {
     "fullName": "Suresh Reddy",
     "mobileNumber": "+919876590001",
     "email": "suresh.reddy@example.com",
     "role": "STORE_MANAGER",
     "branchIds": ["9231bf0a-ec5d-4f2d-8163-840ea757a5e4"]
   }
   ```
4. **Account Creation**: Backend creates or links the `identity.users` record, provisions `platform_business.business_users`, binds roles in `platform_business.user_roles`, and returns an invitation token.
5. **Invitation Verification (`GET /auth/invitation/verify?token=...`)**: Staff verifies token authenticity.
6. **Password Setup (`POST /auth/invitation/accept`)**: Staff sets their secure password. Account status transitions to `ACTIVE` with bcrypt credentials stored in `identity.user_credentials`.
7. **Staff Login (`POST /auth/login`)**: Staff member logs in using their mobile/username and password. The backend returns a JWT with the user's role and organization context.
8. **Granular RBAC Enforcement**: Requests to Supermarket endpoints validate active membership, role permissions, and branch restrictions. If deactivated (`DELETE /staff/:id`), all subsequent requests with unexpired JWTs are **immediately rejected with 403 Forbidden**.

#### Employee Roles & Canonical Permission Matrix

The backend provisions 4 default employee roles for Supermarket organizations:

| Role | Scope | Default Permissions Summary |
| :--- | :--- | :--- |
| **STORE_MANAGER** | Organization-wide | All 35 canonical Supermarket permissions + `STAFF_VIEW`, `STAFF_CREATE`, `ROLE_ASSIGN`, `ATTENDANCE_VIEW`, `ATTENDANCE_CREATE`, `ATTENDANCE_UPDATE`. Privilege escalation protection blocks managers from creating or editing `OWNER` or other `STORE_MANAGER` accounts. |
| **INVENTORY_MANAGER** | Organization-wide | 20 permissions: Dashboard, Reports, Products, Inventory, Stock Counts, Stock Transfers, Suppliers, Purchases, Invoices, Payables (view-only). Payables payment disbursement is strictly blocked (requires `SUPERMARKET_MANAGE_PAYABLES`). |
| **CASHIER** | Branch-restricted | 10 permissions: View Products, View Sales, View/Manage Returns, View/Manage Refunds, View/Manage Customers, View/Manage Khata. Refund decision/approval is strictly blocked (requires `SUPERMARKET_APPROVE_REFUNDS`). |
| **STOCK_CLERK** | Branch-restricted | 6 default permissions: View Products, View Inventory, View/Manage Stock Counts, View/Manage Stock Transfers. Stock count approval and transfer approval are blocked (require `APPROVE` permissions). |

> [!IMPORTANT]
> **Custom Permission Notice:** `SUPERMARKET_VIEW_SALES` was intentionally added to the `STOCK_CLERK` role in the test organization `50f6a9b6-250c-4999-897d-53ef84bea377` to verify that custom permission grants are preserved across onboarding and RBAC evaluation. **This is NOT a default permission for `STOCK_CLERK`.** Frontend applications must check the user's actual permission claims.

#### Staff Management Endpoints

- `GET /staff`: Screen 13 (Staff directory). Query params: `search`, `branchId`, `role`, `status`, `page`, `limit`.
- `POST /staff`: Screen 13 (Add Staff). Creates staff member and generates invitation token.
- `GET /staff/:id`: View staff profile and assigned role.
- `PATCH /staff/:id`: Update staff name, email, or branch assignments.
- `PUT /staff/:id/roles`: Reassign employee role.
- `DELETE /staff/:id`: Deactivate staff member immediately.
- `POST /staff/:id/invite/resend`: Resend expired invitation.
- `GET /staff/roles`: List assignable organization roles.
- `GET /attendance/summary`: Screen 13 attendance widget.

### Help & Support Center (Screen 48)
Controller: [support.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/restaurant/support/support.controller.ts)

- **Endpoints**:
  - `GET /support/topics`: Returns backend support categories (`GENERAL_INQUIRY`, `BILLING_ISSUE`, `TECHNICAL_PROBLEM`, `FEATURE_REQUEST`).
  - `GET /support/status`: Platform service health status.
  - `GET /support/contact`: Support phone and email details.
  - `GET /support/tickets`: List submitted tickets.
  - `POST /support/tickets`: Submit support request.
- **Frontend UI Label Notice**: PDF Screen 48 displays 4 UI topic cards (*Getting started*, *Menu & tables*, *Staff & permissions*, *Payments & refunds*). The existing backend does not establish a 1:1 mapping between these UI labels and backend categories; frontend forms must submit ticket payloads directly using valid backend category codes or descriptions.

---

## 4. Supermarket Core Modules

Across Modules 1 to 18, all endpoints enforce JWT authentication and tenant organization scoping.

### Module 1: Owner Dashboard
Controller: [supermarket-dashboard.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/dashboard/supermarket-dashboard.controller.ts)  
Required Permission: `SUPERMARKET_VIEW_DASHBOARD`

- `GET /supermarket/dashboard`: Screen 8 (Main Dashboard). Returns KPIs: `netSales`, `grossMargin`, `stockValue`, `owedToSuppliers`, `returns`, `gstNet`, `stockAlerts`, `purchaseOrdersToApprove`, `waitingForDecision`, and `alerts` array.
- `GET /supermarket/dashboard/sales-trend`: Screen 8 (Net sales by day chart). Query: `from`, `to`, `branchId`.
- `GET /supermarket/dashboard/payments`: Screen 8 (Payment breakdown widget). Query: `from`, `to`, `branchId`.
- `GET /supermarket/dashboard/top-products`: Screen 8 (Top selling products list). Query: `from`, `to`, `branchId`, `limit`.

### Module 2: Audit Trail & Compliance
Controller: [supermarket-audit.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/audit/supermarket-audit.controller.ts)  
Required Permission: `SUPERMARKET_VIEW_AUDIT`

- `GET /supermarket/audit`: Screen 28 (Audit Log Directory). Query: `action`, `resource`, `userId`, `startDate`, `endDate`, `branchId`, `page`, `limit`.
- `GET /supermarket/audit/filters`: Screen 28 (Filter dropdown options).
- `GET /supermarket/audit/export`: Screen 28 (Audit Log CSV/Excel export).

### Module 3: Products & Catalog
Controller: [products.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/products/products.controller.ts)  
Permissions: `SUPERMARKET_VIEW_PRODUCTS` (read), `SUPERMARKET_MANAGE_PRODUCTS` (write)

- `GET /supermarket/products`: Screen 12 (Products Directory). Query: `page`, `limit`, `search`, `categoryId`, `status`, `brand`, `isPerishable`.
- `POST /supermarket/products`: Screen 49 (Add Product). Body: `name`, `code`, `barcode`, `categoryId`, `taxClassCode`, `hsnCode`, `basePrice`, `mrp`, `trackBatches`.
- `GET /supermarket/products/:id`: Screen 52 (Product Detail & Multi-Branch Pricing).
- `PATCH /supermarket/products/:id`: Screen 52 (Update Product).
- `POST /supermarket/products/:id/deactivate`: Screen 53 (Deactivate Product Dialog).
- `PUT /supermarket/products/:id/branch-prices`: Screen 52 (Multi-Branch Pricing Grid). Body: `branchPrices: [{ branchId, price, specialPrice, isActive }]`.

### Module 4: Categories & Hierarchy
Controller: [categories.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/products/categories.controller.ts)  
Permissions: `SUPERMARKET_VIEW_PRODUCTS` (read), `SUPERMARKET_MANAGE_PRODUCTS` (write)

- `GET /supermarket/categories`: Screen 50 (Categories List).
- `POST /supermarket/categories`: Screen 51 (Add Category Dialog). Body: `name`, `code`, `parentId`, `description`.
- `PATCH /supermarket/categories/:id`: Screen 50 (Rename Category).
- `POST /supermarket/categories/:id/retire`: Screen 50 (Retire Category).

### Module 5: Inventory, Batches & Adjustments
Controller: [supermarket-inventory.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/inventory/supermarket-inventory.controller.ts)  
Permissions: `SUPERMARKET_VIEW_INVENTORY` (read), `SUPERMARKET_MANAGE_INVENTORY` (write)

- `GET /supermarket/inventory`: Screen 16 (Inventory Stock List). **Requires `branchId`**. Query: `search`, `status`, `isNearExpiry`, `isBatchTracked`, `page`, `limit`.
- `POST /supermarket/inventory/adjust`: Screens 17–21 (Stock Adjustment Dialogs). Headers: `Idempotency-Key`. Body: `branchId`, `productId`, `adjustmentType` (`DAMAGE`, `SHRINKAGE`, `INTERNAL_USE`, `CORRECTION`), `quantity`, `batchNumber`, `reason`, `notes`.
- `POST /supermarket/inventory/opening-stock`: Opening stock batch intake.
- `GET /supermarket/inventory/:productId`: Product stock breakdown by batch and branch.
- `GET /supermarket/inventory/movements`: Screen 54 (Stock Movements Ledger). Query: `branchId`, `productId`, `from`, `to`, `page`, `limit`.
- `GET /supermarket/inventory/batches`: Screen 55 (Batches & Expiry). Query: `branchId`, `filter` (`ALL`, `NEAR_EXPIRY`, `EXPIRED`).
- `PUT /supermarket/inventory/near-expiry-threshold`: Screen 55 (Set Near Expiry Days Threshold).
- `GET /supermarket/inventory/valuation`: Screen 60 (Stock Valuation by Branch).

### Module 6: Physical Stock Counts (Stocktaking)
Controller: [supermarket-stock-counts.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/stock-counts/supermarket-stock-counts.controller.ts)  
Permissions: `SUPERMARKET_VIEW_STOCK_COUNTS` (read), `SUPERMARKET_MANAGE_STOCK_COUNTS` (write), `SUPERMARKET_APPROVE_STOCK_COUNTS` (approve)

- `GET /supermarket/stock-counts`: Screen 56 (Stock Counts Directory). Query: `branchId`, `status`, `from`, `to`, `page`, `limit`.
- `POST /supermarket/stock-counts`: Screen 57 (Request Count Dialog). Body: `branchId`, `countType` (`ALL`, `PARTIAL`), `categoryIds`, `isBlind`, `notes`.
- `GET /supermarket/stock-counts/:countId`: Screen 79 (Stock Count Detail & Progress).
- `POST /supermarket/stock-counts/:countId/start`: Screen 79 (Start Counting Button). Takes inventory snapshot.
- `PUT /supermarket/stock-counts/:countId/items`: Screen 79 (Record Counted Quantities). Body: `items: [{ productId, countedQuantity, batchNumber, reason }]`.
- `POST /supermarket/stock-counts/:countId/submit-review`: Screen 79 (Submit for Review).
- `POST /supermarket/stock-counts/:countId/approve`: Screen 79 (Approve & Post Variance Adjustment). Headers: `Idempotency-Key`. Atomically posts variance adjustments to ledger.
- `POST /supermarket/stock-counts/:countId/cancel`: Screen 80 (Cancel Count Dialog).

### Module 7: Inter-Branch Stock Transfers
Controller: [supermarket-stock-transfers.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/stock-transfers/supermarket-stock-transfers.controller.ts)  
Permissions: `SUPERMARKET_VIEW_STOCK_TRANSFERS` (read), `SUPERMARKET_MANAGE_STOCK_TRANSFERS` (write), `SUPERMARKET_APPROVE_STOCK_TRANSFERS` (approve)

- `GET /supermarket/stock-transfers`: Screen 58 (Transfers Directory). Query: `sourceBranchId`, `destinationBranchId`, `status`, `from`, `to`, `page`, `limit`.
- `POST /supermarket/stock-transfers`: Screen 59 (Request Transfer Dialog). Body: `sourceBranchId`, `destinationBranchId`, `notes`, `items: [{ productId, quantity }]`.
- `GET /supermarket/stock-transfers/:id`: Screen 81 (Transfer Detail & Status Timeline).
- `POST /supermarket/stock-transfers/:id/approve`: Screen 82 (Approve Transfer Dialog). Body: `notes`.
- `POST /supermarket/stock-transfers/:id/reject`: Screen 83 (Reject Transfer Dialog). Body: `reason`.
- `POST /supermarket/stock-transfers/:id/cancel`: Screen 84 (Cancel Transfer Dialog). Body: `reason`.
- `POST /supermarket/stock-transfers/:id/dispatch`: Screen 81 (Dispatch Stock). Headers: `Idempotency-Key`. Atomically decrements source branch inventory.
- `POST /supermarket/stock-transfers/:id/receive`: Screen 81 (Receive Stock). Headers: `Idempotency-Key`. Increments destination branch inventory with verified good quantities.

### Module 8: Suppliers & Vendors
Controller: [supermarket-purchases.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/purchases/supermarket-purchases.controller.ts)  
Permissions: `SUPERMARKET_VIEW_SUPPLIERS` (read), `SUPERMARKET_MANAGE_SUPPLIERS` (write)

- `GET /supermarket/purchases/suppliers`: Screen 23 (Suppliers Directory, PDF Page 26). Query: `search`, `status`, `page`, `limit`. Returns supplier table data (`supplierName`, `contactPerson`, `phone`, `email`, `gstin`, `paymentTermsDays`, `status`).
- `POST /supermarket/purchases/suppliers`: Screen 24 (Add Supplier Dialog, PDF Page 27). Body: `supplierName`, `legalName`, `contactPerson`, `phone`, `email`, `address`, `gstin`, `paymentTermsDays`.

> [!WARNING]
> **CRITICAL FRONTEND INTEGRATION INSTRUCTION — SUPPLIER DETAIL & EDIT GAPS:**
> 1. **No Individual Supplier Detail Route**: `GET /supermarket/purchases/suppliers/:id` **DOES NOT EXIST**. All supplier data must be consumed directly from the listing endpoint `GET /supermarket/purchases/suppliers`.
> 2. **No Supplier Update Route**: `PATCH /supermarket/purchases/suppliers/:id` (and `PUT`) **DOES NOT EXIST / NOT IMPLEMENTED (BACKEND GAP)**. The row-level "Edit" button shown in the table on Screen 23 (PDF Page 26) **has no backend mutation route**.
> 3. **Explicit Directive for Frontend Team**: The frontend team **MUST NOT** assume that individual supplier detail or edit endpoints exist, and **MUST NOT** invent substitute APIs. The row-level "Edit" action on Screen 23 must be marked disabled or hidden in the UI until an update route is implemented.
> 4. **PDF Screen Clarification**: The PDF master captures contain exactly two supplier screens: Screen 23 (Page 26, Supplier list) and Screen 24 (Page 27, Add supplier dialog). There are no standalone screens in the PDF for supplier detail or edit (Screens 72 and 73 in the PDF are *Price overrides report* and *Price overrides export dialog*).

### Module 9: Purchase Orders (Procurement)
Controller: [supermarket-purchases.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/purchases/supermarket-purchases.controller.ts)  
Permissions: `SUPERMARKET_VIEW_PURCHASES` (read), `SUPERMARKET_MANAGE_PURCHASES` (write), `SUPERMARKET_APPROVE_PURCHASES` (approve)

- `GET /supermarket/purchases/orders`: Screen 22 (Orders List). Query: `supplierId`, `branchId`, `status`, `from`, `to`, `page`, `limit`.
- `POST /supermarket/purchases/orders`: Screen 61 (New Purchase Order Dialog). Body: `supplierId`, `branchId`, `expectedDeliveryDate`, `items: [{ productId, quantity, unitCost, taxRate }]`.
- `GET /supermarket/purchases/orders/:id`: Screen 3 (PO Detail).
- `POST /supermarket/purchases/orders/:id/approve`: Approve procurement order.
- `POST /supermarket/purchases/orders/:id/close`: Screen 5 (Close Order Dialog). Body: `note`.
- `POST /supermarket/purchases/orders/:id/receive`: Goods receipt (GRN). Body: `grnNumber`, `invoiceNumber`, `items: [{ orderItemId, receivedQuantity, acceptedQuantity, rejectedQuantity, batchNumber, expiryDate }]`.

### Module 9b: Purchase Returns & Vendor Debit Notes (Screens 6, 7, 33, 34, 35)
Controller: [supermarket-purchases.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/purchases/supermarket-purchases.controller.ts)  
Permissions: `SUPERMARKET_VIEW_PURCHASE_RETURNS` (read), `SUPERMARKET_MANAGE_PURCHASE_RETURNS` (create/submit/cancel/edit draft), `SUPERMARKET_APPROVE_PURCHASE_RETURNS` (approve/reject)

- `GET /supermarket/purchases/returns/context`: Screen 6 (New Purchase Return Context, PDF Page 9). Query: `receiptId` (or `receipt` number). Returns goods receipt header and line items with `acceptedQuantity`, `alreadyReturnedQuantity`, `pendingReturnedQuantity`, `availableToReturn`, `unitCost`, and `taxRate`.
- `POST /supermarket/purchases/returns`: Screen 6 (Create Purchase Return). Body:
  ```json
  {
    "goodsReceiptId": "uuid",
    "reason": "Damaged goods during transit",
    "notes": "Optional notes",
    "status": "AWAITING_APPROVAL", // or "DRAFT"
    "items": [
      {
        "goodsReceiptItemId": "uuid",
        "returnQuantity": 5.0,
        "batchNumber": "B-1001",
        "reason": "Damaged seal"
      }
    ]
  }
  ```
  *Reservation rule:* When status is `AWAITING_APPROVAL`, the backend verifies that `returnQuantity <= availableToReturn` (`accepted - alreadyApproved - pendingReturns`).
- `GET /supermarket/purchases/returns`: Screen 7 (Purchase Returns List, PDF Page 10). Query: `branchId`, `supplierId`, `goodsReceiptId`, `status`, `search`, `page`, `limit`. Returns paginated list with `returnNumber` (`RET-XXXXXX`), `supplierName`, `receiptNumber`, `status`, `debitNoteReference`, `subtotal`, `taxAmount`, `totalAmount`, `createdAt`.
- `GET /supermarket/purchases/returns/:id`: Screen 33 (Purchase Return Detail, PDF Page 36). Returns complete return breakdown, line items, and dynamic UI flags:
  - `canApprove`: `true` only if `status === 'AWAITING_APPROVAL'` AND caller has `SUPERMARKET_APPROVE_PURCHASE_RETURNS` AND caller is **NOT** the creator or submitter.
  - `isCreatorOrSubmitter`: `true` if `caller.userId === return.created_by || caller.userId === return.submitted_by`.
  - `canReject`: `true` if return is in `AWAITING_APPROVAL`.
  - `canCancel`: `true` if return is in `DRAFT` or `AWAITING_APPROVAL` and caller is creator/submitter or manager.
  - Summary figures: `subtotal`, `taxAmount` (GST reversed), `totalAmount`.
- `PATCH /supermarket/purchases/returns/:id`: Edit draft purchase return (only allowed in `DRAFT` status). Body: `reason`, `notes`, `items`.
- `POST /supermarket/purchases/returns/:id/submit`: Submit draft return for approval (transitions `DRAFT` $\to$ `AWAITING_APPROVAL`, checks reservation limits).
- `POST /supermarket/purchases/returns/:id/approve`: Screen 33 (Approve Return Dialog).
  - **Maker-Checker Enforcement:** The user who created or submitted the return **CANNOT** approve it (enforced with `403 ForbiddenException: Maker-checker violation`).
  - **Atomic Transaction Workflow:**
    1. Locks stock balances in `inventory.stock_balances` and verifies physical on-hand stock.
    2. Deducts approved return quantity from `quantity_on_hand`.
    3. Records negative stock movement in `inventory.stock_movements` (`movement_type = 'PURCHASE_RETURN'`).
    4. Generates vendor debit note in `procurement.debit_notes` with sequence number `DN-XXXXXX`.
    5. Posts `DEBIT` transaction to `payments_finance.accounts_payable_transactions` if open AP exists for supplier.
    6. Updates return status to `APPROVED` and records `debit_note_reference`.
- `POST /supermarket/purchases/returns/:id/reject`: Screen 35 (Reject Return Confirmation Dialog, PDF Page 38). Body: `{"reason": "Required non-empty string"}`. Releases reservation, sets `status = 'REJECTED'`, and records audit trail (`rejected_by`, `rejected_at`, `rejection_reason`).
- `POST /supermarket/purchases/returns/:id/cancel`: Screen 34 (Cancel Return Confirmation Dialog, PDF Page 37). Body: `{"reason": "Required non-empty string"}`. Releases reservation, sets `status = 'CANCELLED'`, and records audit trail (`cancelled_by`, `cancelled_at`, `cancellation_reason`).

### Module 10: Supplier Invoices
Controller: [supermarket-purchases.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/purchases/supermarket-purchases.controller.ts)  
Permissions: `SUPERMARKET_VIEW_INVOICES` (read), `SUPERMARKET_MANAGE_INVOICES` (write)

- `GET /supermarket/purchases/invoices`: Screen 29 (Invoices List). Query: `supplierId`, `branchId`, `status`, `from`, `to`, `page`, `limit`.
- `POST /supermarket/purchases/invoices`: Screen 4 & Screen 30 (Record Supplier Invoice Dialog). Body: `purchaseOrderId`, `invoiceNumber`, `invoiceDate`, `dueDate`, `shippingCharges`, `items: [{ productId, quantity, unitCost, taxAmount }]`.

### Module 11: Accounts Payable & Vendor Settlements
Controller: [supermarket-purchases.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/purchases/supermarket-purchases.controller.ts)  
Permissions: `SUPERMARKET_VIEW_PAYABLES` (read), `SUPERMARKET_MANAGE_PAYABLES` (write)

- `GET /supermarket/purchases/payables`: Screen 31 (Payables Directory). Query: `supplierId`, `status`, `dueDateFrom`, `dueDateTo`, `page`, `limit`.
- `POST /supermarket/purchases/payables/:id/payments`: Screen 32 (Record Payment Dialog). Headers: `Idempotency-Key`. Body: `amount`, `paymentMethod` (`BANK_TRANSFER`, `UPI`, `CHEQUE`, `CASH`), `referenceNumber`, `paymentDate`.

### Module 12: Sales Orders & Invoices
Controller: [supermarket-sales.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/sales/supermarket-sales.controller.ts)  
Required Permission: `SUPERMARKET_VIEW_SALES`

- `GET /supermarket/sales`: Screen 14 (Sales Order Directory). Query: `search`, `from`, `to`, `branchId`, `paymentMethod`, `status`, `page`, `limit`.
- `GET /supermarket/sales/:id`: Sales receipt detail view.

### Module 13: Customer Returns (Review Queue & Counter Intake)
Controller: [supermarket-returns.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/returns/supermarket-returns.controller.ts)  
Permissions: `SUPERMARKET_VIEW_RETURNS` (read), `SUPERMARKET_MANAGE_RETURNS` (write), `SUPERMARKET_APPROVE_RETURNS` (approve)

- `GET /supermarket/returns`: Screen 15 (Customer Returns Queue). Query: `search`, `from`, `to`, `branchId`, `status`, `page`, `limit`.
- `GET /supermarket/returns/:id`: Customer return item inspection detail.
- `POST /supermarket/returns/:id/decide`: Manager decision on return. Body: `action` (`APPROVE`, `REJECT`), `reason`, `notes`, `refundMethod`.
- `POST /supermarket/returns`: POS counter return intake. Body: `orderId`, `branchId`, `reason`, `refundMethod`, `items: [{ orderItemId, quantity, reason, restock }]`.

### Module 14: Customer Refunds Queue
Controller: [supermarket-refunds.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/refunds/supermarket-refunds.controller.ts)  
Permissions: `SUPERMARKET_VIEW_REFUNDS` (read), `SUPERMARKET_APPROVE_REFUNDS` (approve)

- `GET /supermarket/finance/refunds`: Screen 10 (Refunds Directory). Query: `status`, `branchId`, `from`, `to`, `page`, `limit`.
- `GET /supermarket/finance/refunds/:id`: View refund audit log and linked return.
- `POST /supermarket/finance/refunds/:id/decision`: Process refund approval/rejection. Headers: `Idempotency-Key`. Body: `action` (`APPROVE`, `REJECT`), `reason`, `refundMethod`, `notes`.

### Module 15: Customers CRM
Controller: [supermarket-customers.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/customers/supermarket-customers.controller.ts)  
Permissions: `SUPERMARKET_VIEW_CUSTOMERS` (read), `SUPERMARKET_MANAGE_CUSTOMERS` (write)

- `GET /supermarket/customers`: Screen 27 (Customers Directory). Query: `search`, `segment`, `status`, `hasKhata`, `page`, `limit`.
- `POST /supermarket/customers`: Screen 27 (Add Customer Sheet). Body: `name`, `phone`, `email`, `address`, `notes`, `creditLimit`, `creditDays`.

### Module 16: Customer Credit & Khata Ledger
Controller: [supermarket-customers.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/customers/supermarket-customers.controller.ts)  
Permissions: `SUPERMARKET_VIEW_KHATA` (read), `SUPERMARKET_MANAGE_KHATA` (write)

- `GET /supermarket/customers/:id`: Screen 78 (Customer Khata Profile, Balance & Statement). Returns:
  - `customer`: Core profile and masked phone.
  - `creditAccount`: `creditLimit`, `creditDays`, `status`, `owes`, `overdue`, `available`, `isBlockedForNewCredit`.
  - `creditSalesOwing`: Array of outstanding sales orders with due dates.
  - `statement`: Running transaction ledger (debit charges, settlements, balances).
- `PATCH /supermarket/customers/:id/limit`: Screen 78 (Change Limit Action). Body: `creditLimit`, `creditDays`, `reason`.
- `POST /supermarket/customers/:id/suspend`: Screen 78 (Suspend Account Action). Body: `reason`.
- `POST /supermarket/customers/:id/reactivate`: Screen 78 (Reactivate Account Action). Body: `reason`.
- `POST /supermarket/customers/:id/close`: Screen 78 (Close Account Action). Body: `reason`. Enforces zero outstanding balance.
- `POST /supermarket/customers/:id/payments`: Screen 78 (Take a Payment Action). Headers: `Idempotency-Key`. Body: `amount`, `paymentMethod` (`CASH`, `UPI`, `CARD`), `reference`, `notes`.

### Module 17: Analytical Reports & Multi-Export Engine
Controller: [supermarket-reports.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/reports/supermarket-reports.controller.ts)  
Required Permission: `SUPERMARKET_VIEW_REPORTS`

- `GET /supermarket/reports` & `GET /supermarket/reports/overview`: Screen 25 (Catalog Overview).
- `POST /supermarket/reports/export`: Screens 26, 37, 39, 41, 63, 65, 67, 69, 71, 73, 75, 77 (Multi-Export Engine). Body: `reports: string[]`, `format` (`EXCEL`, `CSV`, `PDF`), `branchId`, `from`, `to`. Returns Base64-encoded stream.

**All 11 Dedicated Report Routes:**
1. `GET /supermarket/reports/sales`: Screen 36 (Sales Report).
2. `GET /supermarket/reports/payments`: Screen 38 (Payments Report).
3. `GET /supermarket/reports/products`: Screen 40 (Products Performance Report).
4. `GET /supermarket/reports/margin`: Screen 62 (COGS and Margin Report).
5. `GET /supermarket/reports/inventory`: Screen 64 (Inventory Stock & Valuation Report).
6. `GET /supermarket/reports/purchasing`: Screen 66 (Purchasing & Procurement Report).
7. `GET /supermarket/reports/payables`: Screen 68 (Payables Ageing Report).
8. `GET /supermarket/reports/cash`: Screen 70 (Cash Movements by Shift Report).
9. `GET /supermarket/reports/overrides`: Screen 72 (Price Overrides Report).
10. `GET /supermarket/reports/gst`: Screen 74 (GST and HSN Tax Report).
11. `GET /supermarket/reports/dues`: Screen 76 (Customer Dues Report).

- `GET /supermarket/reports/:reportType`: Dynamic fallback dispatcher allowing frontend components to query any report by key.

### Module 18: Store Settings (Business, Taxes, Payments, Alerts)
Controller: [supermarket-settings.controller.ts](file:///C:/Users/Nande/OneDrive/Desktop/kollector-backend/src/kollector/supermarket/settings/supermarket-settings.controller.ts)  
Permissions: `SUPERMARKET_VIEW_SETTINGS` (read), `SUPERMARKET_MANAGE_SETTINGS` (write)

- `GET /supermarket/settings/business` (Alias: `GET .../profile`): Screen 9 & Screen 42 (Store Profile).
- `PATCH /supermarket/settings/business` (Alias: `PATCH .../profile`): Screen 9 & Screen 42 (Update Store Profile).
- `GET /supermarket/settings/payments`: Screen 43 (Payment Methods & Refund Policy).
- `PATCH /supermarket/settings/payments` (Alias: `PUT .../payments`): Screen 43 (Update Payment Settings).
- `GET /supermarket/settings/taxes`: Screen 44 (Taxes Overview).
- `GET /supermarket/settings/taxes/classes`: Screen 44 (Tax Slabs Directory).
- `POST /supermarket/settings/taxes/classes`: Screen 45 (Add Tax Class Dialog). Body: `name`, `rate`, `effectiveFrom`.
- `GET /supermarket/settings/taxes/policy`: Selling price GST inclusion rule.
- `PATCH /supermarket/settings/taxes`: Screen 44 (Update Tax Policy).
- `GET /supermarket/settings/notifications`: Screen 46 (Notification Preferences).
- `PATCH /supermarket/settings/notifications` (Alias: `PUT .../notifications`): Screen 46 (Update Notifications).

---

## 5. Completed & Reconciled Modules (Previously Deferred)

### Purchase Returns & Vendor Debit Notes (Screens 6, 7, 33, 34, 35) — IMPLEMENTED
- **Screens Addressed**:
  - Screen 6 (PDF Page 9): New purchase return (`.../purchases/returns/new?receipt=grn_1`)
  - Screen 7 (PDF Page 10): Purchases returns list (`.../purchases/returns`)
  - Screen 33 (PDF Page 36): Purchase return detail (`.../purchases/returns/pr_5`)
  - Screen 34 (PDF Page 37): Cancel purchase return dialog
  - Screen 35 (PDF Page 38): Reject purchase return dialog
- **Implementation Details**:
  - The necessary schema migration was executed via `docs/purchase-returns-migration.sql`, introducing `procurement.purchase_returns`, `procurement.purchase_return_items`, and `procurement.debit_notes` with robust unique, check, and foreign key constraints.
  - 3 dedicated supermarket permissions provisioned: `SUPERMARKET_VIEW_PURCHASE_RETURNS`, `SUPERMARKET_MANAGE_PURCHASE_RETURNS`, `SUPERMARKET_APPROVE_PURCHASE_RETURNS`.
  - Full Maker-Checker RBAC enforced: The user who created or submitted a return cannot approve it.
  - Multi-table atomic transaction on approval: physical warehouse stock deduction, negative stock movement audit record (`PURCHASE_RETURN`), sequential vendor debit note issuance (`DN-XXXXXX`), and accounts payable debit transaction.
- **Frontend Status**: All endpoints are active and ready for frontend integration under `/api/v1/supermarket/purchases/returns`.
- **Remaining Deferred Screens**: **0 screens** (all 5 previously deferred screens are now fully implemented).

---

## 6. Exact Endpoint Count & Classification Summary

Across the **14 Supermarket controller files** in `src/kollector/supermarket/`, there are **exactly 109 registered route handlers** (`@Get`, `@Post`, `@Put`, `@Patch`, `@Delete`). These 109 route handlers classify into:
- **103 Unique Static Core Business Operations** (distinct, non-aliased, static HTTP method + path endpoints across Modules 1 to 18, including Module 9b Purchase Returns)
- **1 Dynamic Report Fallback Route** (`GET /supermarket/reports/:reportType`)
- **5 Registered Route Aliases** (4 in Settings + 1 in Reports)

$$\text{Total Registered Route Handlers} = 103\text{ Unique Static Operations} + 1\text{ Dynamic Fallback Route} + 5\text{ Aliases} = 109$$

### 1. Supermarket Core Unique Static Operations: **103 Operations**

- **Module 1: Dashboard**: 4 operations (`GET /dashboard`, `GET /dashboard/sales-trend`, `GET /dashboard/payments`, `GET /dashboard/top-products`).
- **Module 2: Audit Trail**: 3 operations (`GET /audit`, `GET /audit/export`, `GET /audit/filters`).
- **Module 3: Products**: 6 operations (`GET /products`, `POST /products`, `GET /products/:id`, `PATCH /products/:id`, `POST /products/:id/deactivate`, `PUT /products/:id/branch-prices`).
- **Module 4: Categories**: 4 operations (`GET /categories`, `POST /categories`, `PATCH /categories/:id`, `POST /categories/:id/retire`).
- **Module 5: Inventory & Batches**: 8 operations (`GET /inventory`, `POST /inventory/adjust`, `POST /inventory/opening-stock`, `GET /inventory/:productId`, `GET /inventory/movements`, `GET /inventory/batches`, `PUT /inventory/near-expiry-threshold`, `GET /inventory/valuation`).
- **Module 6: Stock Counts**: 8 operations (`GET /stock-counts`, `POST /stock-counts`, `GET /stock-counts/:countId`, `POST /stock-counts/:countId/start`, `PUT /stock-counts/:countId/items`, `POST /stock-counts/:countId/submit-review`, `POST /stock-counts/:countId/approve`, `POST /stock-counts/:countId/cancel`).
- **Module 7: Stock Transfers**: 8 operations (`GET /stock-transfers`, `POST /stock-transfers`, `GET /stock-transfers/:id`, `POST /stock-transfers/:id/approve`, `POST /stock-transfers/:id/reject`, `POST /stock-transfers/:id/cancel`, `POST /stock-transfers/:id/dispatch`, `POST /stock-transfers/:id/receive`).
- **Module 8: Suppliers**: 2 operations (`GET /purchases/suppliers`, `POST /purchases/suppliers`).
- **Module 9: Purchase Orders**: 6 operations (`GET /purchases/orders`, `POST /purchases/orders`, `GET /purchases/orders/:id`, `POST /purchases/orders/:id/approve`, `POST /purchases/orders/:id/close`, `POST /purchases/orders/:id/receive`).
- **Module 9b: Purchase Returns**: 9 operations (`GET /purchases/returns/context`, `POST /purchases/returns`, `GET /purchases/returns`, `GET /purchases/returns/:id`, `PATCH /purchases/returns/:id`, `POST /purchases/returns/:id/submit`, `POST /purchases/returns/:id/approve`, `POST /purchases/returns/:id/reject`, `POST /purchases/returns/:id/cancel`).
- **Module 10: Purchase Invoices**: 2 operations (`GET /purchases/invoices`, `POST /purchases/invoices`).
- **Module 11: Accounts Payable**: 2 operations (`GET /purchases/payables`, `POST /purchases/payables/:id/payments`).
- **Module 12: Sales Orders**: 2 operations (`GET /sales`, `GET /sales/:id`).
- **Module 13: Customer Returns**: 4 operations (`GET /returns`, `GET /returns/:id`, `POST /returns`, `POST /returns/:id/decide`).
- **Module 14: Customer Refunds**: 3 operations (`GET /finance/refunds`, `GET /finance/refunds/:id`, `POST /finance/refunds/:id/decision`).
- **Module 15: Customers CRM**: 3 operations (`GET /customers`, `POST /customers`, `GET /customers/:id`).
- **Module 16: Customer Credit & Khata**: 5 operations (`PATCH /customers/:id/limit`, `POST /customers/:id/suspend`, `POST /customers/:id/reactivate`, `POST /customers/:id/close`, `POST /customers/:id/payments`).
- **Module 17: Reports & Exports**: 13 static operations (1 overview `GET /reports` + 11 static reports + 1 multi-export engine `POST /reports/export`).
- **Module 18: Settings**: 11 unique operations (`GET/PATCH /settings/business`, `GET/PATCH /settings/payments`, `GET /settings/taxes`, `GET /settings/taxes/classes`, `POST /settings/taxes/classes`, `GET /settings/taxes/policy`, `PATCH /settings/taxes`, `GET/PATCH /settings/notifications`).

$$\sum = 4 + 3 + 6 + 4 + 8 + 8 + 8 + 2 + 6 + 9 + 2 + 2 + 2 + 4 + 3 + 3 + 5 + 13 + 11 = 103$$

### 2. Registered Route Aliases: **5 Aliases**
1. `GET /supermarket/settings/profile` (Alias for `GET /supermarket/settings/business`)
2. `PATCH /supermarket/settings/profile` (Alias for `PATCH /supermarket/settings/business`)
3. `PUT /supermarket/settings/payments` (Alias for `PATCH /supermarket/settings/payments`)
4. `PUT /supermarket/settings/notifications` (Alias for `PATCH /supermarket/settings/notifications`)
5. `GET /supermarket/reports/overview` (Alias for `GET /supermarket/reports`)

### 3. Dynamic Route Fallback: **1 Dynamic Route**
- `GET /supermarket/reports/:reportType`: Generic parameterized dispatcher handling dynamic report routing.

### 4. Shared Platform APIs: **54 Registered Route Handlers across 7 Controller Files (32 Utilized by Owner Web)**

The shared platform infrastructure consists of **7 distinct controller files** containing **54 total registered route handlers**, of which **32 endpoints** are directly integrated and utilized across the Supermarket Owner Web screens:

1. `src/kollector/shared/auth/auth.controller.ts`: **14 registered route handlers** (6 utilized by Owner Web: `POST /auth/login`, `POST /auth/otp/request`, `POST /auth/otp/verify`, `POST /auth/refresh`, `GET /auth/me`, `POST /auth/logout`)
2. `src/kollector/shared/organization/organization.controller.ts`: **6 registered route handlers** (3 utilized by Owner Web: `GET /organizations`, `POST /organizations/select`, `POST /organizations`)
3. `src/kollector/shared/branches/branches.controller.ts`: **14 registered route handlers** (9 utilized by Owner Web: `GET /branches`, `POST /branches`, `GET /branches/:id`, `PATCH /branches/:id`, `POST /branches/:id/status`, `POST /branches/:id/pause`, `POST /branches/:id/resume`, `GET /branches/:id/operating-hours`, `PUT /branches/:id/operating-hours`)
4. `src/kollector/shared/staff/staff.controller.ts`: **8 registered route handlers** (6 utilized by Owner Web: `GET /staff`, `POST /staff`, `GET /staff/:id`, `PATCH /staff/:id`, `DELETE /staff/:id`, `POST /staff/:id/invite/resend`)
5. `src/kollector/shared/staff/staff-roles.controller.ts`: **4 registered route handlers** (2 utilized by Owner Web: `PUT /staff/:id/roles`, `GET /staff/roles`)
6. `src/kollector/shared/staff/attendance/attendance.controller.ts`: **3 registered route handlers** (1 utilized by Owner Web: `GET /attendance/summary`)
7. `src/kollector/restaurant/support/support.controller.ts`: **5 registered route handlers** (5 utilized by Owner Web: `GET /support/topics`, `GET /support/status`, `GET /support/contact`, `GET /support/tickets`, `POST /support/tickets`)

$$\text{Total Registered Shared Route Handlers} = 14 + 6 + 14 + 8 + 4 + 3 + 5 = \mathbf{54}$$
$$\text{Total Shared Endpoints Utilized by Owner Web} = 6 + 3 + 9 + 6 + 2 + 1 + 5 = \mathbf{32}$$

### 5. Deferred Screens (Blocked by DB Schema): **0 Screens**
- None. All 5 previously deferred screens (Screens 6, 7, 33, 34, 35) have been fully implemented and verified against PostgreSQL.

### 6. Authoritative 84-Screen Coverage Totals (Reconciled)

The 84 captures in `KOLLECTOR-supermarket-screens.pdf` (Screens 1 to 84 across Pages 4–87) are strictly classified into the following mutually exclusive categories:

| Status Category | Count | Screen Breakdown & Scope Notes |
| :--- | :---: | :--- |
| **Fully Implemented** | **82** | Screens 1–13, 15–22, 24–71, 72–77, 78–84, including Screens 6, 7, 33, 34, 35. All backend REST handlers, DTO validations, multi-tenant scoping, maker-checker authorization, and database operations are fully verified. |
| **Implemented with Limitations** | **2** | • **Screen 14** (Sales List Placeholder, PDF Page 17): Direct lookup via `GET /supermarket/sales` works; analytical reporting is handled via Module 17 (`/supermarket/reports/sales`).<br>• **Screen 23** (Suppliers Directory, PDF Page 26): Listing, search, status filter, and pagination work via `GET /supermarket/purchases/suppliers`. However, the row-level **Edit** action is **NOT IMPLEMENTED / BACKEND GAP** (no `PATCH /supermarket/purchases/suppliers/:id` route exists). |
| **Deferred (Missing DB Schema)** | **0** | **0 screens deferred**. All procurement tables (`purchase_returns`, `purchase_return_items`, `debit_notes`) are migrated and verified. |
| **Not Implemented / Standalone Screen Gap** | **0** | **0 standalone screens** (all 84 captures correspond to identified modules). Note: The missing row-level Supplier Edit action on Screen 23 is accounted for under *Implemented with Limitations* above. |
| **Total Implemented Screens** | **84** | **Exact Total: $82 + 2 + 0 + 0 = 84$ Screens** |

> [!NOTE]
> **Verification Level & Testing Boundary Clarification:**  
> - **Backend API & Data Layer Verification:** All 84 screens have backend REST APIs implemented, DTO-validated, and verified through automated Jest test suites and live transactional PostgreSQL integration tests (`run-phase1-integration.ts`, `run-phase2-integration.ts`, `test_returns_concurrency.js`, `verify_returns_correctness.js`).
> - **Browser-Level UI Verification:** Actual end-to-end browser-level UI testing (e.g., clicking React components or rendering forms in a live web browser via Cypress or Playwright) has **NOT** been performed in this backend milestone and is reserved for frontend client integration.
> 
> **Alternative Strict Gap Classification:**  
> If Screen 23 is categorized under *Not Implemented / Backend Gap* due to the missing update capability rather than under *Implemented with Limitations*, the distribution becomes:
> - Fully Implemented: **82**
> - Implemented with Limitations: **1** (Screen 14)
> - Deferred (Missing DB Schema): **0**
> - Not Implemented / Backend Gap: **1** (Screen 23)
> - **Total: $82 + 1 + 0 + 1 = 84$ Screens.**

---
*Document audited and verified against source controllers, DTOs, and test suites in `C:\Users\Nande\OneDrive\Desktop\kollector-backend`.*
