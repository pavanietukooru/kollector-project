import { request, withQuery } from "./client.js";

export const tableApi = {
	overview: (params = {}) => request(withQuery("/tables/overview", params)),
	liveFloor: (params = {}) => request(withQuery("/tables/live-floor", params)),
	list: (params = {}) => request(withQuery("/tables", params)),
	get: (tableId) => request(`/tables/${encodeURIComponent(tableId)}`),
	create: (body) => request("/tables", { method: "POST", body }),
	update: (tableId, body) => request(`/tables/${encodeURIComponent(tableId)}`, { method: "PATCH", body }),
	remove: (tableId) => request(`/tables/${encodeURIComponent(tableId)}`, { method: "DELETE" }),
};
