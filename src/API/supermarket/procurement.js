import { get, patch, post, request, withQuery } from "./shared.js";

export const procurementApi = {
	suppliers: (params = {}) => request(withQuery("/supermarket/purchases/suppliers", params)),
	supplier: (id) => get(`/supermarket/purchases/suppliers/${id}`),
	createSupplier: (body) => post("/supermarket/purchases/suppliers", body),
	updateSupplier: (id, body) => patch(`/supermarket/purchases/suppliers/${id}`, body),

	purchaseOrders: (params = {}) => request(withQuery("/supermarket/purchases/orders", params)),
	purchaseOrder: (id) => get(`/supermarket/purchases/orders/${id}`),
	createPurchaseOrder: (body) => post("/supermarket/purchases/orders", body),
	approvePurchaseOrder: (id) => post(`/supermarket/purchases/orders/${id}/approve`),
	closePurchaseOrder: (id, note) => post(`/supermarket/purchases/orders/${id}/close`, { note }),
	receiveGoods: (id, body, idempotencyKey) => post(`/supermarket/purchases/orders/${id}/receive`, body, { idempotencyKey }),

	purchaseReturns: (params = {}) => request(withQuery("/supermarket/purchases/returns", params)),
	purchaseReturn: (id) => get(`/supermarket/purchases/returns/${id}`),
	purchaseReturnContext: (params) => request(withQuery("/supermarket/purchases/returns/context", params)),
	createPurchaseReturn: (body) => post("/supermarket/purchases/returns", body),
	updatePurchaseReturn: (id, body) => patch(`/supermarket/purchases/returns/${id}`, body),
	submitPurchaseReturn: (id) => post(`/supermarket/purchases/returns/${id}/submit`),
	approvePurchaseReturn: (id) => post(`/supermarket/purchases/returns/${id}/approve`),
	rejectPurchaseReturn: (id, reason) => post(`/supermarket/purchases/returns/${id}/reject`, { reason }),
	cancelPurchaseReturn: (id, reason) => post(`/supermarket/purchases/returns/${id}/cancel`, { reason }),

	purchaseInvoices: (params = {}) => request(withQuery("/supermarket/purchases/invoices", params)),
	createPurchaseInvoice: (body) => post("/supermarket/purchases/invoices", body),
	shippingDispute: (id, body, idempotencyKey) => post(`/supermarket/purchases/invoices/${id}/shipping-dispute`, body, { idempotencyKey }),
	decideShippingDispute: (id, body, idempotencyKey) => post(`/supermarket/purchases/invoices/${id}/shipping-dispute/decision`, body, { idempotencyKey }),

	payables: (params = {}) => request(withQuery("/supermarket/purchases/payables", params)),
	recordSupplierPayment: (id, body, idempotencyKey) => post(`/supermarket/purchases/payables/${id}/payments`, body, { idempotencyKey }),
};
