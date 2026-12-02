import { request, withQuery, saveTokens } from "./client.js";

export const organizationApi = {
	getTypes: () => request("/organization-types"),
	create: (body) => request("/organizations", { method: "POST", body }),
	list: (params = {}) => request(withQuery("/organizations", params)),
	get: (organizationId) => request(`/organizations/${encodeURIComponent(organizationId)}`),
	update: (organizationId, body) => request(`/organizations/${encodeURIComponent(organizationId)}`, { method: "PATCH", body }),
	// Handoff: POST /organizations/select sets the active org context and returns an
	// organization-scoped accessToken which must replace the stored token.
	select: async (organizationId) => {
		const payload = await request("/organizations/select", { method: "POST", body: { organizationId } });
		saveTokens(payload);
		return payload;
	},
};
