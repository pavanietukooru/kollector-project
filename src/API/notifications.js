import { request, withQuery } from "./client.js";

export const notificationApi = {
	list: ({ unreadOnly } = {}) => request(withQuery("/notifications", { unreadOnly: unreadOnly ? "true" : undefined })),
	getUnreadCount: () => request("/notifications/unread-count"),
	markRead: (notificationId) => request(`/notifications/${encodeURIComponent(notificationId)}/read`, { method: "PATCH" }),
	markAllRead: () => request("/notifications/read-all", { method: "PATCH" }),
};
