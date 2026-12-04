import { request, withQuery } from "./shared.js";

export const dashboardApi = {
	dashboard: (params = {}) => request(withQuery("/supermarket/dashboard", params)),
	dashboardSalesTrend: (params = {}) => request(withQuery("/supermarket/dashboard/sales-trend", params)),
	dashboardPayments: (params = {}) => request(withQuery("/supermarket/dashboard/payments", params)),
	dashboardTopProducts: (params = {}) => request(withQuery("/supermarket/dashboard/top-products", params)),
};
