import { get, patch, post, put } from "./shared.js";

export const settingsApi = {
	businessSettings: () => get("/supermarket/settings/business"),
	businessProfile: () => get("/supermarket/settings/profile"),
	updateBusinessSettings: (body) => patch("/supermarket/settings/business", body),
	updateBusinessProfile: (body) => patch("/supermarket/settings/profile", body),
	paymentSettings: () => get("/supermarket/settings/payments"),
	updatePaymentSettings: (body) => patch("/supermarket/settings/payments", body),
	putPaymentSettings: (body) => put("/supermarket/settings/payments", body),
	taxSettings: () => get("/supermarket/settings/taxes"),
	updateTaxSettings: (body) => patch("/supermarket/settings/taxes", body),
	taxClasses: () => get("/supermarket/settings/taxes/classes"),
	createTaxClass: (body) => post("/supermarket/settings/taxes/classes", body),
	taxPolicy: () => get("/supermarket/settings/taxes/policy"),
	notificationSettings: () => get("/supermarket/settings/notifications"),
	updateNotificationSettings: (body) => patch("/supermarket/settings/notifications", body),
	putNotificationSettings: (body) => put("/supermarket/settings/notifications", body),
};
