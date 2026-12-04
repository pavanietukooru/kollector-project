import { get, patch, post, request, withQuery } from "./shared.js";

export const customersApi = {
	customers: (params = {}) => request(withQuery("/supermarket/customers", params)),
	customer: (id) => get(`/supermarket/customers/${id}`),
	createCustomer: (body) => post("/supermarket/customers", body),

	customerKhata: (id) => get(`/supermarket/customers/${id}`),
	setCreditLimit: (id, body) => patch(`/supermarket/customers/${id}/limit`, body),
	suspendCreditAccount: (id, reason) => post(`/supermarket/customers/${id}/suspend`, { reason }),
	reactivateCreditAccount: (id, reason) => post(`/supermarket/customers/${id}/reactivate`, { reason }),
	closeCreditAccount: (id, reason) => post(`/supermarket/customers/${id}/close`, { reason }),
	recordCustomerPayment: (id, body, idempotencyKey) => post(`/supermarket/customers/${id}/payments`, body, { idempotencyKey }),
	creditLedger: (params = {}) => request(withQuery("/supermarket/customers/credit/ledger", params)),
};
