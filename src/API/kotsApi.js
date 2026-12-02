import { request, withQuery } from "./client.js";

export const kotsApi = {
	generate: (body) => request("/kots/generate", { method: "POST", body }),
	list: (params = {}) => request(withQuery("/kots", params)),
	kdsOverview: (params = {}) => request(withQuery("/kots/kds/overview", params)),
	listByStation: (stationId, params = {}) => request(withQuery(`/kots/station/${encodeURIComponent(stationId)}`, params)),
	get: (kotId) => request(`/kots/${encodeURIComponent(kotId)}`),
	start: (kotId) => request(`/kots/${encodeURIComponent(kotId)}/start`, { method: "POST" }),
	markReady: (kotId) => request(`/kots/${encodeURIComponent(kotId)}/ready`, { method: "POST" }),
	complete: (kotId) => request(`/kots/${encodeURIComponent(kotId)}/complete`, { method: "POST" }),
	cancel: (kotId, body) => request(`/kots/${encodeURIComponent(kotId)}/cancel`, { method: "POST", body }),
	updateStatus: (kotId, body) => request(`/kots/${encodeURIComponent(kotId)}/status`, { method: "PATCH", body }),
	updateItemStatus: (kotId, itemId, body) => request(`/kots/${encodeURIComponent(kotId)}/items/${encodeURIComponent(itemId)}/status`, { method: "PATCH", body }),
	reprint: (kotId, body) => request(`/kots/${encodeURIComponent(kotId)}/reprint`, { method: "POST", body }),
};