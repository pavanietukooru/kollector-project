import { supermarketApi } from "../API/supermarket.js";
import {
	PageHeader, KpiCard, LoadingState, ErrorState, EmptyState, DataTable, money, compact, useResource, unwrap, unwrapObject,
} from "./ui.jsx";
// ---------------------------------------------------------------- Dashboard
export function DashboardScreen({ branchId, onNavigate }) {
	const params = branchId ? { branchId } : {};
	const dashboard = useResource(() => supermarketApi.dashboard(), [branchId]);
	const trend = useResource(() => supermarketApi.dashboardSalesTrend(params).catch(() => null), [branchId]);
	const payments = useResource(() => supermarketApi.dashboardPayments(params).catch(() => null), [branchId]);
	const topProducts = useResource(() => supermarketApi.dashboardTopProducts(params).catch(() => null), [branchId]);

	if (dashboard.isLoading) return <LoadingState label="Loading dashboard…" />;
	if (dashboard.error) return <ErrorState message={dashboard.error} onRetry={dashboard.reload} />;

	const data = unwrapObject(dashboard.data, ["dashboard", "summary", "kpi"]);
	// Handoff Module 1 KPI keys.
	const kpi = data?.kpis || data;
	const alerts = unwrap(dashboard.data, ["alerts", "notifications"]);
	// Handoff: trend[] { timestamp, salesAmount, ordersCount }; breakdown[] { method, amount, percentage };
	// topProducts[] { productName, quantitySold, totalRevenue }.
	const trendRows = unwrap(trend.data, ["trend", "series", "points"]);
	const paymentRows = unwrap(payments.data, ["breakdown", "payments", "methods"]);
	const productRows = unwrap(topProducts.data, ["topProducts", "products", "items"]);
	const maxTrend = Math.max(1, ...trendRows.map((row) => Number(row.salesAmount ?? row.netSales ?? row.amount ?? 0)));

	return (
		<>
			<PageHeader title="Dashboard" subtitle={`Today's overview${branchId ? " for the selected branch" : " across all branches"}`} />
			<div className="grid grid-cols-2 gap-3 md:grid-cols-4">
				<KpiCard label="Net sales today" value={money(kpi?.todayNetSales ?? kpi?.netSales)} />
				<KpiCard label="Orders today" value={compact(kpi?.todayOrdersCount ?? kpi?.orderCount)} />
				<KpiCard label="Avg bill value" value={money(kpi?.todayAverageBillValue ?? kpi?.averageBillValue)} />
				<KpiCard label="Inventory valuation" value={money(kpi?.inventoryValuation)} />
				<KpiCard label="Low stock items" value={compact(kpi?.lowStockItemsCount ?? kpi?.lowStockCount)} hint={<button type="button" onClick={() => onNavigate("/inventory")} className="text-[#079b78] underline">Open inventory</button>} />
				<KpiCard label="Expiring soon" value={compact(kpi?.expiringSoonItemsCount ?? kpi?.expiringSoonCount)} hint={<button type="button" onClick={() => onNavigate("/inventory")} className="text-[#079b78] underline">View batches</button>} />
				<KpiCard label="Pending refunds" value={compact(kpi?.pendingCustomerRefundsCount ?? kpi?.pendingRefunds)} hint={<button type="button" onClick={() => onNavigate("/finance/refunds")} className="text-[#079b78] underline">Open queue</button>} />
				<KpiCard label="Pending payables" value={money(kpi?.pendingPayablesAmount ?? kpi?.pendingPayables)} hint={<button type="button" onClick={() => onNavigate("/purchases/payables")} className="text-[#079b78] underline">Open payables</button>} />
			</div>

			<section className="mt-5 grid gap-3 lg:grid-cols-3">
				<div className="rounded-[10px] border border-[#dce4e9] bg-white p-4 lg:col-span-2">
					<h2 className="text-[12px] font-bold text-[#17212b]">Sales trend</h2>
					{trend.isLoading ? <LoadingState /> : trendRows.length === 0 ? <EmptyState title="No trend data" /> : (
						<div className="mt-3 flex h-32 items-end gap-1.5" role="img" aria-label="Sales trend bar chart">
							{trendRows.map((row, index) => {
								const value = Number(row.salesAmount ?? row.netSales ?? row.amount ?? 0);
								return (
									<div key={row.timestamp ?? row.date ?? index} className="flex flex-1 flex-col items-center gap-1">
										<div title={`${row.timestamp ?? row.date ?? ""}: ${money(value)}`} className="w-full rounded-t-[3px] bg-[#079b78]/80" style={{ height: `${Math.max(4, (value / maxTrend) * 100)}%` }} />
										<span className="truncate text-[7px] text-[#82909a]">{String(row.timestamp ?? row.date ?? row.label ?? "").slice(5, 10)}</span>
									</div>
								);
							})}
						</div>
					)}
				</div>
				<div className="rounded-[10px] border border-[#dce4e9] bg-white p-4">
					<h2 className="text-[12px] font-bold text-[#17212b]">Payment methods</h2>
					{payments.isLoading ? <LoadingState /> : paymentRows.length === 0 ? <EmptyState title="No payment data" /> : (
						<ul className="mt-3 space-y-2 text-[11px]">
							{paymentRows.map((row, index) => {
								const share = Number(row.percentage ?? 0) || Math.round((Number(row.amount ?? row.total ?? 0) / (paymentRows.reduce((sum, entry) => sum + Number(entry.amount ?? entry.total ?? 0), 0) || 1)) * 100);
								return (
									<li key={row.methodId ?? row.method ?? index}>
										<div className="flex justify-between"><span>{row.methodName ?? row.method ?? row.name ?? "Method"}</span><span>{money(row.amount ?? row.total)}</span></div>
										<div className="mt-1 h-1.5 rounded-full bg-[#eef2f4]"><div className="h-full rounded-full bg-[#079b78]" style={{ width: `${share}%` }} /></div>
									</li>
								);
							})}
						</ul>
					)}
				</div>
			</section>

			<section className="mt-5 grid gap-3 lg:grid-cols-3">
				<div className="rounded-[10px] border border-[#dce4e9] bg-white p-4">
					<h2 className="text-[12px] font-bold text-[#17212b]">Alerts</h2>
					{alerts.length === 0 ? <EmptyState title="No alerts" /> : (
						<ul className="mt-3 space-y-2 text-[11px]">
							{alerts.slice(0, 6).map((alert, index) => (
								<li key={alert.id ?? index} className="flex items-start justify-between gap-2 rounded-[7px] bg-[#f8fafb] px-3 py-2">
									<span>{alert.message ?? alert.title ?? "Alert"}</span>
									{alert.href && <button type="button" onClick={() => onNavigate(alert.href)} className="text-[10px] font-semibold text-[#079b78]">View</button>}
								</li>
							))}
						</ul>
					)}
				</div>
				<div className="lg:col-span-2">
					<h2 className="mb-2 text-[12px] font-bold text-[#17212b]">Top-selling products</h2>
					{topProducts.isLoading ? <LoadingState /> : (
						<DataTable
							empty="No sales recorded yet."
							rows={productRows.slice(0, 8)}
							columns={[
								{ key: "name", label: "Product", render: (row) => row.productName ?? row.name ?? "—" },
								{ key: "quantitySold", label: "Qty sold", align: "right", render: (row) => compact(row.quantitySold ?? row.quantity) },
								{ key: "totalRevenue", label: "Revenue", align: "right", render: (row) => money(row.totalRevenue ?? row.revenue) },
							]}
						/>
					)}
				</div>
			</section>
		</>
	);
}
