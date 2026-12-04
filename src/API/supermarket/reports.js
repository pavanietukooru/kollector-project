import { get, post, request, withQuery } from "./shared.js";

export const reportsApi = {
	audit: (params = {}) => request(withQuery("/supermarket/audit", params)),
	auditFilters: () => get("/supermarket/audit/filters"),
	exportAudit: (params = {}) => request(withQuery("/supermarket/audit/export", params)),

	reportsOverview: () => get("/supermarket/reports/overview"),
	report: (reportType, params = {}) => request(withQuery(`/supermarket/reports/${reportType}`, params)),
	exportReports: (body) => post("/supermarket/reports/export", body),
};
