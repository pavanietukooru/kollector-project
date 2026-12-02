import { request, withQuery } from "./client.js";

export const dateRangeApi = {
	get: ({ preset, organizationId, startDate, endDate } = {}) => request(withQuery("/date-range", { preset, organizationId, startDate, endDate })),
};
