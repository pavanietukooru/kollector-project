const API_BASE_URL = import.meta.env.DEV
	? "/api"
	: (import.meta.env.VITE_API_BASE_URL || "https://boogieman-unsubtle-catalog.ngrok-free.dev");

export const ACCESS_TOKEN_KEY = "kollector_access_token";
export const REFRESH_TOKEN_KEY = "kollector_refresh_token";
// Active organization context (handoff §1 Tenant & Branch Scoping Rules):
// multi-org users MUST provide the active organization via the x-organization-id header.
export const ORGANIZATION_KEY = "kollector_organization_id";

// ---- Organization context (central) ----
// Reads the stored active organization ID, validating it looks like a UUID so an
// empty or malformed value is never sent as a header (handoff: no invalid org IDs).
export const getOrganizationId = () => {
	const value = localStorage.getItem(ORGANIZATION_KEY) || "";
	return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value) ? value : "";
};

export const setOrganizationId = (organizationId) => {
	const value = String(organizationId || "").trim();
	if (value && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
		localStorage.setItem(ORGANIZATION_KEY, value);
	} else {
		// Never persist an empty/invalid ID — clear instead so requests omit the header.
		localStorage.removeItem(ORGANIZATION_KEY);
	}
};

export const clearOrganizationId = () => localStorage.removeItem(ORGANIZATION_KEY);

const readTokens = (payload = {}) => {
	const data = payload.data || payload.result || payload;
	return {
		accessToken: data.accessToken || data.access_token || data.token,
		refreshToken: data.refreshToken || data.refresh_token,
	};
};

export const saveTokens = (payload) => {
	const { accessToken, refreshToken } = readTokens(payload);
	if (accessToken) localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
	if (refreshToken) localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
};

export const clearTokens = () => {
	localStorage.removeItem(ACCESS_TOKEN_KEY);
	localStorage.removeItem(REFRESH_TOKEN_KEY);
};

let refreshPromise = null;

const refreshAccessToken = () => {
	if (refreshPromise) return refreshPromise;

	refreshPromise = (async () => {
		const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
		if (!refreshToken) {
			refreshPromise = null;
			return false;
		}

		try {
			const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ refreshToken }),
			});

			if (!response.ok) {
				clearTokens();
				clearOrganizationId();
				if (typeof window !== "undefined") window.location.hash = "/login";
				return false;
			}

			const payload = await response.json();
			saveTokens(payload);
			return Boolean(localStorage.getItem(ACCESS_TOKEN_KEY));
		} catch {
			return false;
		} finally {
			refreshPromise = null;
		}
	})();

	return refreshPromise;
};

export const request = async (path, { method = "GET", body, auth = true, retry = true, organizationContext = true, headers: extraHeaders } = {}) => {
	const headers = { Accept: "application/json" };
	if (body !== undefined) headers["Content-Type"] = "application/json";

	const accessToken = localStorage.getItem(ACCESS_TOKEN_KEY);
	if (auth && accessToken) headers.Authorization = `Bearer ${accessToken}`;

	// Attach the active organization context to every authenticated request —
	// GET, POST, PATCH, PUT and DELETE alike (handoff §1). Omitted when absent
	// or invalid so the backend never receives an empty organization ID.
	if (auth && organizationContext) {
		const organizationId = getOrganizationId();
		if (organizationId) headers["x-organization-id"] = organizationId;
	}

	Object.assign(headers, extraHeaders);

	// Guard against calling a protected endpoint with no session: surface an
	// explicit, actionable error instead of letting the backend reply with a bare
	// "Authorization header is required" (the token simply isn't in storage).
	if (auth && !accessToken) {
		const error = new Error("Your session has expired. Please sign in again.");
		error.status = 401;
		throw error;
	}

	let response;
	try {
		response = await fetch(`${API_BASE_URL}${path}`, {
			method,
			headers,
			body: body === undefined ? undefined : JSON.stringify(body),
		});
	} catch {
		throw new Error("Could not connect to the API server. Check that the API is running and try again.");
	}

	if (response.status === 401 && auth && retry && await refreshAccessToken()) {
		return request(path, { method, body, auth, retry: false, organizationContext, headers: extraHeaders });
	}

	const raw = await response.text();
	let payload = null;
	try {
		payload = raw ? JSON.parse(raw) : null;
	} catch {
		payload = null;
	}

	if (!response.ok) {
		const message = payload?.message || payload?.detail || payload?.error;
		const error = new Error(message || `Request failed (${response.status}).`);
		error.status = response.status;
		error.code = payload?.code;
		throw error;
	}

	return payload;
};

export const authenticate = async (path, body) => {
	const payload = await request(path, { method: "POST", body, auth: false });
	saveTokens(payload);
	return payload;
};

export const withQuery = (path, params = {}) => {
	const query = new URLSearchParams();
	Object.entries(params).forEach(([key, value]) => {
		if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
	});
	const search = query.toString();
	return search ? `${path}?${search}` : path;
};
