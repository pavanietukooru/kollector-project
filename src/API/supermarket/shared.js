import { request } from "../client.js";

export { request, withQuery } from "../client.js";

export const uuid = () =>
	globalThis.crypto?.randomUUID?.() || `k-${Date.now()}-${Math.random().toString(16).slice(2)}`;

const IDEMPOTENT_PATHS = [
	"/purchases/payables/",
	"/finance/refunds/",
	"/inventory/adjust",
	"/inventory/opening-stock",
	"/stock-transfers/",
	"/stock-counts",
	"/customers/",
	"/pos/",
	"/purchases/returns",
	"/purchases/invoices/",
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

export const get = (path, options = {}) => request(path, options);
export const post = (path, body, options = {}) => send(path, { method: "POST", body, ...options });
export const patch = (path, body, options = {}) => send(path, { method: "PATCH", body, ...options });
export const put = (path, body, options = {}) => send(path, { method: "PUT", body, ...options });
