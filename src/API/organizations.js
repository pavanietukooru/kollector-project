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
		try {
			const payload = await request("/auth/select-organization", { method: "POST", body: { organizationId } });
			saveTokens(payload);
			return payload;
		} catch (error) {
			if (error?.status !== 404) throw error;
			const payload = await request("/organizations/select", { method: "POST", body: { organizationId } });
			saveTokens(payload);
			return payload;
		}
	},
};
