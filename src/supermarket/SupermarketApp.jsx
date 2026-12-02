import { useEffect, useMemo, useState } from "react";
import { supermarketApi, apiErrorMessage } from "../API/supermarket.js";
import { getOrganizationId, setOrganizationId } from "../API/client.js";
import { LoadingState, buttonSecondary, useResource, unwrap, unwrapObject } from "./ui.jsx";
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
// Route registry — paths mirror the handoff (brief §5). "comingSoon" pages make no API calls.
const NAV_GROUPS = [
	{
		label: "Overview",
		items: [{ path: "/", label: "Dashboard", component: DashboardScreen }],
	},
	{
		label: "Store operations",
		items: [
			{ path: "/products", label: "Products", component: ProductsScreen },
			{ path: "/categories", label: "Categories", component: CategoriesScreen },
			{ path: "/inventory", label: "Inventory", component: InventoryScreen },
			{ path: "/stock-counts", label: "Stock counts", component: StockCountsScreen },
			{ path: "/stock-transfers", label: "Stock transfers", component: StockTransfersScreen },
		],
	},
	{
		label: "Procurement",
		items: [
			{ path: "/purchases", label: "Purchase orders", component: PurchaseOrdersScreen },
			{ path: "/suppliers", label: "Suppliers", component: SuppliersScreen },
			{ path: "/purchase-invoices", label: "Purchase invoices", component: PurchaseInvoicesScreen },
			{ path: "/payables", label: "Payables", component: PayablesScreen },
			{ path: "/purchase-returns", label: "Purchase returns", component: PurchaseReturnsScreen },
		],
	},
	{
		label: "Sales & customers",
		items: [
			{ path: "/sales", label: "Sales", component: SalesScreen },
			{ path: "/returns", label: "Customer returns", component: ReturnsScreen },
			{ path: "/refunds", label: "Refunds", component: RefundsScreen },
			{ path: "/customers", label: "Customers", component: CustomersScreen },
		],
	},
	{
		label: "People & locations",
		items: [
			{ path: "/branches", label: "Branches", component: BranchesScreen },
			{ path: "/staff", label: "Staff", component: StaffScreen },
		],
	},
	{
		label: "Insights",
		items: [
			{ path: "/reports", label: "Reports", component: ReportsScreen },
			{ path: "/audit", label: "Audit log", component: AuditScreen },
		],
	},
	{
		label: "Administration",
		items: [
			{ path: "/settings/business", label: "Business settings", component: BusinessSettingsScreen },
			{ path: "/settings/payments", label: "Payment settings", component: PaymentSettingsScreen },
			{ path: "/settings/taxes", label: "Tax & GST", component: TaxSettingsScreen },
			{ path: "/settings/notifications", label: "Notification settings", component: NotificationSettingsScreen },
			{ path: "/support", label: "Help & support", component: SupportScreen },
		],
	},
];
const ALL_ROUTES = NAV_GROUPS.flatMap((group) => group.items);
const readHash = () => {
	const raw = window.location.hash.replace(/^#/, "");
	return ALL_ROUTES.some((route) => route.path === raw) ? raw : "/";
};
export function SupermarketApp({ business, onSignOut }) {
	const [route, setRoute] = useState(readHash);
	const [sidebarOpen, setSidebarOpen] = useState(false);
	const [branchId, setBranchId] = useState("");
	const [toast, setToast] = useState(null);
	// Active organization: seeded from the central API-client context (localStorage),
	// which App.jsx restored after login/refresh.
	const [organizationId, setOrganizationState] = useState(() => getOrganizationId());
	// User's organizations (handoff: GET /organizations → direct array).
	// The live API returns display_name / city / is_owner — map defensively since
	// organizations can share the same name (e.g. three stores all "supermarket").
	const organizations = useResource(() => supermarketApi.organizations().catch(() => null), []);
	const organizationRows = unwrap(organizations.data);
	const activeOrg = organizationRows.find((org) => (org.id ?? org._id) === organizationId);
	const activeOrgName = activeOrg ? (activeOrg.display_name ?? activeOrg.name) : business?.name ?? business?.organizationName ?? "Kollector Supermarket";
	// Switching organizations updates the central context and remounts the current
	// screen (key change) so all organization-dependent data reloads.
	const handleOrganizationSwitch = (nextOrganizationId) => {
		if (!nextOrganizationId || nextOrganizationId === organizationId) return;
		setOrganizationId(nextOrganizationId);
		setBranchId(""); // branch list belongs to the new organization
	};
	const branches = useResource(() => (organizationId ? supermarketApi.branches().catch(() => null) : Promise.resolve(null)), [organizationId]);
	const branchRows = unwrap(branches.data, ["branches", "items"]);
	useEffect(() => {
		const onHashChange = () => setRoute(readHash());
		window.addEventListener("hashchange", onHashChange);
		return () => window.removeEventListener("hashchange", onHashChange);
	}, []);
	// Auto-select a single organization so the x-organization-id header is always valid.
	useEffect(() => {
		if (organizationId || organizationRows.length === 0) return;
		if (organizationRows.length === 1) {
			const only = organizationRows[0].id ?? organizationRows[0]._id;
			setOrganizationState(only);
			setOrganizationId(only);
		} else {
			notify("Select a store to load organization data.");
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [organizationRows.length, organizationId]);
	const navigate = (path) => {
		window.location.hash = path;
		setRoute(path);
		setSidebarOpen(false);
	};
	const notify = (message, isError = false) => {
		setToast({ message, isError });
		window.clearTimeout(notify._timer);
		notify._timer = window.setTimeout(() => setToast(null), 4000);
	};
	const activeRoute = useMemo(() => ALL_ROUTES.find((entry) => entry.path === route) ?? ALL_ROUTES[0], [route]);
	const businessName = business?.name ?? business?.organizationName ?? "Kollector Supermarket";
	const Screen = activeRoute?.component;
	return (
		<div className="flex min-h-screen bg-[#f7f9fa]">
			{/* Sidebar */}
			<aside className={`fixed inset-y-0 left-0 z-[60] w-56 overflow-y-auto border-r border-[#e4e9ec] bg-white transition-transform lg:static lg:translate-x-0 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}>
				<div className="flex min-h-[60px] items-center gap-2 border-b border-[#e4e9ec] px-4">
					<span className="grid h-8 w-8 place-items-center rounded-[8px] bg-[#079b78] text-[13px] font-bold text-white">K</span>
					<div>
						<p className="text-[12px] font-bold text-[#17212b]">Kollector</p>
						<p className="truncate text-[9px] text-[#82909a]">{businessName}</p>
					</div>
				</div>
				<nav aria-label="Main navigation" className="px-2 py-3">
					{NAV_GROUPS.map((group) => (
						<div key={group.label} className="mb-3">
							<p className="px-3 pb-1 text-[8px] font-bold uppercase tracking-wider text-[#98a4ac]">{group.label}</p>
							{group.items.map((item) => {
								const isActive = item.path === route;
								return (
									<button
										key={item.path}
										type="button"
										aria-current={isActive ? "page" : undefined}
										onClick={() => navigate(item.path)}
										className={`mb-0.5 flex w-full items-center justify-between rounded-[7px] px-3 py-2 text-left text-[11px] font-medium ${isActive ? "bg-[#e6f5f0] text-[#067f64]" : "text-[#425362] hover:bg-[#f4f7f9]"}`}
									>
										{item.label}
										{item.comingSoon && <span className="rounded-full bg-[#fdf3e0] px-1.5 py-0.5 text-[7px] font-bold text-[#8a5c14]">SOON</span>}
									</button>
								);
							})}
						</div>
					))}
					<button type="button" onClick={onSignOut} className="mt-2 w-full rounded-[7px] px-3 py-2 text-left text-[11px] font-semibold text-[#a33a32] hover:bg-[#fdeceb]">Sign out</button>
				</nav>
			</aside>
			{sidebarOpen && <div className="fixed inset-0 z-[55] bg-[#102a43]/30 lg:hidden" onClick={() => setSidebarOpen(false)} />}
			{/* Main */}
			<div className="flex min-w-0 flex-1 flex-col">
				<header className="sticky top-0 z-40 flex min-h-[60px] items-center gap-3 border-b border-[#e4e9ec] bg-white px-4">
					<button type="button" aria-label="Toggle navigation" className="grid h-9 w-9 place-items-center rounded-[7px] border border-[#dce4e9] lg:hidden" onClick={() => setSidebarOpen(true)}>☰</button>
					<div className="min-w-0 flex-1">
						<h1 className="truncate text-[14px] font-bold text-[#17212b]">{activeRoute?.label ?? "Dashboard"}</h1>
						<p className="truncate text-[9px] text-[#82909a]">{activeOrgName ?? businessName}</p>
					</div>
					{/* Organization switcher — updates the central API-client context (handoff §1). */}
					<label className="hidden items-center gap-2 text-[10px] font-semibold text-[#425362] sm:flex">
						<span>Store</span>
						<select
							aria-label="Organization selector"
							value={organizationId}
							onChange={(event) => handleOrganizationSwitch(event.target.value)}
							className="h-8 min-w-[150px] max-w-[230px] rounded-[7px] border border-[#dce4e9] bg-white px-2 text-[10px]"
						>
							<option value="">{organizations.isLoading ? "Loading stores…" : organizations.error ? "Stores unavailable" : organizationRows.length === 0 ? "No stores" : "Select store"}</option>
							{organizationRows.map((org) => {
								const id = org.id ?? org._id;
								// Orgs can share a name (e.g. three stores all named "supermarket"),
								// so append city/address for disambiguation.
								const label = [org.display_name ?? org.name, org.city ?? org.address].filter(Boolean).join(" — ");
								return <option key={id} value={id}>{label || id}</option>;
							})}
						</select>
					</label>
					<label className="flex items-center gap-2 text-[10px] font-semibold text-[#425362]">
						<span className="hidden sm:inline">Branch</span>
						<select
							aria-label="Branch selector"
							value={branchId}
							onChange={(event) => setBranchId(event.target.value)}
							className="h-8 min-w-[140px] rounded-[7px] border border-[#dce4e9] bg-white px-2 text-[10px]"
						>
							<option value="">All branches</option>
							{branchRows.map((branch) => <option key={branch.id ?? branch._id} value={branch.id ?? branch._id}>{branch.name ?? branch.branchName}</option>)}
						</select>
					</label>
				</header>
				<main className="min-w-0 flex-1 px-4 py-4 lg:px-6">
						{activeRoute?.comingSoon ? <PurchaseReturnsScreen /> : Screen ? (
							<Screen key={`${organizationId}:${branchId}`} branchId={branchId || undefined} notify={notify} onNavigate={navigate} />
						) : (
						<LoadingState />
					)}
				</main>
			</div>
			{!organizationId && organizationRows.length > 0 && (
				<p role="status" className="fixed bottom-4 left-1/2 z-[95] -translate-x-1/2 rounded-[8px] bg-[#fdf3e0] px-4 py-2.5 text-[11px] font-semibold text-[#8a5c14] shadow-lg">
					Select a store to load organization data.
				</p>
			)}
			{toast && (
				<p role="status" className={`fixed bottom-4 left-1/2 z-[95] -translate-x-1/2 rounded-[8px] px-4 py-2.5 text-[11px] font-semibold text-white shadow-lg ${toast.isError ? "bg-[#a33a32]" : "bg-[#17212b]"}`}>
					{toast.message}
				</p>
			)}
		</div>
	);
}
