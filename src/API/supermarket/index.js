import { catalogApi } from "./catalog.js";
import { customersApi } from "./customers.js";
import { dashboardApi } from "./dashboard.js";
import { inventoryApi } from "./inventory.js";
import { organizationApi } from "./organization.js";
import { procurementApi } from "./procurement.js";
import { reportsApi } from "./reports.js";
import { salesApi } from "./sales.js";
import { settingsApi } from "./settings.js";
import { stockControlApi } from "./stock-control.js";
import { supportApi } from "./support.js";
import { posApi } from "./pos.js";

export const supermarketApi = {
	...dashboardApi,
	...reportsApi,
	...catalogApi,
	...inventoryApi,
	...stockControlApi,
	...procurementApi,
	...salesApi,
	...customersApi,
	...settingsApi,
	...organizationApi,
	...supportApi,
	...posApi,
};

export { uuid } from "./shared.js";
export { apiErrorMessage, downloadBase64Export } from "./helpers.js";
