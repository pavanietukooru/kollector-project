import { get, post, withQuery } from "./shared.js";

export const posApi = {
	posTerminals: (params = {}) => get(withQuery("/supermarket/pos/terminals", params)),
	currentPosShift: (params = {}) => get(withQuery("/supermarket/pos/shifts/current", params)),
	openPosShift: (body, idempotencyKey) => post("/supermarket/pos/shifts/open", body, { idempotencyKey }),
	posShiftCashMovement: (id, body, idempotencyKey) => post(`/supermarket/pos/shifts/${id}/cash-movements`, body, { idempotencyKey }),
	closePosShift: (id, body, idempotencyKey) => post(`/supermarket/pos/shifts/${id}/close`, body, { idempotencyKey }),
	forceClosePosShift: (id, body, idempotencyKey) => post(`/supermarket/pos/shifts/${id}/force-close`, body, { idempotencyKey }),
	approvePosShift: (id, body) => post(`/supermarket/pos/shifts/${id}/approve`, body),
	posShiftXReport: (id) => get(`/supermarket/pos/shifts/${id}/x-report`),
	posShiftZReport: (id) => get(`/supermarket/pos/shifts/${id}/z-report`),
	posCatalog: (params = {}) => get(withQuery("/supermarket/pos/catalog", params)),
	posCustomers: (params = {}) => get(withQuery("/supermarket/pos/customers", params)),
	posCustomerCredit: (id) => get(`/supermarket/pos/customers/${id}/credit`),
	createPosOrder: (body, idempotencyKey) => post("/supermarket/pos/orders", body, { idempotencyKey }),
	payPosOrder: (id, body, idempotencyKey) => post(`/supermarket/pos/orders/${id}/pay`, body, { idempotencyKey }),
	holdPosOrder: (id, body = {}) => post(`/supermarket/pos/orders/${id}/hold`, body),
	cancelPosOrder: (id, body = {}) => post(`/supermarket/pos/orders/${id}/cancel`, body),
	posOrders: (params = {}) => get(withQuery("/supermarket/pos/orders", params)),
	posOrder: (id) => get(`/supermarket/pos/orders/${id}`),
	posPayments: (params = {}) => get(withQuery("/supermarket/pos/payments", params)),
	createInstantPosSale: (body, idempotencyKey) => post("/supermarket/pos/sales", body, { idempotencyKey }),
};
