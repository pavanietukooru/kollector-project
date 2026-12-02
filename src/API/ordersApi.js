import { request, withQuery } from "./client.js";

export const ordersApi = {
	create: (body) => request("/orders", { method: "POST", body }),
	list: (params = {}) => request(withQuery("/orders", params)),
	get: (orderId) => request(`/orders/${encodeURIComponent(orderId)}`),
	cancel: (orderId, body) => request(`/orders/${encodeURIComponent(orderId)}/cancel`, { method: "POST", body }),
	getBill: (orderId) => request(`/orders/${encodeURIComponent(orderId)}/bill`),
	getPaymentMethods: () => request("/orders/payment-methods"),
	settle: (orderId, body) => request(`/orders/${encodeURIComponent(orderId)}/settle`, { method: "POST", body }),
};