import { request, withQuery } from "./client.js";

export const dashboardApi = {
	get: ({ organizationId, outletId, date, preset, startDate, endDate } = {}) => request(withQuery("/dashboard", { organizationId, outletId, date, preset, startDate, endDate })),
};
