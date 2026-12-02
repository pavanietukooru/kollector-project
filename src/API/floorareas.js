import { request, withQuery } from "./client.js";

export const floorAreaApi = {
	list: (params = {}) => request(withQuery("/floor-areas", params)),
	get: (floorAreaId) => request(`/floor-areas/${encodeURIComponent(floorAreaId)}`),
	create: (body) => request("/floor-areas", { method: "POST", body }),
	update: (floorAreaId, body) => request(`/floor-areas/${encodeURIComponent(floorAreaId)}`, { method: "PATCH", body }),
	remove: (floorAreaId) => request(`/floor-areas/${encodeURIComponent(floorAreaId)}`, { method: "DELETE" }),
};
