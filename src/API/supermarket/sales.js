import { get, post, request, withQuery } from "./shared.js";

export const salesApi = {
	sales: (params = {}) => request(withQuery("/supermarket/sales", params)),
	sale: (id) => get(`/supermarket/sales/${id}`),

	returns: (params = {}) => request(withQuery("/supermarket/returns", params)),
	createReturn: (body) => post("/supermarket/returns", body),
	saleReturn: (id) => get(`/supermarket/returns/${id}`),
	decideReturn: (id, body) => post(`/supermarket/returns/${id}/decide`, body),

	refunds: (params = {}) => request(withQuery("/supermarket/finance/refunds", params)),
	refund: (id) => get(`/supermarket/finance/refunds/${id}`),
	decideRefund: (id, body, idempotencyKey) => post(`/supermarket/finance/refunds/${id}/decision`, body, { idempotencyKey }),
	disburseRefund: (id, body, idempotencyKey) => post(`/supermarket/finance/refunds/${id}/disburse`, body, { idempotencyKey }),
};
