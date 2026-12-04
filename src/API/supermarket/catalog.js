import { get, patch, post, put, request, withQuery } from "./shared.js";

export const catalogApi = {
	products: (params = {}) => request(withQuery("/supermarket/products", params)),
	productUnits: () => get("/supermarket/products/units"),
	productBarcodeTypes: () => get("/supermarket/products/barcode-types"),
	productTaxClasses: () => get("/supermarket/products/tax-classes"),
	product: (id) => get(`/supermarket/products/${id}`),
	createProduct: (body) => post("/supermarket/products", body),
	updateProduct: (id, body) => patch(`/supermarket/products/${id}`, body),
	deactivateProduct: (id) => post(`/supermarket/products/${id}/deactivate`),
	setBranchPrices: (id, body) => put(`/supermarket/products/${id}/branch-prices`, body),

	categories: () => get("/supermarket/categories"),
	createCategory: (body) => post("/supermarket/categories", body),
	updateCategory: (id, body) => patch(`/supermarket/categories/${id}`, body),
	retireCategory: (id) => post(`/supermarket/categories/${id}/retire`),
};
