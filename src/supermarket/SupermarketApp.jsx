import { useEffect, useRef, useState } from "react";
import { supermarketApi, apiErrorMessage } from "../API/supermarket.js";
import { getOrganizationId, setOrganizationId } from "../API/client.js";
import { EmptyState, ErrorState, LoadingState, useResource, unwrap } from "./ui.jsx";
import {
	DashboardScreen, ProductsScreen, CategoriesScreen, InventoryScreen, StockCountsScreen, StockTransfersScreen,
} from "./operations.jsx";
import {
	SuppliersScreen, PurchaseOrdersScreen, PurchaseInvoicesScreen, PayablesScreen,
	SalesScreen, ReturnsScreen, RefundsScreen, PurchaseReturnsScreen,
} from "./procurement.jsx";
import {
	CustomersScreen, BranchesScreen, StaffScreen, BusinessSettingsScreen, PaymentSettingsScreen,
	TaxSettingsScreen, NotificationSettingsScreen, ReportsScreen, AuditScreen, SupportScreen,
} from "./admin.jsx";
import "./supermarket.css";

const NAV_ITEMS = [
	{ path: "/", label: "Dashboard", icon: "dashboard" },
	{ path: "/branches", label: "Branches", icon: "branch" },
	{ path: "/products/categories", label: "Categories", icon: "categories" },
	{ path: "/products", label: "Products", icon: "products" },
	{ path: "/staff", label: "Staff", icon: "staff" },
	{ path: "/sales", label: "Sales", icon: "sales" },
	{ path: "/returns", label: "Returns", icon: "returns" },
	{ path: "/inventory", label: "Inventory", icon: "inventory" },
	{ path: "/purchases", label: "Purchases", icon: "purchases" },
	{ path: "/suppliers", label: "Suppliers", icon: "suppliers" },
	{ path: "/finance", label: "Finance", icon: "finance" },
	{ path: "/reports", label: "Reports", icon: "reports" },
	{ path: "/customers", label: "Customers", icon: "customers" },
	{ path: "/audit", label: "Audit log", icon: "audit" },
];

const ROUTES = {
	"/": { label: "Dashboard", component: DashboardScreen },
	"/branches": { label: "Branches", component: BranchesScreen },
	"/products": { label: "Products", component: ProductsScreen },
	"/products/categories": { label: "Categories", component: CategoriesScreen },
	"/products/new": { label: "Add product", component: ProductsScreen },
	"/staff": { label: "Staff", component: StaffScreen },
	"/sales": { label: "Sales", component: SalesScreen },
	"/returns": { label: "Returns", component: ReturnsScreen },
	"/inventory": { label: "Inventory", component: InventoryScreen },
	"/inventory/movements": { label: "Stock movements", component: InventoryScreen },
	"/inventory/batches": { label: "Batches and expiry", component: InventoryScreen },
	"/inventory/counts": { label: "Stock counts", component: StockCountsScreen },
	"/inventory/transfers": { label: "Stock transfers", component: StockTransfersScreen },
	"/inventory/valuation": { label: "Stock valuation", component: InventoryScreen },
	"/purchases": { label: "Purchases", component: PurchaseOrdersScreen },
	"/purchases/orders": { label: "Purchase orders", component: PurchaseOrdersScreen },
	"/purchases/orders/new": { label: "New purchase order", component: PurchaseOrdersScreen },
	"/purchases/invoices": { label: "Supplier invoices", component: PurchaseInvoicesScreen },
	"/purchases/payables": { label: "Payables", component: PayablesScreen },
	"/purchases/returns": { label: "Purchase returns", component: PurchaseReturnsScreen },
	"/suppliers": { label: "Suppliers", component: SuppliersScreen },
	"/finance": { label: "Finance", component: RefundsScreen },
	"/finance/refunds": { label: "Refunds", component: RefundsScreen },
	"/reports": { label: "Reports", component: ReportsScreen },
	"/reports/sales": { label: "Sales report", component: ReportsScreen },
	"/reports/payments": { label: "Payments report", component: ReportsScreen },
	"/reports/products": { label: "Products report", component: ReportsScreen },
	"/reports/cogs": { label: "COGS report", component: ReportsScreen },
	"/reports/margin": { label: "COGS and margin report", component: ReportsScreen },
	"/reports/inventory": { label: "Inventory report", component: ReportsScreen },
	"/reports/purchasing": { label: "Purchasing report", component: ReportsScreen },
	"/reports/payables": { label: "Payables ageing report", component: ReportsScreen },
	"/reports/cash": { label: "Cash movements report", component: ReportsScreen },
	"/reports/overrides": { label: "Price overrides report", component: ReportsScreen },
	"/reports/gst": { label: "GST and HSN report", component: ReportsScreen },
	"/reports/dues": { label: "Customer dues report", component: ReportsScreen },
	"/customers": { label: "Customers", component: CustomersScreen },
	"/audit": { label: "Audit log", component: AuditScreen },
	"/settings": { label: "Settings", component: BusinessSettingsScreen },
	"/settings/business": { label: "Settings", component: BusinessSettingsScreen },
	"/settings/payments": { label: "Settings", component: PaymentSettingsScreen },
	"/settings/taxes": { label: "Settings", component: TaxSettingsScreen },
	"/settings/notifications": { label: "Settings", component: NotificationSettingsScreen },
	"/settings/profile": { label: "Settings", component: BusinessSettingsScreen },
	"/support": { label: "Help & support", component: SupportScreen },
};

const SUBNAVS = [
	{
		root: "/products",
		items: [
			{ path: "/products", label: "Products" },
			{ path: "/products/categories", label: "Categories" },
		],
	},
	{
		root: "/inventory",
		items: [
			{ path: "/inventory", label: "Stock" },
			{ path: "/inventory/movements", label: "Movements" },
			{ path: "/inventory/batches", label: "Batches" },
			{ path: "/inventory/counts", label: "Counts" },
			{ path: "/inventory/transfers", label: "Transfers" },
			{ path: "/inventory/valuation", label: "Valuation" },
		],
	},
	{
		root: "/purchases",
		items: [
			{ path: "/purchases", label: "Purchase orders" },
			{ path: "/purchases/invoices", label: "Supplier invoices" },
			{ path: "/purchases/payables", label: "Payables" },
			{ path: "/purchases/returns", label: "Purchase returns" },
		],
	},
	{
		root: "/settings",
		items: [
			{ path: "/settings/business", label: "Business" },
			{ path: "/settings/payments", label: "Payments" },
			{ path: "/settings/taxes", label: "Taxes" },
			{ path: "/settings/notifications", label: "Notifications" },
			{ path: "/settings/profile", label: "My profile" },
		],
	},
	{
		root: "/reports",
		items: [
			{ path: "/reports", label: "Overview" },
			{ path: "/reports/sales", label: "Sales" },
			{ path: "/reports/payments", label: "Payments" },
			{ path: "/reports/products", label: "Products" },
			{ path: "/reports/margin", label: "COGS & margin" },
			{ path: "/reports/inventory", label: "Inventory" },
			{ path: "/reports/purchasing", label: "Purchasing" },
			{ path: "/reports/payables", label: "Payables" },
			{ path: "/reports/cash", label: "Cash" },
			{ path: "/reports/overrides", label: "Overrides" },
			{ path: "/reports/gst", label: "GST & HSN" },
			{ path: "/reports/dues", label: "Customer dues" },
		],
	},
];

const normalizeRoute = (value) => {
	const route = (value || "/").split("?")[0].replace(/\/+$/, "") || "/";
	return route;
};

const readHash = () => normalizeRoute(window.location.hash.replace(/^#/, ""));
const toLocalDateInput = (date) =>
	`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const findRoute = (route) => {
	if (ROUTES[route]) return ROUTES[route];
	if (route.startsWith("/reports/")) return ROUTES["/reports"];
	if (route.startsWith("/customers/accounts/")) return ROUTES["/customers"];
	if (route.startsWith("/products/")) return ROUTES["/products"];
	if (route.startsWith("/purchases/orders/")) return ROUTES["/purchases"];
	if (route.startsWith("/purchases/returns/")) return ROUTES["/purchases/returns"];
	if (route.startsWith("/inventory/counts/")) return ROUTES["/inventory/counts"];
	if (route.startsWith("/inventory/transfers/")) return ROUTES["/inventory/transfers"];
	return ROUTES["/"];
};

function NavIcon({ name }) {
	const paths = {
		dashboard: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
		branch: <><path d="M3 21V5l9-3 9 3v16" /><path d="M8 21v-6h8v6M7 8h.01M12 8h.01M17 8h.01" /></>,
		products: <><path d="m3 7 9-4 9 4-9 4-9-4Z" /><path d="m3 12 9 4 9-4M3 17l9 4 9-4" /></>,
		categories: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
		staff: <><circle cx="9" cy="8" r="3" /><path d="M3 20v-1a6 6 0 0 1 12 0v1M16 5.2a3 3 0 0 1 0 5.6M18 14a5 5 0 0 1 3 4.6V20" /></>,
		sales: <><path d="M4 19V5M4 19h17" /><path d="m7 15 4-4 3 2 6-7" /></>,
		returns: <><path d="M4 7h12a4 4 0 0 1 0 8H8" /><path d="m8 11-4 4 4 4" /></>,
		inventory: <><path d="m3 7 9-4 9 4v10l-9 4-9-4V7Z" /><path d="m3 7 9 4 9-4M12 11v10" /></>,
		purchases: <><path d="M3 4h2l2 12h11l2-8H6" /><circle cx="9" cy="20" r="1" /><circle cx="17" cy="20" r="1" /></>,
		suppliers: <><path d="M3 7h11v11H3zM14 11h4l3 3v4h-7z" /><circle cx="7" cy="19" r="2" /><circle cx="18" cy="19" r="2" /></>,
		finance: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18M7 15h4" /></>,
		reports: <><path d="M4 20V4M4 20h17" /><path d="M8 16v-4M13 16V8M18 16v-7" /></>,
		customers: <><circle cx="9" cy="8" r="3" /><path d="M3 20v-1a6 6 0 0 1 12 0v1M16 5.2a3 3 0 0 1 0 5.6" /></>,
		audit: <><path d="M5 3h14v18H5zM8 8h8M8 12h8M8 16h5" /><path d="M3 6v13" /></>,
	};
	return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

function OwnerSubnav({ route, onNavigate }) {
	const tabs = SUBNAVS.find((entry) => route === entry.root || route.startsWith(`${entry.root}/`));
	if (!tabs) return null;
	return (
		<nav aria-label={`${tabs.root.slice(1)} sections`} className="sm-subnav">
			{tabs.items.map((item) => (
				<button key={item.path} type="button" aria-current={route === item.path ? "page" : undefined} onClick={() => onNavigate(item.path)} className={route === item.path ? "is-active" : ""}>
					{item.label}
				</button>
			))}
		</nav>
	);
}

export function SupermarketApp({ business, user, onSignOut }) {
	const [route, setRoute] = useState(readHash);
	const [sidebarOpen, setSidebarOpen] = useState(false);
	const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
	const [branchId, setBranchId] = useState("");
	const [selectedDate, setSelectedDate] = useState(() => toLocalDateInput(new Date()));
	const [toast, setToast] = useState(null);
	const [organizationOverride, setOrganizationOverride] = useState("");
	const [selectingOrganization, setSelectingOrganization] = useState(false);
	const attemptedSingleStoreSelection = useRef(false);
	const organizations = useResource(() => supermarketApi.organizations(), []);
	const organizationRows = unwrap(organizations.data);
	const storedOrganizationId = getOrganizationId();
	const organizationListReady = !organizations.isLoading && !organizations.error;
	const findOrganization = (id) => organizationRows.find((org) => String(org.id ?? org._id).toLowerCase() === String(id).toLowerCase());
	const storedOrganization = findOrganization(storedOrganizationId);
	const overrideOrganization = findOrganization(organizationOverride);
	const validStoredOrganizationId = organizationListReady && storedOrganizationId && !storedOrganization ? "" : storedOrganizationId;
	const validOrganizationOverride = organizationListReady && organizationOverride && !overrideOrganization ? "" : organizationOverride;
	const organizationId = validOrganizationOverride || validStoredOrganizationId;
	const activeOrg = findOrganization(organizationId);
	const activeOrgName = activeOrg ? (activeOrg.display_name ?? activeOrg.name) : business?.name ?? business?.businessName ?? "Kollector Supermarket";
	const branches = useResource(() => (activeOrg ? supermarketApi.branches() : Promise.resolve(null)), [organizationId, Boolean(activeOrg)]);
	const branchRows = unwrap(branches.data, ["branches", "items"]);
	const singleBranchId = branchRows.length === 1 ? branchRows[0].id ?? branchRows[0]._id ?? "" : "";
	const activeBranchId = branchId || singleBranchId;
	const userName = user?.name ?? user?.fullName ?? user?.email?.split("@")[0] ?? "Owner";
	const userInitials = userName.split(/\s+/).filter(Boolean).map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "OW";
	const routeInfo = findRoute(route);
	const Screen = routeInfo.component;
	const reportType = route.startsWith("/reports/")
		? ({ cogs: "margin", gst: "gst" }[route.split("/")[2]] ?? route.split("/")[2])
		: undefined;
	const activeNav = NAV_ITEMS.find((item) => route === item.path || route.startsWith(`${item.path}/`))
		?? (route === "/" || (!route.startsWith("/settings") && route !== "/support") ? NAV_ITEMS[0] : null);
	const businessType = String(business?.type ?? business?.businessType ?? "Supermarket")
		.toLowerCase()
		.replace(/[_-]+/g, " ")
		.replace(/\b\w/g, (letter) => letter.toUpperCase());

	useEffect(() => {
		const onHashChange = () => setRoute(readHash());
		window.addEventListener("hashchange", onHashChange);
		return () => window.removeEventListener("hashchange", onHashChange);
	}, []);

	useEffect(() => {
		if (
			organizationRows.length !== 1
			|| organizationId
			|| organizations.isLoading
			|| organizations.error
			|| attemptedSingleStoreSelection.current
		) return;

		const store = organizationRows[0];
		const storeId = store.id ?? store._id ?? store.organizationId ?? store.businessId;
		if (!storeId) return;

		attemptedSingleStoreSelection.current = true;
		setSelectingOrganization(true);
		supermarketApi.selectOrganization(storeId)
			.then(() => {
				setOrganizationOverride(storeId);
				setOrganizationId(storeId);
				setBranchId("");
			})
			.catch((error) => {
				notify(apiErrorMessage(error, "Could not activate the available store."), true);
			})
			.finally(() => setSelectingOrganization(false));
	}, [organizationId, organizationRows, organizations.isLoading, organizations.error]);

	const navigate = (path) => {
		const nextRoute = normalizeRoute(path);
		window.location.hash = nextRoute;
		setRoute(nextRoute);
		setSidebarOpen(false);
	};

	const notify = (message, isError = false) => {
		setToast({ message, isError });
		window.clearTimeout(notify._timer);
		notify._timer = window.setTimeout(() => setToast(null), 4000);
	};

	const handleOrganizationSwitch = async (nextOrganizationId) => {
		if (!nextOrganizationId || nextOrganizationId === organizationId || selectingOrganization) return;
		setSelectingOrganization(true);
		try {
			await supermarketApi.selectOrganization(nextOrganizationId);
			setOrganizationOverride(nextOrganizationId);
			setOrganizationId(nextOrganizationId);
			setBranchId("");
		} catch (error) {
			notify(apiErrorMessage(error, "Could not switch stores."), true);
		} finally {
			setSelectingOrganization(false);
		}
	};

	return (
		<div className={`supermarket-root ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
			<aside className={`sm-owner-sidebar ${sidebarOpen ? "mobile-open" : ""}`}>
				<a href="#/" onClick={(event) => { event.preventDefault(); navigate("/"); }} className="sm-brand">
					<span className="sm-brand-mark">K</span>
					<span className="sm-brand-name">Kollector</span>
				</a>
				<nav aria-label="Owner navigation" className="sm-owner-nav">
					{NAV_ITEMS.map((item) => {
						const selected = activeNav?.path === item.path;
						return (
							<button key={item.path} type="button" aria-current={selected ? "page" : undefined} onClick={() => navigate(item.path)} className={`sm-nav-item ${selected ? "is-active" : ""}`} title={sidebarCollapsed ? item.label : undefined}>
								<NavIcon name={item.icon} />
								<span>{item.label}</span>
							</button>
						);
					})}
					<button type="button" aria-current={route.startsWith("/settings") ? "page" : undefined} onClick={() => navigate("/settings/business")} className={`sm-nav-item ${route.startsWith("/settings") ? "is-active" : ""}`} title={sidebarCollapsed ? "Settings" : undefined}>
						<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.6 2.8-.2-.1a1.7 1.7 0 0 0-1.8.2l-.2.1h-3.2l-.1-.2a1.7 1.7 0 0 0-1.6-1l-.2.1-2.8-1.6.1-.2a1.7 1.7 0 0 0-.2-1.8l-.1-.2v-3.2l.2-.1a1.7 1.7 0 0 0 1-1.6l-.1-.2 1.6-2.8.2.1a1.7 1.7 0 0 0 1.8-.2l.2-.1h3.2l.1.2a1.7 1.7 0 0 0 1.6 1l.2-.1 2.8 1.6-.1.2a1.7 1.7 0 0 0 .2 1.8l.1.2v3.2Z" /></svg>
						<span>Settings</span>
					</button>
					<button type="button" onClick={() => navigate("/support")} className={`sm-nav-item ${route === "/support" ? "is-active" : ""}`} title={sidebarCollapsed ? "Help & support" : undefined}>
						<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M9.6 9a2.5 2.5 0 1 1 4.5 1.5c-1.3 1.1-2.1 1.4-2.1 3M12 17h.01" /></svg>
						<span>Help &amp; support</span>
					</button>
				</nav>
				<div className="sm-sidebar-footer">
					{route === "/" && <button type="button" onClick={() => onSignOut?.("login")} className="sm-signout">Sign out</button>}
					<button type="button" onClick={() => setSidebarCollapsed((value) => !value)} className="sm-collapse">
						<span aria-hidden="true">{sidebarCollapsed ? "›" : "‹"}</span><span>{sidebarCollapsed ? "Expand" : "Collapse"}</span>
					</button>
				</div>
			</aside>

			{sidebarOpen && <button type="button" aria-label="Close navigation" className="sm-sidebar-backdrop" onClick={() => setSidebarOpen(false)} />}
			<div className="sm-owner-workspace">
				<header className="sm-owner-topbar">
					<button type="button" aria-label="Open navigation" className="sm-mobile-menu" onClick={() => setSidebarOpen(true)}>☰</button>
					<div className="sm-business-identity">
						<strong>{activeOrgName}</strong>
						<span>{businessType} · {userName} · Owner</span>
					</div>
					<div className="sm-topbar-controls">
						<label className="sm-select-wrap">
							<span className="sr-only">Store</span>
							<select aria-label="Store" value={organizationId} disabled={selectingOrganization} onChange={(event) => handleOrganizationSwitch(event.target.value)}>
								<option value="">{organizations.isLoading ? "Loading store…" : organizations.error ? apiErrorMessage(organizations.error, "Could not load stores") : "Select store"}</option>
								{organizationRows.map((org) => {
									const id = org.id ?? org._id;
									const label = [org.display_name ?? org.name, org.city ?? org.address].filter(Boolean).join(" — ");
									return <option key={id} value={id}>{label || id}</option>;
								})}
							</select>
						</label>
						<label className="sm-select-wrap sm-branch-select">
							<span className="sr-only">Branch</span>
							<select aria-label="Branch" value={activeBranchId} onChange={(event) => setBranchId(event.target.value)}>
								<option value="">{branches.isLoading ? "Loading branches…" : branches.error ? apiErrorMessage(branches.error, "Could not load branches") : "All branches"}</option>
								{branchRows.map((branch) => <option key={branch.id ?? branch._id} value={branch.id ?? branch._id}>{branch.name ?? branch.branchName}</option>)}
							</select>
						</label>
						<label className="sm-date-pill">
							<span aria-hidden="true">▦</span>
							<input aria-label="Select date" type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} />
						</label>
						<button type="button" aria-label="Notifications unavailable" title="Notification inbox is not connected yet" disabled className="sm-icon-button">♧</button>
						<div className="sm-user-avatar" title={userName}>{userInitials}</div>
					</div>
				</header>
				<main className="sm-owner-main">
					<OwnerSubnav route={route} onNavigate={navigate} />
					{organizations.isLoading ? <LoadingState label="Loading stores…" />
						: organizations.error ? <ErrorState message={apiErrorMessage(organizations.error, "Could not load stores.")} onRetry={organizations.reload} />
							: activeOrg ? <Screen key={`${organizationId}:${activeBranchId}:${route}`} branchId={activeBranchId || undefined} notify={notify} onNavigate={navigate} reportType={reportType} route={route} inventoryView={route.startsWith("/inventory/") ? route.split("/")[2] : "stock"} />
								: <EmptyState title={organizationRows.length ? "Select a store to continue" : "No stores available"} hint={organizationRows.length ? "Choose a store from the selector above to load its dashboard." : "Your account has no store access. Ask an organization owner to check your membership."} />}
				</main>
			</div>
			{toast && <p role="status" className={`sm-toast ${toast.isError ? "is-error" : ""}`}>{toast.message}</p>}
		</div>
	);
}
