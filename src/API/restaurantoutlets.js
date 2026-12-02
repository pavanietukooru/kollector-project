import { request } from "./client.js";

export const restaurantOutletApi = {
	create: (body) => request("/restaurant-outlets", { method: "POST", body }),
	updateKotDelayThreshold: (outletId, body) => request(`/restaurant-outlets/${encodeURIComponent(outletId)}/kot-delay-threshold`, { method: "PATCH", body }),
};
