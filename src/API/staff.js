import { request, withQuery } from "./client.js";

export const staffApi = {
	list: (params = {}) => request(withQuery("/staff", params)),
	create: (body) => request("/staff", { method: "POST", body }),
	get: (staffId) => request(`/staff/${encodeURIComponent(staffId)}`),
	update: (staffId, body) => request(`/staff/${encodeURIComponent(staffId)}`, { method: "PATCH", body }),
	checkDeactivate: (staffId, body = {}) => request(`/staff/${encodeURIComponent(staffId)}/deactivate-check`, { method: "POST", body }),
	deactivate: (staffId) => request(`/staff/${encodeURIComponent(staffId)}`, { method: "DELETE" }),
};
