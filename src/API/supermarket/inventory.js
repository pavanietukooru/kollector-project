import { post, put, request, withQuery } from "./shared.js";

export const inventoryApi = {
	inventory: (params = {}) => request(withQuery("/supermarket/inventory", params)),
	inventoryItem: (productId, params = {}) => request(withQuery(`/supermarket/inventory/${productId}`, params)),
	adjustInventory: (body, idempotencyKey) => post("/supermarket/inventory/adjust", body, { idempotencyKey }),
	openingStock: (body) => post("/supermarket/inventory/opening-stock", body),
	movements: (params = {}) => request(withQuery("/supermarket/inventory/movements", params)),
	batches: (params = {}) => request(withQuery("/supermarket/inventory/batches", params)),
	setNearExpiryThreshold: (body) => put("/supermarket/inventory/near-expiry-threshold", body),
	inventoryValuation: (params = {}) => request(withQuery("/supermarket/inventory/valuation", params)),
};
