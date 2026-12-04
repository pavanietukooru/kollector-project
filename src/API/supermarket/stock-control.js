import { get, post, put, request, withQuery } from "./shared.js";

export const stockControlApi = {
	stockCounts: (params = {}) => request(withQuery("/supermarket/stock-counts", params)),
	stockCount: (countId) => get(`/supermarket/stock-counts/${countId}`),
	startStockCount: (body) => post("/supermarket/stock-counts", body),
	startCounting: (countId) => post(`/supermarket/stock-counts/${countId}/start`),
	addStockCountItems: (countId, body) => put(`/supermarket/stock-counts/${countId}/items`, body),
	submitStockCountReview: (countId) => post(`/supermarket/stock-counts/${countId}/submit-review`),
	approveStockCount: (countId, idempotencyKey) => post(`/supermarket/stock-counts/${countId}/approve`, {}, { idempotencyKey }),
	cancelStockCount: (countId) => post(`/supermarket/stock-counts/${countId}/cancel`),

	stockTransfers: (params = {}) => request(withQuery("/supermarket/stock-transfers", params)),
	stockTransfer: (id) => get(`/supermarket/stock-transfers/${id}`),
	requestTransfer: (body) => post("/supermarket/stock-transfers", body),
	approveTransfer: (id) => post(`/supermarket/stock-transfers/${id}/approve`),
	rejectTransfer: (id, body) => post(`/supermarket/stock-transfers/${id}/reject`, body),
	dispatchTransfer: (id, idempotencyKey) => post(`/supermarket/stock-transfers/${id}/dispatch`, {}, { idempotencyKey }),
	receiveTransfer: (id, body, idempotencyKey) => post(`/supermarket/stock-transfers/${id}/receive`, body, { idempotencyKey }),
	cancelTransfer: (id) => post(`/supermarket/stock-transfers/${id}/cancel`),
};
