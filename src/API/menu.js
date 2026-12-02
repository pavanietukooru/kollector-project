import { request, withQuery } from "./client.js";

export const menuApi = {
	list: (params = {}) => request(withQuery("/menu/menus", params)),
	listCategories: (params = {}) => request(withQuery("/menu/categories", params)),
	createCategory: (body) => request("/menu/categories", { method: "POST", body }),
	listItems: (params = {}) => request(withQuery("/menu/items", params)),
	createItem: (body) => request("/menu/items", { method: "POST", body }),
	getItem: (itemId) => request(`/menu/items/${encodeURIComponent(itemId)}`),
	getCategory: (categoryId) => request(`/menu/categories/${encodeURIComponent(categoryId)}`),
	updateCategory: (categoryId, body) => request(`/menu/categories/${encodeURIComponent(categoryId)}`, { method: "PATCH", body }),
	updateCategoryStatus: (categoryId, body) => request(`/menu/categories/${encodeURIComponent(categoryId)}/status`, { method: "PATCH", body }),
	deleteCategory: (categoryId) => request(`/menu/categories/${encodeURIComponent(categoryId)}`, { method: "DELETE" }),
};
