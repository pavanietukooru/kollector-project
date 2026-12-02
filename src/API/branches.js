import { request, withQuery } from "./client.js";

export const branchApi = {
	list: (params = {}) => request(withQuery("/branches", params)),
	create: (body) => request("/branches", { method: "POST", body }),
	get: (branchId) => request(`/branches/${encodeURIComponent(branchId)}`),
	update: (branchId, body) => request(`/branches/${encodeURIComponent(branchId)}`, { method: "PATCH", body }),
	getAddress: (branchId) => request(`/branches/${encodeURIComponent(branchId)}/address`),
	createAddress: (branchId, body) => request(`/branches/${encodeURIComponent(branchId)}/address`, { method: "POST", body }),
	updateAddress: (branchId, body) => request(`/branches/${encodeURIComponent(branchId)}/address`, { method: "PUT", body }),
	getOperatingHours: (branchId) => request(`/branches/${encodeURIComponent(branchId)}/operating-hours`),
	updateOperatingHours: (branchId, body) => request(`/branches/${encodeURIComponent(branchId)}/operating-hours`, { method: "PUT", body }),
	getHolidays: (branchId) => request(`/branches/${encodeURIComponent(branchId)}/holidays`),
	updateHolidays: (branchId, body) => request(`/branches/${encodeURIComponent(branchId)}/holidays`, { method: "PUT", body }),
	updateStatus: (branchId, body) => request(`/branches/${encodeURIComponent(branchId)}/status`, { method: "POST", body }),
	pause: (branchId, body) => request(`/branches/${encodeURIComponent(branchId)}/pause`, { method: "POST", body }),
	resume: (branchId, body = {}) => request(`/branches/${encodeURIComponent(branchId)}/resume`, { method: "POST", body }),
};
