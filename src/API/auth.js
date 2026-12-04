import { authenticate, clearTokens, REFRESH_TOKEN_KEY, request, ACCESS_TOKEN_KEY, saveTokens } from "./client.js";

export const authApi = {
	register: async (body) => {
		const payload = await request("/auth/register", { method: "POST", body, auth: false });
		// The registration endpoint only creates the account; it does not issue
		// session tokens. Log in immediately afterwards so the new account has an
		// active session (otherwise every authenticated request, e.g. listing
		// organizations, fails with 401 "Authorization header is required").
		try {
			const loginPayload = await authenticate("/auth/login", {
				identifier: body.email,
				password: body.password,
			});
			return {
				...payload,
				...loginPayload,
				user: payload?.user || payload?.data?.user || loginPayload?.user || loginPayload?.data?.user || null,
			};
		} catch {
			return payload;
		}
	},
	login: (body) => authenticate("/auth/login", body),
	google: (body) => authenticate("/auth/google", body),
	forgotPassword: (body) => request("/auth/password/forgot", { method: "POST", body, auth: false }),
	requestOtp: (body) => request("/auth/otp/request", { method: "POST", body, auth: false }),
	verifyOtp: (body) => authenticate("/auth/otp/verify", body),
	selectOrganization: async (organizationId) => {
		const payload = await request("/auth/select-organization", { method: "POST", body: { organizationId } });
		saveTokens(payload);
		return payload;
	},
	resetPassword: (body) => request("/auth/reset-password", { method: "POST", body, auth: false }),
	me: () => request("/auth/me"),
	logout: async () => {
		const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
		try {
			if (refreshToken) {
				await request("/auth/logout", {
					method: "POST",
					body: { refreshToken },
					auth: false,
					retry: false,
				});
			}
		} catch {
			// Always finish local sign-out even if the server session already expired.
		} finally {
			clearTokens();
		}
	},
	hasSession: () => Boolean(localStorage.getItem(ACCESS_TOKEN_KEY)),
	clearSession: clearTokens,
};
