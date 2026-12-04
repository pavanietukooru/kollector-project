import { get, patch, post, put, request, withQuery } from "./shared.js";
import { getOrganizationId, saveTokens } from "../client.js";

const withOrganizationQuery = (path, params = {}) =>
	withQuery(path, { ...params, organizationId: params.organizationId || getOrganizationId() });

export const organizationApi = {
	branches: (params = {}) => request(withQuery("/branches", params)),
	branch: (id) => get(`/branches/${id}`),
	createBranch: (body) => post("/branches", body),
	updateBranch: (id, body) => patch(`/branches/${id}`, body),
	branchOperatingHours: (id) => get(`/branches/${id}/operating-hours`),
	saveBranchOperatingHours: (id, body) => put(`/branches/${id}/operating-hours`, body),
	branchHolidays: (id) => get(`/branches/${id}/holidays`),
	saveBranchHolidays: (id, body) => put(`/branches/${id}/holidays`, body),
	pauseBranch: (id) => post(`/branches/${id}/pause`),
	resumeBranch: (id) => post(`/branches/${id}/resume`),

	staff: (params = {}) => request(withOrganizationQuery("/staff", params)),
	staffMember: (id) => get(withOrganizationQuery(`/staff/${id}`)),
	createStaff: (body) => post(withOrganizationQuery("/staff"), body),
	updateStaff: (id, body) => patch(withOrganizationQuery(`/staff/${id}`), body),
	updateStaffRole: (id, roleId) => put(withOrganizationQuery(`/staff/${id}/roles`), { roleId }),
	deactivateStaff: (id) => request(withOrganizationQuery(`/staff/${id}`), { method: "DELETE" }),
	deactivateStaffCheck: (id, body = {}) => post(withOrganizationQuery(`/staff/${id}/deactivate-check`), body),
	resendStaffInvite: (id) => post(withOrganizationQuery(`/staff/${id}/invite/resend`)),
	staffRoles: () => get(withOrganizationQuery("/staff/roles")),
	staffRolePermissions: () => get(withOrganizationQuery("/staff/roles/permissions")),
	attendanceSummary: (params = {}) => request(withOrganizationQuery("/attendance/summary", params)),

	organizations: () => get("/organizations", { organizationContext: false }),
	selectOrganization: async (organizationId) => {
		const payload = await post("/auth/select-organization", { organizationId }, { organizationContext: false });
		saveTokens(payload);
		return payload;
	},
};
