import { request, withQuery } from "./client.js";

// ---------------------------------------------------------------------------
// Kollector Supermarket Owner Web — API layer.
// Every endpoint below is taken verbatim from SUPERMARKET_OWNER_WEB_API_HANDOFF.md
// (the UPDATED handoff — single source of truth).
// Base path: /api/v1 (dual-path middleware treats it identically to /supermarket).
// ---------------------------------------------------------------------------

// Generates a UUID v4 per user-initiated mutation (handoff §1 Idempotency Protection).
export const uuid = () =>
	globalThis.crypto?.randomUUID?.() || `k-${Date.now()}-${Math.random().toString(16).slice(2)}`;

// Protected endpoints that require an Idempotency-Key header (updated handoff §1).
const IDEMPOTENT_PATHS = [
	"/purchases/payables/",
	"/finance/refunds/",
	"/inventory/adjust",
	"/stock-transfers/",
	"/stock-counts/",
	"/customers/",
];

const shouldSendIdempotencyKey = (path, method) =>
	method !== "GET" && IDEMPOTENT_PATHS.some((fragment) => path.includes(fragment));

const send = (path, options = {}) => {
	const { idempotencyKey, ...rest } = options;
	if (shouldSendIdempotencyKey(path, rest.method)) {
		rest.headers = { ...(rest.headers || {}), "Idempotency-Key": idempotencyKey || uuid() };
	}
	return request(path, rest);
};

const get = (path) => request(path);
const post = (path, body, options = {}) => send(path, { method: "POST", body, ...options });
const patch = (path, body, options = {}) => send(path, { method: "PATCH", body, ...options });
const put = (path, body, options = {}) => request(path, { method: "PUT", body, ...options });

export const supermarketApi = {
	// ---- Module 1: Owner Dashboard ----
	dashboard: (params = {}) => request(withQuery("/supermarket/dashboard", params)),
	dashboardSalesTrend: (params = {}) => request(withQuery("/supermarket/dashboard/sales-trend", params)),
	dashboardPayments: (params = {}) => request(withQuery("/supermarket/dashboard/payments", params)),
	dashboardTopProducts: (params = {}) => request(withQuery("/supermarket/dashboard/top-products", params)),

	// ---- Module 2: Audit Trail ----
	audit: (params = {}) => request(withQuery("/supermarket/audit", params)),
	auditFilters: () => get("/supermarket/audit/filters"),
	exportAudit: (params = {}) => request(withQuery("/supermarket/audit/export", params)),

	// ---- Module 3: Products & Catalog ----
	products: (params = {}) => request(withQuery("/supermarket/products", params)),
	product: (id) => get(`/supermarket/products/${id}`),
	createProduct: (body) => post("/supermarket/products", body),
	updateProduct: (id, body) => patch(`/supermarket/products/${id}`, body),
	deactivateProduct: (id) => post(`/supermarket/products/${id}/deactivate`),
	setBranchPrices: (id, body) => put(`/supermarket/products/${id}/branch-prices`, body),

	// ---- Module 4: Categories ----
	categories: () => get("/supermarket/categories"),
	createCategory: (body) => post("/supermarket/categories", body),
	updateCategory: (id, body) => patch(`/supermarket/categories/${id}`, body),
	retireCategory: (id) => post(`/supermarket/categories/${id}/retire`),
	
	// ---- Module 5: Inventory, Batches & Adjustments ----
	inventory: (params = {}) => request(withQuery("/supermarket/inventory", params)),
	inventoryItem: (productId, params = {}) => request(withQuery(`/supermarket/inventory/${productId}`, params)),
	adjustInventory: (body, idempotencyKey) => post("/supermarket/inventory/adjust", body, { idempotencyKey }),
	openingStock: (body) => post("/supermarket/inventory/opening-stock", body),
	movements: (params = {}) => request(withQuery("/supermarket/inventory/movements", params)),
	batches: (params = {}) => request(withQuery("/supermarket/inventory/batches", params)),
	setNearExpiryThreshold: (body) => put("/supermarket/inventory/near-expiry-threshold", body),
	inventoryValuation: (params = {}) => request(withQuery("/supermarket/inventory/valuation", params)),

	// ---- Module 6: Stock Counts (updated handoff lifecycle: start → items → submit-review → approve) ----
	stockCounts: (params = {}) => request(withQuery("/supermarket/stock-counts", params)),
	stockCount: (countId) => get(`/supermarket/stock-counts/${countId}`),
	startStockCount: (body) => post("/supermarket/stock-counts", body),
	startCounting: (countId) => post(`/supermarket/stock-counts/${countId}/start`),
	addStockCountItems: (countId, body) => put(`/supermarket/stock-counts/${countId}/items`, body),
	submitStockCountReview: (countId) => post(`/supermarket/stock-counts/${countId}/submit-review`),
	approveStockCount: (countId, idempotencyKey) => post(`/supermarket/stock-counts/${countId}/approve`, {}, { idempotencyKey }),
	cancelStockCount: (countId) => post(`/supermarket/stock-counts/${countId}/cancel`),

	// ---- Module 7: Stock Transfers (updated lifecycle: approve/reject before dispatch) ----
	stockTransfers: (params = {}) => request(withQuery("/supermarket/stock-transfers", params)),
	stockTransfer: (id) => get(`/supermarket/stock-transfers/${id}`),
	requestTransfer: (body) => post("/supermarket/stock-transfers", body),
	approveTransfer: (id) => post(`/supermarket/stock-transfers/${id}/approve`),
	rejectTransfer: (id, body) => post(`/supermarket/stock-transfers/${id}/reject`, body),
	dispatchTransfer: (id, idempotencyKey) => post(`/supermarket/stock-transfers/${id}/dispatch`, {}, { idempotencyKey }),
	receiveTransfer: (id, body, idempotencyKey) => post(`/supermarket/stock-transfers/${id}/receive`, body, { idempotencyKey }),
	cancelTransfer: (id) => post(`/supermarket/stock-transfers/${id}/cancel`),

	// ---- Module 8: Suppliers ----
	suppliers: (params = {}) => request(withQuery("/supermarket/purchases/suppliers", params)),
	supplier: (id) => get(`/supermarket/purchases/suppliers/${id}`),
	createSupplier: (body) => post("/supermarket/purchases/suppliers", body),
	updateSupplier: (id, body) => patch(`/supermarket/purchases/suppliers/${id}`, body),

	// ---- Module 9: Purchase Orders (create body per updated handoff: branchId required) ----
	purchaseOrders: (params = {}) => request(withQuery("/supermarket/purchases/orders", params)),
	purchaseOrder: (id) => get(`/supermarket/purchases/orders/${id}`),
	createPurchaseOrder: (body) => post("/supermarket/purchases/orders", body),
	approvePurchaseOrder: (id) => post(`/supermarket/purchases/orders/${id}/approve`),
	closePurchaseOrder: (id, note) => post(`/supermarket/purchases/orders/${id}/close`, { note }),
	receiveGoods: (id, body, idempotencyKey) => post(`/supermarket/purchases/orders/${id}/receive`, body, { idempotencyKey }),

	// ---- Module 9b: Purchase Returns & Vendor Debit Notes (now IMPLEMENTED) ----
	purchaseReturns: (params = {}) => request(withQuery("/supermarket/purchases/returns", params)),
	purchaseReturn: (id) => get(`/supermarket/purchases/returns/${id}`),
	purchaseReturnContext: (params) => request(withQuery("/supermarket/purchases/returns/context", params)),
	createPurchaseReturn: (body) => post("/supermarket/purchases/returns", body),
	updatePurchaseReturn: (id, body) => patch(`/supermarket/purchases/returns/${id}`, body),
	submitPurchaseReturn: (id) => post(`/supermarket/purchases/returns/${id}/submit`),
	approvePurchaseReturn: (id) => post(`/supermarket/purchases/returns/${id}/approve`),
	rejectPurchaseReturn: (id, reason) => post(`/supermarket/purchases/returns/${id}/reject`, { reason }),
	cancelPurchaseReturn: (id, reason) => post(`/supermarket/purchases/returns/${id}/cancel`, { reason }),

	// ---- Module 10: Supplier Invoices (updated body: purchaseOrderId, shippingCharges, line items) ----
	purchaseInvoices: (params = {}) => request(withQuery("/supermarket/purchases/invoices", params)),
	createPurchaseInvoice: (body) => post("/supermarket/purchases/invoices", body),

	// ---- Module 11: Accounts Payable (payment body: referenceNumber, paymentDate) ----
	payables: (params = {}) => request(withQuery("/supermarket/purchases/payables", params)),
	recordSupplierPayment: (id, body, idempotencyKey) => post(`/supermarket/purchases/payables/${id}/payments`, body, { idempotencyKey }),

	// ---- Module 12: Sales (operational lookup) ----
	sales: (params = {}) => request(withQuery("/supermarket/sales", params)),
	sale: (id) => get(`/supermarket/sales/${id}`),

	// ---- Module 13: Customer Returns (owner review) ----
	returns: (params = {}) => request(withQuery("/supermarket/returns", params)),
	saleReturn: (id) => get(`/supermarket/returns/${id}`),
	decideReturn: (id, body) => post(`/supermarket/returns/${id}/decide`, body),

	// ---- Module 14: Refunds ----
	refunds: (params = {}) => request(withQuery("/supermarket/finance/refunds", params)),
	refund: (id) => get(`/supermarket/finance/refunds/${id}`),
	decideRefund: (id, body, idempotencyKey) => post(`/supermarket/finance/refunds/${id}/decision`, body, { idempotencyKey }),

	// ---- Module 15: Customers CRM ----
	customers: (params = {}) => request(withQuery("/supermarket/customers", params)),
	customer: (id) => get(`/supermarket/customers/${id}`),
	createCustomer: (body) => post("/supermarket/customers", body),

	// ---- Module 16: Customer Credit & Khata (updated handoff routes) ----
	customerKhata: (id) => get(`/supermarket/customers/${id}`),
	setCreditLimit: (id, body) => patch(`/supermarket/customers/${id}/limit`, body),
	suspendCreditAccount: (id, reason) => post(`/supermarket/customers/${id}/suspend`, { reason }),
	reactivateCreditAccount: (id, reason) => post(`/supermarket/customers/${id}/reactivate`, { reason }),
	closeCreditAccount: (id, reason) => post(`/supermarket/customers/${id}/close`, { reason }),
	recordCustomerPayment: (id, body, idempotencyKey) => post(`/supermarket/customers/${id}/payments`, body, { idempotencyKey }),
	creditLedger: (params = {}) => request(withQuery("/supermarket/customers/credit/ledger", params)),

	// ---- Module 17: Reports & Exports ----
	reportsOverview: () => get("/supermarket/reports/overview"),
	report: (reportType, params = {}) => request(withQuery(`/supermarket/reports/${reportType}`, params)),
	exportReports: (body) => post("/supermarket/reports/export", body),

	// ---- Module 18: Store Settings ----
	businessSettings: () => get("/supermarket/settings/business"),
	updateBusinessSettings: (body) => patch("/supermarket/settings/business", body),
	paymentSettings: () => get("/supermarket/settings/payments"),
	updatePaymentSettings: (body) => patch("/supermarket/settings/payments", body),
	taxSettings: () => get("/supermarket/settings/taxes"),
	updateTaxSettings: (body) => patch("/supermarket/settings/taxes", body),
	taxClasses: () => get("/supermarket/settings/taxes/classes"),
	createTaxClass: (body) => post("/supermarket/settings/taxes/classes", body),
	taxPolicy: () => get("/supermarket/settings/taxes/policy"),
	notificationSettings: () => get("/supermarket/settings/notifications"),
	updateNotificationSettings: (body) => patch("/supermarket/settings/notifications", body),

	// ---- Shared: Branches (handoff §3 Branches Directory & Schedules) ----
	branches: (params = {}) => request(withQuery("/branches", params)),
	branch: (id) => get(`/branches/${id}`),
	createBranch: (body) => post("/branches", body),
	updateBranch: (id, body) => patch(`/branches/${id}`, body),
	branchOperatingHours: (id) => get(`/branches/${id}/operating-hours`),
	saveBranchOperatingHours: (id, body) => put(`/branches/${id}/operating-hours`, body),
	branchHolidays: (id) => get(`/branches/${id}/holidays`),
	saveBranchHolidays: (id, body) => put(`/branches/${id}/holidays`, body),
	pauseBranch: (id) => post(`/branches/${id}/pause`),
	resumeBranch: (id) => post(`/branches/${id}/resume`),

	// ---- Shared: Staff & Attendance (updated handoff §3) ----
	staff: (params = {}) => request(withQuery("/staff", params)),
	staffMember: (id) => get(`/staff/${id}`),
	createStaff: (body) => post("/staff", body),
	updateStaff: (id, body) => patch(`/staff/${id}`, body),
	updateStaffRole: (id, roleId) => put(`/staff/${id}/roles`, { roleId }),
	deactivateStaff: (id) => request(`/staff/${id}`, { method: "DELETE" }),
	resendStaffInvite: (id) => post(`/staff/${id}/invite/resend`),
	staffRoles: () => get("/staff/roles"),
	staffRolePermissions: () => get("/staff/roles/permissions"),
	attendanceSummary: (params = {}) => request(withQuery("/attendance/summary", params)),

	// ---- Shared: Organizations ----
	organizations: () => get("/organizations"),
	selectOrganization: (organizationId) => post("/organizations/select", { organizationId }),

	// ---- Shared: Support (handoff §3) ----
	supportTopics: () => get("/support/topics"),
	supportStatus: () => get("/support/status"),
	supportContact: () => get("/support/contact"),
	supportTickets: (params = {}) => request(withQuery("/support/tickets", params)),
	createSupportTicket: (body) => post("/support/tickets", body),
};

// Extracts a readable message from a NestJS validation error envelope (handoff §1).
export const apiErrorMessage = (error, fallback = "Something went wrong. Please try again.") => {
	const payload = error?.payload || error?.body || error;
	const message = payload?.message || error?.message;
	if (Array.isArray(message)) return message.join(" · ");
	return message || fallback;
};

// Unified export payload → real file download (handoff §1 File Export Handling).
export const downloadBase64Export = ({ filename, mimeType, base64 } = {}) => {
	if (!base64) return false;
	const binary = atob(base64);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
	const blob = new Blob([bytes], { type: mimeType || "application/octet-stream" });
	const url = URL.createObjectURL(blob);
	const anchor = document.createElement("a");
	anchor.href = url;
	anchor.download = filename || `export-${Date.now()}`;
	document.body.append(anchor);
	anchor.click();
	anchor.remove();
	URL.revokeObjectURL(url);
	return true;
};
