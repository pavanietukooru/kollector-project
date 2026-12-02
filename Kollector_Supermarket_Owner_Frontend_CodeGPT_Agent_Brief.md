# CODEGPT AGENT TASK — BUILD KOLLECTOR SUPERMARKET OWNER WEB FRONTEND

## 1. Your role and objective

Act as a senior React frontend engineer. Build the **Kollector Supermarket Owner Web** frontend from the accompanying authoritative backend handoff document:

`SUPERMARKET_OWNER_WEB_API_HANDOFF (2).md`

The handoff document is the source of truth for:
- Owner Web screen scope and screen-to-API mapping
- API endpoints, HTTP methods, query parameters and request bodies
- Authentication and token refresh
- Organization and branch context
- Pagination, error handling and export responses
- Features that are deferred and must not be connected to APIs

Read the complete handoff document before coding. Do not rely only on this task file.

**Main goal:** deliver a polished, responsive, functional React application for supermarket owners and authorized managers. Build actual screens and working navigation, not just a static landing page or a single dashboard mockup.

## 2. Existing project and change-safety rules

1. First inspect the repository structure, `package.json`, existing routes, components, styling system, API utilities, and environment files.
2. Reuse the project's existing setup and conventions. The expected stack is **React + Vite + Tailwind CSS**, but verify the repository before making assumptions.
3. Do not replace working project configuration or rewrite unrelated files.
4. Do not create a second app inside the existing app.
5. Do not change backend code, database schema, or backend contracts.
6. If the project already has authentication, routing, layout, reusable components, or API helpers, extend them instead of duplicating them.
7. Before editing, provide a short implementation plan. Then implement the application in small, coherent steps.
8. Keep code modular, readable and beginner-maintainable. Use meaningful component, variable and file names.
9. Do not leave dead buttons, fake links, empty pages, or controls that appear functional but do nothing.
10. Do not claim an API integration works unless it has been implemented and tested against the configured backend. If the backend is unavailable, build the integration layer and show a clear connection/error state.

## 3. Technical implementation requirements

- React functional components and hooks.
- React Router (reuse an existing router if present).
- Tailwind CSS (reuse existing styling configuration).
- Centralized API client using `fetch` or the project's existing HTTP client.
- Centralized authentication/session handling.
- Reusable form fields, buttons, cards, tables, status badges, filters, pagination, modal/drawer and loading/empty/error states.
- Use a chart library only if one is already installed or add a small, suitable dependency after checking the project.
- Use accessible labels, keyboard-friendly controls, visible focus states and confirmation dialogs for destructive/financial actions.
- Responsive layout for desktop, tablet and mobile. Desktop owner dashboard is the primary target, but mobile must remain usable.
- Currency display should support Indian Rupees (₹), and dates/times should be presented clearly for the store user. Preserve ISO timestamps when sending requests.
- Never put secrets or access tokens in source code.

### Suggested project organization

Adapt this to the existing repository; do not force this exact structure if the project already has a good convention.

```text
src/
  app/
    App.jsx
    router.jsx
  api/
    httpClient.js
    authApi.js
    organizationApi.js
    branchApi.js
    dashboardApi.js
    productsApi.js
    categoriesApi.js
    inventoryApi.js
    procurementApi.js
    salesApi.js
    returnsApi.js
    financeApi.js
    customersApi.js
    reportsApi.js
    settingsApi.js
    staffApi.js
    supportApi.js
  components/
    layout/
      OwnerLayout.jsx
      Sidebar.jsx
      Topbar.jsx
      BranchSelector.jsx
    common/
      DataTable.jsx
      SearchInput.jsx
      FilterBar.jsx
      Pagination.jsx
      StatusBadge.jsx
      ConfirmDialog.jsx
      Modal.jsx
      Drawer.jsx
      FormField.jsx
      LoadingState.jsx
      EmptyState.jsx
      ErrorState.jsx
  features/
    auth/
    business/
    dashboard/
    branches/
    staff/
    products/
    categories/
    inventory/
    stock-counts/
    stock-transfers/
    suppliers/
    purchase-orders/
    purchase-invoices/
    payables/
    sales/
    returns/
    refunds/
    customers/
    khata/
    reports/
    audit/
    settings/
    support/
  hooks/
  utils/
  styles/
```

## 4. Backend connectivity — mandatory rules

Backend local base URL from the handoff:
- `http://localhost:3000`

The backend supports both route prefixes:
- Canonical: `/api/v1/...`
- Direct controller: `/...`

Choose one prefix consistently, preferably `/api/v1`, and make it configurable through an environment variable. Do not mix prefixes in different API modules.

Suggested environment variable:
```env
VITE_API_BASE_URL=http://localhost:3000/api/v1
```

If the repository already has an environment variable or API base URL, preserve and use it. Do not hardcode a production URL.

### Authentication

- Login: `POST /auth/login`
- Refresh: `POST /auth/refresh`
- Current user: `GET /auth/me`
- Logout: `POST /auth/logout`
- Send `Authorization: Bearer <accessToken>` for protected requests.
- On `401`, attempt token refresh once, update the stored token, and retry the original request once.
- Prevent infinite refresh/retry loops.
- If refresh fails, clear the session and route to sign in.
- Use the request and response shapes in the handoff. Login request uses `{ identifier, password }`.
- Do not assume every endpoint wraps its response in `{ data: ... }`; follow each endpoint's documented envelope.
- Do not expose tokens in console logs.

### Organization and branch context

- After login, call `GET /auth/me` and `GET /organizations` as appropriate.
- If the user has multiple organizations, require selection and call `POST /organizations/select` with `{ organizationId }`.
- Include `X-Organization-Id: <uuid>` on requests when multiple organizations require explicit context.
- Store the active organization context safely and allow switching organizations.
- Organization-wide owners/managers can switch branches.
- Branch-restricted staff must remain locked to their assigned branch; do not let the UI imply they can access another branch.
- Inventory requests **must include `branchId`** as a query parameter.
- Provide a branch selector for authorized users and pass the selected branch context to applicable APIs.
- Do not invent organization IDs, branch IDs, roles or permissions.

### Pagination and filters

Implement the exact pagination parameter names and defaults from the handoff. Important examples:
- Products: `page` default 1, `limit` default 25, max 100.
- Inventory: `page` default 1, `limit` default 20, max 100; `branchId` required.
- Most operational lists: `page` default 1, `limit` default 20, max 100.
- Audit: `page` default 1, `limit` default 25, max 100.
- Reports: `page` default 1, `limit` default 50, max 200.

Read the endpoint-specific pagination table in the handoff. Do not impose one generic response envelope: some endpoints return `data`, audit returns `logs`, staff returns `staff`, and other endpoints have their own response structures.

### Error handling

Handle and display backend validation errors. NestJS errors may contain:
```json
{
  "statusCode": 400,
  "message": ["validation message"],
  "error": "Bad Request",
  "timestamp": "...",
  "path": "..."
}
```
Display useful messages near the relevant form or in a clear notification. Handle at least `400`, `401`, `403`, `404`, `409` and `500`. Never silently swallow errors.

### Idempotency

For the protected state-changing endpoints listed in the handoff, generate a UUID v4 per user-initiated operation and send:
`Idempotency-Key: <uuid>`

Protected operations include:
- `POST /supermarket/purchases/payables/:id/payments`
- `POST /supermarket/finance/refunds/:id/decision`
- `POST /supermarket/inventory/adjust`
- `POST /supermarket/stock-transfers/:id/dispatch`
- `POST /supermarket/stock-counts/:id/post`

Do not generate a new key for an automatic retry of the same operation.

## 5. Main application shell and navigation

Build a consistent owner portal shell with:
- Left sidebar navigation, collapsible on smaller screens
- Kollector brand area
- Organization/store switcher
- Branch selector where permitted
- Top bar with page title/breadcrumbs, notifications and user menu
- Main content area
- Logout action

Suggested navigation groups (use these to organize the modules; match route names to the handoff):
1. Overview
   - Dashboard
2. Store operations
   - Products
   - Categories
   - Inventory
   - Stock Counts
   - Stock Transfers
3. Procurement
   - Purchase Orders
   - Suppliers
   - Purchase Invoices
   - Payables
   - Purchase Returns (disabled/Coming Soon — see section 7)
4. Sales & customers
   - Sales
   - Customer Returns
   - Refunds
   - Customers
   - Khata / Customer Credit
5. People & locations
   - Branches
   - Staff
6. Insights
   - Reports
   - Audit Log
7. Administration
   - Business Settings
   - Payment Settings
   - Tax & GST
   - Notification Settings
   - Help & Support

Use route paths corresponding to the handoff (for example `/products`, `/inventory`, `/purchases`, `/suppliers`, `/reports`, `/audit`, `/settings/business`). Keep the signed-in owner experience inside the shared layout.

## 6. Screen scope — build the Owner Web screens

The handoff's screen-to-API matrix contains **84 numbered Owner Web screens** (from the source PDF pages 1–87). Build the screens and dialogs listed below, including their relevant detail pages, forms, filters and actions. Some numbered screens are dialogs or drawers belonging to a parent page; implement them as such rather than creating unnecessary standalone pages.

### A. Authentication and organization

1. Sign in
   - Email/mobile identifier and password
   - Validation, loading and backend error messages
   - Forgot-password/other auth flows only if supported by the existing project/backend contract; do not invent endpoints.
2. Select business / organization
   - Organization cards/list from `GET /organizations`
   - Select action using `POST /organizations/select`
3. Store switcher in the top bar
   - Organization and branch context
   - Respect user role and branch restrictions

### B. Dashboard

4. Dashboard overview
   - KPI cards: today's net sales, order count, average bill value, inventory valuation, low-stock count, expiring-soon count, pending customer refunds, pending payables.
   - Sales trend chart.
   - Payment methods breakdown.
   - Branch/date filters where supported.
5. Dashboard with alerts
   - Low stock and expiry alerts from dashboard response.
   - Top-selling products table.
   - Alert links should navigate to the relevant filtered page.
6. Dashboard date-range picker dialog
   - Apply `from` and `to` query parameters.
7. Notification popover
   - Show dashboard alerts; link to relevant inventory/refund pages.
8. Dashboard store switch dropdown
   - Use organization and branch APIs; obey permissions.

Dashboard endpoints:
- `GET /supermarket/dashboard`
- `GET /supermarket/dashboard/sales-trend`
- `GET /supermarket/dashboard/payments`
- `GET /supermarket/dashboard/top-products`

### C. Business settings, refunds, branches, staff, sales, returns

9. Business settings page — `GET/PATCH /supermarket/settings/business`
10. Refunds queue — `GET /supermarket/finance/refunds`; detail and decision dialog — `GET /supermarket/finance/refunds/:id`, `POST /supermarket/finance/refunds/:id/decision`
11. Branch directory — `GET/POST /branches`; branch details/update; operating hours; holidays; pause/resume as documented.
12. Products list — see product module below.
13. Staff directory and attendance — `GET/POST /staff`, staff details/updates/roles, roles and permissions, `GET /attendance/summary`.
14. Sales list and sale detail — `GET /supermarket/sales`, `GET /supermarket/sales/:id`. This is a lookup/review screen, not a POS checkout interface.
15. Customer returns queue and inspection/decision — `GET /supermarket/returns`, `GET /supermarket/returns/:id`, `POST /supermarket/returns/:id/decide`. Owner Web reviews returns entered by the counter; do not build the counter intake flow as an Owner Web function.
16. Inventory stock list and stock-adjustment dialogs — `GET /supermarket/inventory`, `GET /supermarket/inventory/:productId`, `POST /supermarket/inventory/adjust`.

### D. Procurement and catalog

17. Purchase orders list — `GET /supermarket/purchases/orders`
18. Suppliers list — `GET /supermarket/purchases/suppliers`
19. Add supplier dialog — `POST /supermarket/purchases/suppliers`
20. New purchase order dialog/form — `POST /supermarket/purchases/orders`
21. Purchase order detail — `GET /supermarket/purchases/orders/:id`
22. Approve/close purchase order actions where documented.
23. Goods receipt / receive items dialog — `POST /supermarket/purchases/orders/:id/receive`
24. Purchase invoices list and create invoice — `GET/POST /supermarket/purchases/invoices`
25. Payables list — `GET /supermarket/purchases/payables`
26. Record supplier payment dialog — `POST /supermarket/purchases/payables/:id/payments` with idempotency key.
27. Supplier detail and edit — `GET /supermarket/purchases/suppliers/:id`, `PATCH /supermarket/purchases/suppliers/:id`.

### E. Products, categories and inventory

28. Products listing with search, category, status, brand and perishable filters.
29. Add new product modal — `POST /supermarket/products`.
30. Edit product sheet — `GET/PATCH /supermarket/products/:id`.
31. Deactivate product action — `POST /supermarket/products/:id/deactivate`.
32. Multi-branch pricing modal — `PUT /supermarket/products/:id/branch-prices`.
33. Categories listing with hierarchy — `GET /supermarket/categories`.
34. Add category dialog — `POST /supermarket/categories`.
35. Edit/retire category — `PATCH /supermarket/categories/:id`, `POST /supermarket/categories/:id/retire`.
36. Inventory list with required branch filter — `GET /supermarket/inventory`.
37. Adjust stock dialogs for relevant products/reasons — `POST /supermarket/inventory/adjust`.
38. Opening stock modal — `POST /supermarket/inventory/opening-stock`.
39. Batch tracking and expiry modal — `GET /supermarket/inventory/batches`.
40. Stock movement ledger drawer — `GET /supermarket/inventory/movements`.
41. Near-expiry threshold configuration — `PUT /supermarket/inventory/near-expiry-threshold`.
42. Inventory valuation view if supported — `GET /supermarket/inventory/valuation`.

### F. Stocktaking and transfers

43. Stock count list — `GET /supermarket/stock-counts`.
44. Start stock count dialog — `POST /supermarket/stock-counts`.
45. Stock count detail/entry drawer — `GET /supermarket/stock-counts/:id`, `POST /supermarket/stock-counts/:id/items`.
46. Complete stock count — `POST /supermarket/stock-counts/:id/complete`.
47. Review variances and post adjustment — `POST /supermarket/stock-counts/:id/post` with idempotency key.
48. Cancel stock count — `POST /supermarket/stock-counts/:id/cancel`.
49. Stock transfers list — `GET /supermarket/stock-transfers`.
50. Request transfer dialog — `POST /supermarket/stock-transfers`.
51. Transfer detail — `GET /supermarket/stock-transfers/:id`.
52. Dispatch transfer — `POST /supermarket/stock-transfers/:id/dispatch` with idempotency key.
53. Receive transfer — `POST /supermarket/stock-transfers/:id/receive`.
54. Cancel transfer — `POST /supermarket/stock-transfers/:id/cancel`.

### G. Reports and audit

55. Reports overview/catalog — `GET /supermarket/reports` (or `/supermarket/reports/overview`).
56. Multi-report export dialog — `POST /supermarket/reports/export`.
57. Sales report and export.
58. Payments report and export.
59. Products report and export.
60. COGS and margin reports and export.
61. Inventory and inventory valuation reports and export.
62. Shrinkage report and export.
63. Low-stock report.
64. Expiry report.
65. Tax/GST report.
66. Audit log listing with filters — `GET /supermarket/audit`, `GET /supermarket/audit/filters`.
67. Audit export dialog/action — `GET /supermarket/audit/export`.

Report endpoints and exact report identifiers are in Module 17 of the handoff. Use the unified export response `{ filename, mimeType, fileSize, base64 }` and implement the Base64-to-Blob download correctly. Do not display the Base64 string to the user.

### H. Payments, taxes, notifications and support

68. Payment settings — `GET/PATCH /supermarket/settings/payments`.
69. Tax/GST settings — `GET/PATCH /supermarket/settings/taxes`, `GET /supermarket/settings/taxes/classes`, `GET /supermarket/settings/taxes/policy`.
70. Add tax slab dialog — `POST /supermarket/settings/taxes/classes`.
71. Notification settings — `GET/PATCH /supermarket/settings/notifications`.
72. Help & Support center — `GET /support/topics`, `GET /support/status`, `GET /support/contact`, `GET/POST /support/tickets`.

The source handoff explains that support topic labels in the design and backend category IDs are not a one-to-one mapping. Do not assume a mapping that the backend does not provide. Prefer rendering dynamic topic titles from the API, or use an explicitly client-side display mapping without changing backend category IDs.

### I. Customer CRM and Khata

73. Customers directory — `GET /supermarket/customers`.
74. Add customer sheet — `POST /supermarket/customers`.
75. Customer profile / Khata detail — `GET /supermarket/customers/:id`.
76. Enable/disable credit account modal — `PATCH /supermarket/customers/:id/credit-account`.
77. Adjust credit limit modal — `PATCH /supermarket/customers/:id/credit-limit`.
78. Settle Khata balance modal — `POST /supermarket/customers/:id/credit-settlement`.
79. Khata transaction statement drawer — `GET /supermarket/customers/credit/ledger` (customerId required).
80. Close Khata account confirmation — `POST /supermarket/customers/:id/credit-account/close`; show backend/business-rule errors, including outstanding balance restrictions.

**Important:** The matrix uses screen numbering and some screens combine multiple dialogs/details. Use the exact screen-to-endpoint matrix in the handoff as the final authority if numbering or grouping in this implementation brief differs.

## 7. Deferred purchase-return feature — do not implement API integration

Purchase Returns are explicitly **DEFERRED** because the required database schema does not exist under the ZERO DDL constraint.

Affected source screen numbers: **6, 7, 33, 34 and 35**.

Rules:
- Do not call `/supermarket/purchases/returns` or any purchase-return endpoint.
- Do not fabricate purchase-return data or pretend the workflow is operational.
- Hide or disable the Purchase Returns navigation item, or show a clearly labelled **Coming Soon / Under Maintenance** placeholder.
- Do not confuse purchase returns with customer returns. Customer Returns are supported and must be implemented using the owner review endpoints.

## 8. Important scope exclusions

- Do not build POS Counter screens (source PDF pages 88–104).
- Do not build cashier checkout/cart/payment collection workflows.
- Do not build restaurant-only modules or restaurant APIs.
- `POST /supermarket/returns` is the POS counter intake endpoint; it is not the Owner Web review action. Owner Web should use the documented GET queue/detail and `POST /:id/decide` endpoints.
- Do not add database tables or alter backend schema.

## 9. UI/UX quality expectations

Create a professional supermarket operations dashboard. Use a clean enterprise admin design:
- Clear visual hierarchy and consistent spacing.
- Light neutral page background, white content surfaces, restrained brand accent.
- Readable typography and consistent icon style.
- Sidebar active states and clear section grouping.
- KPI cards with meaningful labels and formatted values.
- Tables with sticky or clear headers, row hover, status badges, responsive overflow, search, filters and pagination.
- Forms with labels, required indicators, inline validation and helpful error text.
- Modals for short focused actions; drawers for detailed records/ledgers.
- Confirmation step for deactivate, cancel, reject, approve, close account, payment, dispatch and stock posting actions.
- Loading skeletons/spinners, empty states, retryable error states and success feedback.
- Do not fill the interface with arbitrary gradients, decorative charts or fake metrics.
- Do not hardcode sample business records as if they came from the backend. If a development preview needs mock data, isolate it behind an explicit mock/demo mode and label it clearly.

## 10. Functional acceptance checklist

The implementation is not complete until:

### Application foundation
- [ ] Existing project setup preserved.
- [ ] App starts with the documented project command.
- [ ] All required routes load directly and through navigation.
- [ ] Shared layout is responsive.
- [ ] No broken imports, console errors or placeholder links.

### Authentication and context
- [ ] Login calls the real endpoint.
- [ ] Access/refresh token handling works as documented.
- [ ] Session restoration uses `/auth/me`.
- [ ] Logout calls the documented endpoint and clears local session.
- [ ] Organization selection and organization header work.
- [ ] Branch selection respects permissions.
- [ ] Inventory calls always include branchId.

### Screens and APIs
- [ ] Every supported Owner Web module in the handoff has a usable page or dialog.
- [ ] Lists use endpoint-specific pagination and filters.
- [ ] Create/update/detail/action flows use the documented HTTP method and payload.
- [ ] Customer returns are owner review only, not POS intake.
- [ ] Purchase Returns are visibly deferred and make no API calls.
- [ ] Reports export downloads a real file from the Base64 response.
- [ ] Audit filters/export are implemented.
- [ ] Support topics/status/contact/tickets use the documented shared endpoints.

### Reliability
- [ ] Loading, empty, success and error states exist.
- [ ] Backend validation messages are visible.
- [ ] Protected mutations use idempotency keys as specified.
- [ ] Destructive and financial actions require confirmation.
- [ ] No fake success notifications.
- [ ] No fabricated backend fields, endpoints or business rules.

## 11. How to work and report progress

Work in phases and keep the app runnable after each phase:

**Phase 1 — Inspect and plan**
- Inspect current repository and identify existing components/configuration.
- Summarize the architecture and files you intend to create/change.
- Identify any missing information from the backend handoff.

**Phase 2 — Foundation**
- Configure API base URL.
- Implement API client, auth/session handling, routing, owner layout, sidebar, topbar, organization/branch context.
- Build sign-in and business selection.

**Phase 3 — Core store operations**
- Dashboard, products, categories, inventory, stock counts and transfers.

**Phase 4 — Procurement and finance**
- Suppliers, purchase orders, invoices, payables, sales, customer returns, refunds.

**Phase 5 — Customers and administration**
- Customers, Khata, branches, staff, settings, support, audit.

**Phase 6 — Reports and quality**
- All reports, filters, export downloads, responsive checks, integration checks and error states.

After each phase:
1. List files created/changed.
2. State what is implemented and what remains.
3. Run available lint/build/test commands.
4. Fix errors before moving to the next phase.
5. Do not stop after generating a plan or only building the dashboard. Continue until the full supported Owner Web scope is implemented, unless blocked by a missing backend contract or user decision.

## 12. Final delivery report

At completion, provide:
- Implemented routes/screens grouped by module.
- API integrations completed.
- Features intentionally deferred or excluded.
- Environment variables and setup commands.
- Build/test results.
- Any endpoint or response-shape mismatches discovered (with exact details), without silently changing the contract.

**Start by inspecting the existing repository and reading the complete `SUPERMARKET_OWNER_WEB_API_HANDOFF (2).md`. Do not start by generating a generic dashboard.**
