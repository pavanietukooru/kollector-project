import { get, post, request, withQuery } from "./shared.js";

export const supportApi = {
	supportTopics: () => get("/support/topics"),
	supportStatus: () => get("/support/status"),
	supportContact: () => get("/support/contact"),
	supportTickets: (params = {}) => request(withQuery("/support/tickets", params)),
	createSupportTicket: (body) => post("/support/tickets", body),
};
