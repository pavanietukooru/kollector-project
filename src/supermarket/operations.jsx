import { useState } from "react";
import { supermarketApi, apiErrorMessage } from "../API/supermarket.js";
import {
	PageHeader, KpiCard, LoadingState, ErrorState, EmptyState, DataTable, Pagination,
	Modal, Drawer, ConfirmDialog, FormField, inputClass, StatusBadge, SearchInput,
	buttonPrimary, buttonSecondary, buttonDanger, money, compact, formatDate, formatDateTime,
	useResource, unwrap, unwrapObject, toIsoDate,
} from "./ui.jsx";

// Envelope keys per module follow the handoff's endpoint-specific response shapes.
const ROW_KEYS = {
	products: ["products", "items"],
	inventory: ["inventory", "items"],
	categories: ["categories", "items"],
	stockCounts: ["stockCounts", "counts", "items"],
	transfers: ["transfers", "items"],
};

const PAGE_LIMIT = 20;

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
				<KpiCard label="Pending refunds" value={compact(kpi?.pendingCustomerRefundsCount ?? kpi?.pendingRefunds)} hint={<button type="button" onClick={() => onNavigate("/refunds")} className="text-[#079b78] underline">Open queue</button>} />
				<KpiCard label="Pending payables" value={money(kpi?.pendingPayablesAmount ?? kpi?.pendingPayables)} hint={<button type="button" onClick={() => onNavigate("/payables")} className="text-[#079b78] underline">Open payables</button>} />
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

// ---------------------------------------------------------------- Products
export function ProductsScreen({ branchId, notify }) {
	const [search, setSearch] = useState("");
	const [category, setCategory] = useState("");
	const [status, setStatus] = useState("");
	const [brand, setBrand] = useState("");
	const [perishable, setPerishable] = useState("");
	const [page, setPage] = useState(1);
	const [editing, setEditing] = useState(null); // null | "new" | product object
	const [deactivating, setDeactivating] = useState(null);
	
	// Handoff Module 3: filters search, categoryId, status, brand, isPerishable; page 1, limit 25 max 100.
	const products = useResource(() => supermarketApi.products({ page, limit: 25, search: search || undefined, categoryId: category || undefined, status: status || undefined, brand: brand || undefined, isPerishable: perishable || undefined, branchId: branchId || undefined }), [page, search, category, status, brand, perishable, branchId]);
	const categories = useResource(() => supermarketApi.categories().catch(() => null), []);
	const rows = unwrap(products.data, ROW_KEYS.products);
	const pageInfo = unwrapObject(products.data, ["pagination", "pageInfo"]) || {};
	const totalPages = pageInfo.totalPages ?? pageInfo.pages ?? Math.max(1, Math.ceil((pageInfo.total ?? rows.length) / 25));
	return (
		<>
			<PageHeader
				title="Products"
				subtitle="Catalog of items sold across your branches."
				actions={<button type="button" className={buttonPrimary} onClick={() => setEditing("new")}>+ Add product</button>}
			/>
			<div className="mb-3 flex flex-wrap gap-2">
				<SearchInput value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search products" className="w-56" />
				<select aria-label="Category filter" value={category} onChange={(event) => { setCategory(event.target.value); setPage(1); }} className={`${inputClass} w-44`}>
					<option value="">All categories</option>
					{(unwrap(categories.data, ROW_KEYS.categories)).map((entry) => <option key={entry.id ?? entry._id} value={entry.id ?? entry._id}>{entry.name}</option>)}
				</select>
				<select aria-label="Status filter" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className={`${inputClass} w-36`}>
					<option value="">All statuses</option>
					<option value="ACTIVE">Active</option>
					<option value="INACTIVE">Inactive</option>
				</select>
				<input aria-label="Brand filter" placeholder="Brand" value={brand} onChange={(event) => { setBrand(event.target.value); setPage(1); }} className={`${inputClass} w-32`} />
				<select aria-label="Perishable filter" value={perishable} onChange={(event) => { setPerishable(event.target.value); setPage(1); }} className={`${inputClass} w-32`}>
					<option value="">All items</option>
					<option value="true">Perishable</option>
					<option value="false">Non-perishable</option>
				</select>
			</div>
			{products.isLoading ? <LoadingState /> : products.error ? <ErrorState message={products.error} onRetry={products.reload} /> : (
				<>
					<DataTable
						rows={rows}
						keyOf={(row) => row.id ?? row._id}
						columns={[
							{ key: "name", label: "Product", render: (row) => <span className="font-semibold">{row.name ?? row.productName}</span> },
							{ key: "sku", label: "SKU" },
							{ key: "category", label: "Category", render: (row) => row.category?.name ?? row.categoryName ?? "—" },
							{ key: "price", label: "Price", align: "right", render: (row) => money(row.price ?? row.sellingPrice ?? row.mrp) },
							{ key: "status", label: "Status", render: (row) => <StatusBadge value={row.status} /> },
							{
								key: "actions", label: "Actions", align: "right", render: (row) => (
									<span className="flex justify-end gap-1.5">
										<button type="button" className={buttonSecondary} onClick={() => setEditing(row)}>Edit</button>
										{String(row.status).toUpperCase() !== "INACTIVE" && <button type="button" className={buttonDanger} onClick={() => setDeactivating(row)}>Deactivate</button>}
									</span>
								)
							},
						]}
					/>
					<Pagination page={page} totalPages={totalPages} onChange={setPage} />
				</>
			)}
			{editing && <ProductForm product={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={(message) => { setEditing(null); notify(message); products.reload(); }} />}
			{deactivating && (
				<ConfirmDialog
					title="Deactivate product"
					message={`Deactivate "${deactivating.name ?? deactivating.productName}"? It will no longer be sellable at the counter.`}
					confirmLabel="Deactivate"
					danger
					onConfirm={async () => {
						try {
							await supermarketApi.deactivateProduct(deactivating.id ?? deactivating._id);
							setDeactivating(null);
							notify("Product deactivated.");
							products.reload();
						} catch (error) { setDeactivating(null); notify(apiErrorMessage(error, "Could not deactivate product."), true); }
					}}
					onCancel={() => setDeactivating(null)}
				/>
			)}
		</>
	);
}
function ProductForm({ product, onClose, onSaved }) {
	// Handoff Module 3 product fields: name, sku, barcode, categoryId, brand, unit,
	// purchasePrice, sellingPrice, mrp, taxRate, reorderThreshold, isPerishable, description.
	const [form, setForm] = useState({
		name: product?.name ?? "", sku: product?.sku ?? "", barcode: product?.barcode ?? "",
		categoryId: product?.categoryId ?? product?.category?.id ?? "", brand: product?.brand ?? "", unit: product?.unit ?? "pcs",
		purchasePrice: product?.purchasePrice ?? "", sellingPrice: product?.sellingPrice ?? product?.price ?? "", mrp: product?.mrp ?? "",
		taxRate: product?.taxRate ?? product?.taxRatePct ?? "", reorderThreshold: product?.reorderThreshold ?? product?.reorderLevel ?? "",
		isPerishable: product?.isPerishable ? "true" : "false", description: product?.description ?? "",
	});
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	const categories = useResource(() => supermarketApi.categories().catch(() => null), []);

	const submit = async (event) => {
		event.preventDefault();
		setError("");
		setBusy(true);
		const body = {
			...form,
			purchasePrice: form.purchasePrice === "" ? undefined : Number(form.purchasePrice),
			sellingPrice: Number(form.sellingPrice),
			mrp: form.mrp === "" ? undefined : Number(form.mrp),
			taxRate: form.taxRate === "" ? undefined : Number(form.taxRate),
			reorderThreshold: form.reorderThreshold === "" ? undefined : Number(form.reorderThreshold),
			isPerishable: form.isPerishable === "true",
		};
		try {
			if (product) await supermarketApi.updateProduct(product.id ?? product._id, body);
			else await supermarketApi.createProduct(body);
			onSaved(product ? "Product updated." : "Product created.");
		} catch (submitError) {
			setError(apiErrorMessage(submitError, "Could not save the product."));
		} finally { setBusy(false); }
	};

	return (
		<Modal title={product ? "Edit product" : "Add product"} onClose={onClose} footer={
			<>
				<button type="button" className={buttonSecondary} onClick={onClose}>Cancel</button>
				<button type="submit" form="product-form" disabled={busy} className={buttonPrimary}>{busy ? "Saving…" : "Save"}</button>
			</>
		}>
			<form id="product-form" onSubmit={submit} className="space-y-3">
				{error && <p role="alert" className="rounded-[7px] bg-[#fff1ef] px-3 py-2 text-[10px] text-[#a33a32]">{error}</p>}
				<FormField label="Product name" required><input required className={inputClass} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></FormField>
				<div className="grid grid-cols-2 gap-3">
					<FormField label="SKU"><input className={inputClass} value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} /></FormField>
					<FormField label="Barcode"><input className={inputClass} value={form.barcode} onChange={(event) => setForm({ ...form, barcode: event.target.value })} /></FormField>
				</div>
				<div className="grid grid-cols-2 gap-3">
					<FormField label="Brand"><input className={inputClass} value={form.brand} onChange={(event) => setForm({ ...form, brand: event.target.value })} /></FormField>
					<FormField label="Unit"><input className={inputClass} value={form.unit} onChange={(event) => setForm({ ...form, unit: event.target.value })} /></FormField>
				</div>
				<FormField label="Category" required>
					<select required className={inputClass} value={form.categoryId} onChange={(event) => setForm({ ...form, categoryId: event.target.value })}>
						<option value="">Select category</option>
						{(unwrap(categories.data, ROW_KEYS.categories)).map((entry) => <option key={entry.id ?? entry._id} value={entry.id ?? entry._id}>{entry.name}</option>)}
					</select>
				</FormField>
				<div className="grid grid-cols-3 gap-3">
					<FormField label="Purchase price ₹"><input type="number" min="0" step="0.01" className={inputClass} value={form.purchasePrice} onChange={(event) => setForm({ ...form, purchasePrice: event.target.value })} /></FormField>
					<FormField label="Selling price ₹" required><input required type="number" min="0" step="0.01" className={inputClass} value={form.sellingPrice} onChange={(event) => setForm({ ...form, sellingPrice: event.target.value })} /></FormField>
					<FormField label="MRP ₹"><input type="number" min="0" step="0.01" className={inputClass} value={form.mrp} onChange={(event) => setForm({ ...form, mrp: event.target.value })} /></FormField>
				</div>
				<div className="grid grid-cols-2 gap-3">
					<FormField label="Tax rate %"><input type="number" min="0" step="0.01" className={inputClass} value={form.taxRate} onChange={(event) => setForm({ ...form, taxRate: event.target.value })} /></FormField>
					<FormField label="Reorder threshold"><input type="number" min="0" className={inputClass} value={form.reorderThreshold} onChange={(event) => setForm({ ...form, reorderThreshold: event.target.value })} /></FormField>
				</div>
				<FormField label="Perishable"><select className={inputClass} value={form.isPerishable} onChange={(event) => setForm({ ...form, isPerishable: event.target.value })}><option value="false">No</option><option value="true">Yes</option></select></FormField>
				<FormField label="Description"><textarea rows={2} className={inputClass} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></FormField>
			</form>
		</Modal>
	);
}

// ---------------------------------------------------------------- Categories
export function CategoriesScreen({ notify }) {
	const categories = useResource(() => supermarketApi.categories(), []);
	const [dialog, setDialog] = useState(null); // null | "new" | category
	const [retiring, setRetiring] = useState(null);
	const rows = unwrap(categories.data, ROW_KEYS.categories);

	const retire = async (category) => {
		try {
			await supermarketApi.retireCategory(category.id ?? category._id);
			setRetiring(null);
			notify("Category retired.");
			categories.reload();
		} catch (error) { setRetiring(null); notify(apiErrorMessage(error, "Could not retire category."), true); }
	};

	return (
		<>
			<PageHeader title="Categories" subtitle="Product taxonomy with parent/child hierarchy." actions={<button type="button" className={buttonPrimary} onClick={() => setDialog("new")}>+ Add category</button>} />
			{categories.isLoading ? <LoadingState /> : categories.error ? <ErrorState message={categories.error} onRetry={categories.reload} /> : (
				<DataTable
					rows={rows}
					keyOf={(row) => row.id ?? row._id}
					columns={[
						{ key: "name", label: "Category", render: (row) => <span className="font-semibold">{row.name}</span> },
						{ key: "code", label: "Code", render: (row) => row.code ?? "—" },
						{ key: "parent", label: "Parent", render: (row) => row.parent?.name ?? row.parentName ?? "—" },
						{ key: "productCount", label: "Products", align: "right", render: (row) => compact(row.productCount) },
						{ key: "status", label: "Status", render: (row) => <StatusBadge value={row.status} /> },
						{
							key: "actions", label: "Actions", align: "right", render: (row) => (
								<span className="flex justify-end gap-1.5">
									<button type="button" className={buttonSecondary} onClick={() => setDialog(row)}>Edit</button>
									{String(row.status).toUpperCase() !== "RETIRED" && <button type="button" className={buttonDanger} onClick={() => setRetiring(row)}>Retire</button>}
								</span>
							)
						},
					]}
				/>
			)}

			{dialog && <CategoryForm category={dialog === "new" ? null : dialog} existing={rows} onClose={() => setDialog(null)} onSaved={(message) => { setDialog(null); notify(message); categories.reload(); }} />}
			{retiring && (
				<ConfirmDialog title="Retire category" message={`Retire "${retiring.name}"? Products keep their assignment but the category is hidden from new items.`} confirmLabel="Retire" danger onConfirm={() => retire(retiring)} onCancel={() => setRetiring(null)} />
			)}
		</>
	);
}

function CategoryForm({ category, existing, onClose, onSaved }) {
	// Handoff Module 4 category fields: name, code, description, parentId.
	const [form, setForm] = useState({ name: category?.name ?? "", code: category?.code ?? "", description: category?.description ?? "", parentId: category?.parentId ?? category?.parent?.id ?? "" });
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	const submit = async (event) => {
		event.preventDefault();
		setError("");
		setBusy(true);
		try {
			if (category) await supermarketApi.updateCategory(category.id ?? category._id, form);
			else await supermarketApi.createCategory(form);
			onSaved(category ? "Category updated." : "Category created.");
		} catch (submitError) { setError(apiErrorMessage(submitError, "Could not save the category.")); }
		finally { setBusy(false); }
	};

	return (
		<Modal title={category ? "Edit category" : "Add category"} onClose={onClose} footer={
			<>
				<button type="button" className={buttonSecondary} onClick={onClose}>Cancel</button>
				<button type="submit" form="category-form" disabled={busy} className={buttonPrimary}>{busy ? "Saving…" : "Save"}</button>
			</>
		}>
			<form id="category-form" onSubmit={submit} className="space-y-3">
				{error && <p role="alert" className="rounded-[7px] bg-[#fff1ef] px-3 py-2 text-[10px] text-[#a33a32]">{error}</p>}
				<FormField label="Category name" required><input required className={inputClass} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></FormField>
				<FormField label="Code"><input className={inputClass} value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} /></FormField>
				<FormField label="Description"><textarea rows={2} className={inputClass} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></FormField>
				<FormField label="Parent category" hint="Leave empty for a top-level category.">
					<select className={inputClass} value={form.parentId} onChange={(event) => setForm({ ...form, parentId: event.target.value })}>
						<option value="">None (top level)</option>
						{existing.filter((entry) => (entry.id ?? entry._id) !== (category?.id ?? category?._id)).map((entry) => <option key={entry.id ?? entry._id} value={entry.id ?? entry._id}>{entry.name}</option>)}
					</select>
				</FormField>
			</form>
		</Modal>
	);
}

// ---------------------------------------------------------------- Inventory
export function InventoryScreen({ branchId, notify, onNavigate }) {
	const [search, setSearch] = useState("");
	const [page, setPage] = useState(1);
	const [adjusting, setAdjusting] = useState(null);
	const [opening, setOpening] = useState(false);
	const [ledgerFor, setLedgerFor] = useState(null);

	// Handoff Module 5: inventory filters search, status, isNearExpiry, isBatchTracked; branchId REQUIRED.
	const inventory = useResource(() => {
		if (!branchId) return Promise.resolve({ data: [] });
		return supermarketApi.inventory({ branchId, page, limit: PAGE_LIMIT, search: search || undefined });
	}, [branchId, page, search]);
	const batches = useResource(() => (branchId ? supermarketApi.batches({ branchId }).catch(() => null) : Promise.resolve(null)), [branchId]);

	const rows = unwrap(inventory.data, ROW_KEYS.inventory);
	const pageInfo = unwrapObject(inventory.data, ["pagination", "pageInfo"]) || {};
	const totalPages = pageInfo.totalPages ?? Math.max(1, Math.ceil((pageInfo.total ?? rows.length) / PAGE_LIMIT));

	return (
		<>
			<PageHeader
				title="Inventory"
				subtitle={branchId ? "Stock levels for the selected branch." : "Select a branch to view stock — inventory is branch-specific."}
				actions={
					<>
						<button type="button" className={buttonSecondary} onClick={() => setOpening(true)} disabled={!branchId}>Opening stock</button>
						<button type="button" className={buttonSecondary} onClick={() => onNavigate("/stock-counts")}>Stock counts</button>
					</>
				}
			/>
			{!branchId ? <EmptyState title="Branch required" hint="Choose a branch from the selector above to view its inventory." /> : (
				<>
					<div className="mb-3 flex flex-wrap gap-2">
						<SearchInput value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search stock" className="w-56" />
					</div>
					{inventory.isLoading ? <LoadingState /> : inventory.error ? <ErrorState message={inventory.error} onRetry={inventory.reload} /> : (
						<>
							<DataTable
								rows={rows}
								keyOf={(row) => row.productId ?? row.id ?? row._id}
								columns={[
									{ key: "name", label: "Product", render: (row) => <span className="font-semibold">{row.productName ?? row.name}</span> },
									{ key: "sku", label: "SKU" },
									{ key: "stock", label: "On hand", align: "right", render: (row) => `${compact(row.stockOnHand ?? row.quantity ?? row.onHand)} ${row.unit ?? ""}` },
									{ key: "reorder", label: "Reorder level", align: "right", render: (row) => compact(row.reorderLevel ?? row.reorderPoint) },
									{ key: "state", label: "Stock state", render: (row) => <StatusBadge value={Number(row.stockOnHand ?? row.quantity ?? 0) <= Number(row.reorderLevel ?? row.reorderPoint ?? 0) ? "LOW STOCK" : "OK"} /> },
									{
										key: "actions", label: "Actions", align: "right", render: (row) => (
											<span className="flex justify-end gap-1.5">
												<button type="button" className={buttonSecondary} onClick={() => setLedgerFor(row)}>Ledger</button>
												<button type="button" className={buttonPrimary} onClick={() => setAdjusting(row)}>Adjust</button>
											</span>
										)
									},
								]}
							/>
							<Pagination page={page} totalPages={totalPages} onChange={setPage} />
						</>
					)}

					<section className="mt-5">
						<h2 className="mb-2 text-[12px] font-bold text-[#17212b]">Batches & expiry</h2>
						{batches.isLoading ? <LoadingState /> : (
							<DataTable
								empty="No batches tracked for this branch."
								rows={unwrap(batches.data, ["batches", "items"])}
								keyOf={(row, index) => row.id ?? row.batchId ?? index}
								columns={[
									{ key: "product", label: "Product", render: (row) => row.productName ?? row.product?.name ?? "—" },
									{ key: "batch", label: "Batch", render: (row) => row.batchNumber ?? row.batchNo ?? "—" },
									{ key: "quantity", label: "Qty", align: "right", render: (row) => compact(row.quantity) },
									{ key: "expiry", label: "Expiry", render: (row) => formatDate(row.expiryDate ?? row.expiresAt) },
									{ key: "state", label: "State", render: (row) => <StatusBadge value={row.state ?? (new Date(row.expiryDate ?? 0) < new Date(Date.now() + 7 * 864e5) ? "NEAR EXPIRY" : "OK")} /> },
								]}
							/>
						)}
					</section>
				</>
			)}

			{adjusting && <AdjustStockModal item={adjusting} branchId={branchId} onClose={() => setAdjusting(null)} onSaved={(message) => { setAdjusting(null); notify(message); inventory.reload(); }} />}
			{opening && <OpeningStockModal branchId={branchId} onClose={() => setOpening(false)} onSaved={(message) => { setOpening(false); notify(message); inventory.reload(); }} />}
			{ledgerFor && <MovementLedgerDrawer item={ledgerFor} branchId={branchId} onClose={() => setLedgerFor(null)} />}
		</>
	);
}

function AdjustStockModal({ item, branchId, onClose, onSaved }) {
	// Handoff Module 5 adjust body: { branchId, productId, adjustmentType, quantity, reason, notes, batchId? }.
	const [form, setForm] = useState({ adjustmentType: "DEDUCT", quantity: "", reason: "DAMAGE", notes: "" });
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	const submit = async (event) => {
		event.preventDefault();
		setError("");
		setBusy(true);
		try {
			await supermarketApi.adjustInventory({ branchId, productId: item.productId ?? item.id ?? item._id, adjustmentType: form.adjustmentType, quantity: Number(form.quantity), reason: form.reason, notes: form.notes || undefined });
			onSaved("Stock adjusted.");
		} catch (submitError) { setError(apiErrorMessage(submitError, "Could not adjust stock.")); }
		finally { setBusy(false); }
	};

	return (
		<Modal title={`Adjust stock — ${item.productName ?? item.name ?? ""}`} onClose={onClose} footer={
			<>
				<button type="button" className={buttonSecondary} onClick={onClose}>Cancel</button>
				<button type="submit" form="adjust-form" disabled={busy} className={buttonPrimary}>{busy ? "Adjusting…" : "Adjust"}</button>
			</>
		}>
			<form id="adjust-form" onSubmit={submit} className="space-y-3">
				{error && <p role="alert" className="rounded-[7px] bg-[#fff1ef] px-3 py-2 text-[10px] text-[#a33a32]">{error}</p>}
				<FormField label="Adjustment type" required>
					<select required className={inputClass} value={form.adjustmentType} onChange={(event) => setForm({ ...form, adjustmentType: event.target.value })}>
						<option value="DEDUCT">Deduct (reduce stock)</option>
						<option value="ADD">Add (increase stock)</option>
					</select>
				</FormField>
				<FormField label="Quantity" required hint="Positive number — the direction is set by the adjustment type.">
					<input required type="number" min="0.01" step="0.01" className={inputClass} value={form.quantity} onChange={(event) => setForm({ ...form, quantity: event.target.value })} />
				</FormField>
				<FormField label="Reason" required>
					<select required className={inputClass} value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })}>
						{["DAMAGE", "EXPIRY", "THEFT", "CORRECTION", "RECEIVING", "OTHER"].map((reason) => <option key={reason} value={reason}>{reason}</option>)}
					</select>
				</FormField>
				<FormField label="Notes"><textarea rows={2} className={inputClass} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></FormField>
			</form>
		</Modal>
	);
}

function OpeningStockModal({ branchId, onClose, onSaved }) {
	const [lines, setLines] = useState([{ productId: "", quantity: "", unitCost: "", batchNumber: "", expiryDate: "" }]);
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	const submit = async (event) => {
		event.preventDefault();
		setError("");
		setBusy(true);
		try {
			const items = lines.filter((line) => line.productId).map((line) => ({
				productId: line.productId,
				quantity: Number(line.quantity),
				unitCost: Number(line.unitCost || 0),
				batchNumber: line.batchNumber || undefined,
				expiryDate: line.expiryDate || undefined,
			}));
			await supermarketApi.openingStock({ branchId, items });
			onSaved("Opening stock recorded.");
		} catch (submitError) { setError(apiErrorMessage(submitError, "Could not record opening stock.")); }
		finally { setBusy(false); }
	};

	return (
		<Modal wide title="Record opening stock" onClose={onClose} footer={
			<>
				<button type="button" className={buttonSecondary} onClick={() => setLines((current) => [...current, { productId: "", quantity: "", unitCost: "" }])}>Add line</button>
				<button type="submit" form="opening-form" disabled={busy} className={buttonPrimary}>{busy ? "Saving…" : "Save"}</button>
			</>
		}>
			<form id="opening-form" onSubmit={submit} className="space-y-3">
				{error && <p role="alert" className="rounded-[7px] bg-[#fff1ef] px-3 py-2 text-[10px] text-[#a33a32]">{error}</p>}
				{lines.map((line, index) => (
					<div key={index} className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr_auto] items-end gap-2">
						<FormField label="Product ID" required><input required className={inputClass} value={line.productId} onChange={(event) => setLines((current) => current.map((entry, i) => i === index ? { ...entry, productId: event.target.value } : entry))} /></FormField>
						<FormField label="Qty" required><input required type="number" min="0" className={inputClass} value={line.quantity} onChange={(event) => setLines((current) => current.map((entry, i) => i === index ? { ...entry, quantity: event.target.value } : entry))} /></FormField>
						<FormField label="Unit cost ₹"><input type="number" min="0" step="0.01" className={inputClass} value={line.unitCost} onChange={(event) => setLines((current) => current.map((entry, i) => i === index ? { ...entry, unitCost: event.target.value } : entry))} /></FormField>
						<FormField label="Batch"><input className={inputClass} value={line.batchNumber} onChange={(event) => setLines((current) => current.map((entry, i) => i === index ? { ...entry, batchNumber: event.target.value } : entry))} /></FormField>
						<FormField label="Expiry"><input type="date" className={inputClass} value={line.expiryDate} onChange={(event) => setLines((current) => current.map((entry, i) => i === index ? { ...entry, expiryDate: event.target.value } : entry))} /></FormField>
						<button type="button" aria-label="Remove line" className={buttonSecondary} onClick={() => setLines((current) => current.filter((_, i) => i !== index))}>×</button>
					</div>
				))}
			</form>
		</Modal>
	);
}

function MovementLedgerDrawer({ item, branchId, onClose }) {
	const movements = useResource(() => supermarketApi.movements({ branchId, productId: item.productId ?? item.id ?? item._id }), []);
	const rows = unwrap(movements.data, ["movements", "items", "ledger"]);
	return (
		<Drawer title={`Stock movements — ${item.productName ?? item.name ?? ""}`} onClose={onClose}>
			{movements.isLoading ? <LoadingState /> : movements.error ? <ErrorState message={movements.error} onRetry={movements.reload} /> : rows.length === 0 ? <EmptyState title="No movements recorded." /> : (
				<ul className="space-y-2 text-[11px]">
					{rows.map((row, index) => (
						<li key={row.id ?? index} className="flex items-start justify-between gap-3 rounded-[7px] border border-[#eef1f3] px-3 py-2">
							<div>
								<p className="font-semibold">{row.reason ?? row.type ?? "Movement"}</p>
								<p className="text-[9px] text-[#82909a]">{formatDateTime(row.createdAt ?? row.movedAt)}</p>
								{row.note && <p className="text-[9px] text-[#62717c]">{row.note}</p>}
							</div>
							<span className={Number(row.deltaQty ?? row.quantity ?? 0) < 0 ? "font-bold text-[#a33a32]" : "font-bold text-[#067f64]"}>
								{Number(row.deltaQty ?? row.quantity ?? 0) > 0 ? "+" : ""}{compact(row.deltaQty ?? row.quantity)}
							</span>
						</li>
					))}
				</ul>
			)}
		</Drawer>
	);
}

// ---------------------------------------------------------------- Stock counts
export function StockCountsScreen({ branchId, notify }) {
	const [dialog, setDialog] = useState(null); // null | "new" | count
	const [posting, setPosting] = useState(null);
	const [cancelling, setCancelling] = useState(null);
	const [status, setStatus] = useState("");
	const [search, setSearch] = useState("");

	const counts = useResource(() => (branchId ? supermarketApi.stockCounts({ branchId, page: 1, limit: 20, status: status || undefined, search: search || undefined }) : Promise.resolve({ data: [] })), [branchId, status, search]);
	const rows = unwrap(counts.data, ROW_KEYS.stockCounts);

	return (
		<>
			<PageHeader title="Stock counts" subtitle="Cycle counting with variance review before posting." actions={<button type="button" className={buttonPrimary} onClick={() => setDialog("new")} disabled={!branchId}>+ Start count</button>} />
			{branchId && <div className="mb-3 flex flex-wrap gap-2">
				<SearchInput value={search} onChange={setSearch} placeholder="Search counts" className="w-52" />
				<select aria-label="Status filter" className={`${inputClass} w-40`} value={status} onChange={(event) => setStatus(event.target.value)}>
					<option value="">All statuses</option>
					<option value="DRAFT">Draft</option>
					<option value="IN_PROGRESS">In progress</option>
					<option value="SUBMITTED">Submitted for review</option>
					<option value="APPROVED">Approved</option>
					<option value="CANCELLED">Cancelled</option>
				</select>
			</div>}
			{!branchId ? <EmptyState title="Branch required" hint="Choose a branch to manage stock counts." /> : counts.isLoading ? <LoadingState /> : counts.error ? <ErrorState message={counts.error} onRetry={counts.reload} /> : (
				<DataTable
					rows={rows}
					keyOf={(row) => row.id ?? row._id}
					columns={[
						{ key: "reference", label: "Count", render: (row) => <span className="font-semibold">{row.reference ?? row.countNumber ?? row.id}</span> },
						{ key: "status", label: "Status", render: (row) => <StatusBadge value={row.status} /> },
						{ key: "items", label: "Items", align: "right", render: (row) => compact(row.itemCount ?? row.items?.length) },
						{ key: "createdAt", label: "Started", render: (row) => formatDateTime(row.createdAt ?? row.startedAt) },
						{ key: "actions", label: "Actions", align: "right", render: (row) => <CountActions count={row} counts={counts} notify={notify} setDialog={setDialog} setPosting={setPosting} setCancelling={setCancelling} /> },
					]}
				/>
			)}

			{dialog === "new" && <StartCountModal branchId={branchId} onClose={() => setDialog(null)} onSaved={(message) => { setDialog(null); notify(message); counts.reload(); }} />}
			{dialog && dialog !== "new" && <CountDetailDrawer count={dialog} onClose={() => setDialog(null)} notify={notify} onChanged={counts.reload} />}
			{posting && (
				<ConfirmDialog
					title="Approve stock count"
					message="Approving applies all variances to inventory. This cannot be undone."
					confirmLabel="Approve adjustment"
					onConfirm={async () => {
						try { await supermarketApi.approveStockCount(posting.id ?? posting._id); setPosting(null); notify("Stock count approved."); counts.reload(); }
						catch (error) { setPosting(null); notify(apiErrorMessage(error, "Could not approve stock count."), true); }
					}}
					onCancel={() => setPosting(null)}
				/>
			)}
			{cancelling && (
				<ConfirmDialog title="Cancel stock count" message="Cancel this count? Entered items will be discarded." confirmLabel="Cancel count" danger onConfirm={async () => {
					try { await supermarketApi.cancelStockCount(cancelling.id ?? cancelling._id); setCancelling(null); notify("Stock count cancelled."); counts.reload(); }
					catch (error) { setCancelling(null); notify(apiErrorMessage(error, "Could not cancel stock count."), true); }
				}} onCancel={() => setCancelling(null)} />
			)}
		</>
	);
}

function CountActions({ count, counts, notify, setDialog, setPosting, setCancelling }) {
	const id = count.id ?? count._id;
	// Updated handoff Module 6 lifecycle: DRAFT → start → IN_PROGRESS → submit-review → approve.
	const status = String(count.status).toUpperCase();
	return (
		<span className="flex justify-end gap-1.5">
			<button type="button" className={buttonSecondary} onClick={() => setDialog(count)}>Open</button>
			{status === "DRAFT" && <button type="button" className={buttonPrimary} onClick={async () => {
				try { await supermarketApi.startCounting(id); notify("Counting started."); counts.reload(); }
				catch (error) { notify(apiErrorMessage(error, "Could not start counting."), true); }
			}}>Start counting</button>}
			{status === "IN_PROGRESS" && <button type="button" className={buttonPrimary} onClick={async () => {
				try { await supermarketApi.submitStockCountReview(id); notify("Count submitted for review."); counts.reload(); }
				catch (error) { notify(apiErrorMessage(error, "Could not submit the count."), true); }
			}}>Submit for review</button>}
			{status === "SUBMITTED" && <button type="button" className={buttonPrimary} onClick={() => setPosting(count)}>Approve</button>}
			{status === "DRAFT" && <button type="button" className={buttonDanger} onClick={() => setCancelling(count)}>Cancel</button>}
		</span>
	);
}

function StartCountModal({ branchId, onClose, onSaved }) {
	// Handoff Module 6: { branchId, countType, categoryIds, notes }.
	const categories = useResource(() => supermarketApi.categories().catch(() => null), []);
	const categoryRows = unwrap(categories.data, ["categories", "items"]);
	const [form, setForm] = useState({ countType: "PARTIAL", notes: "" });
	const [selectedCategories, setSelectedCategories] = useState([]);
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	const submit = async (event) => {
		event.preventDefault();
		setError("");
		setBusy(true);
		try {
			await supermarketApi.startStockCount({
				branchId,
				countType: form.countType,
				categoryIds: form.countType === "PARTIAL" ? selectedCategories : undefined,
				notes: form.notes || undefined,
			});
			onSaved("Stock count started.");
		} catch (submitError) { setError(apiErrorMessage(submitError, "Could not start the count.")); }
		finally { setBusy(false); }
	};

	return (
		<Modal title="Start stock count" onClose={onClose} footer={
			<>
				<button type="button" className={buttonSecondary} onClick={onClose}>Cancel</button>
				<button type="submit" form="count-form" disabled={busy} className={buttonPrimary}>{busy ? "Starting…" : "Start"}</button>
			</>
		}>
			<form id="count-form" onSubmit={submit} className="space-y-3">
				{error && <p role="alert" className="rounded-[7px] bg-[#fff1ef] px-3 py-2 text-[10px] text-[#a33a32]">{error}</p>}
				<FormField label="Count type" required>
					<select required className={inputClass} value={form.countType} onChange={(event) => setForm({ ...form, countType: event.target.value })}>
						<option value="FULL">Full count (all categories)</option>
						<option value="PARTIAL">Partial count (selected categories)</option>
					</select>
				</FormField>
				{form.countType === "PARTIAL" && (
					<fieldset><legend className="text-[10px] font-semibold">Categories to count</legend>
						<div className="mt-1.5 max-h-32 space-y-1 overflow-y-auto rounded-[7px] border border-[#eef1f3] p-2">
							{categoryRows.length === 0 ? <p className="text-[10px] text-[#82909a]">No categories available.</p> : categoryRows.map((category) => (
								<label key={category.id ?? category._id} className="flex items-center gap-2 text-[10px]">
									<input type="checkbox" checked={selectedCategories.includes(category.id ?? category._id)} onChange={(event) => setSelectedCategories((current) => event.target.checked ? [...current, category.id ?? category._id] : current.filter((entry) => entry !== (category.id ?? category._id)))} className="h-4 w-4 accent-[#079b78]" />
									{category.name}
								</label>
							))}
						</div>
					</fieldset>
				)}
				<FormField label="Notes"><textarea rows={2} className={inputClass} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></FormField>
			</form>
		</Modal>
	);
}

function CountDetailDrawer({ count, onClose, notify, onChanged }) {
	const detail = useResource(() => supermarketApi.stockCount(count.id ?? count._id), []);
	const data = unwrapObject(detail.data, ["count", "stockCount"]);
	// Handoff: POST .../items takes { items: [{ productId, countedQuantity, batchNumber }] }.
	const [form, setForm] = useState({ productId: "", countedQuantity: "", batchNumber: "" });
	const [error, setError] = useState("");
	const items = unwrap(detail.data, ["items", "countItems"]);

	const addItem = async (event) => {
		event.preventDefault();
		setError("");
		try {
			await supermarketApi.addStockCountItems(count.id ?? count._id, {
				items: [{ productId: form.productId, countedQuantity: Number(form.countedQuantity), batchNumber: form.batchNumber || undefined }],
			});
			setForm({ productId: "", countedQuantity: "", batchNumber: "" });
			notify("Item recorded.");
			detail.reload();
		} catch (submitError) { setError(apiErrorMessage(submitError, "Could not record the item.")); }
	};

	return (
		<Drawer title={`Stock count — ${count.reference ?? count.name ?? count.id}`} onClose={onClose}>
			{detail.isLoading ? <LoadingState /> : detail.error ? <ErrorState message={detail.error} onRetry={detail.reload} /> : (
				<div className="space-y-4">
					<StatusBadge value={data?.status ?? count.status} />
					<form onSubmit={addItem} className="grid grid-cols-[2fr_1fr_1fr_auto] items-end gap-2 rounded-[10px] border border-[#dce4e9] p-3">
						<FormField label="Product ID" required><input required className={inputClass} value={form.productId} onChange={(event) => setForm({ ...form, productId: event.target.value })} /></FormField>
						<FormField label="Counted qty" required><input required type="number" min="0" className={inputClass} value={form.countedQuantity} onChange={(event) => setForm({ ...form, countedQuantity: event.target.value })} /></FormField>
						<FormField label="Batch"><input className={inputClass} value={form.batchNumber} onChange={(event) => setForm({ ...form, batchNumber: event.target.value })} /></FormField>
						<button type="submit" className={buttonPrimary}>Add</button>
						{error && <p role="alert" className="col-span-full text-[10px] text-[#a33a32]">{error}</p>}
					</form>
					<DataTable
						empty="No items counted yet."
						rows={items}
						keyOf={(row, index) => row.id ?? index}
						columns={[
							{ key: "product", label: "Product", render: (row) => row.productName ?? row.product?.name ?? row.productId },
							{ key: "systemQty", label: "System", align: "right", render: (row) => compact(row.systemQuantity ?? row.systemQty) },
							{ key: "countedQty", label: "Counted", align: "right", render: (row) => compact(row.countedQuantity ?? row.countedQty) },
							{ key: "variance", label: "Variance", align: "right", render: (row) => { const v = Number(row.countedQuantity ?? row.countedQty ?? 0) - Number(row.systemQuantity ?? row.systemQty ?? 0); return <span className={v < 0 ? "font-bold text-[#a33a32]" : v > 0 ? "font-bold text-[#067f64]" : ""}>{v > 0 ? "+" : ""}{v}</span>; } },
						]}
					/>
				</div>
			)}
		</Drawer>
	);
}

// ---------------------------------------------------------------- Stock transfers
export function StockTransfersScreen({ branchId, notify }) {
	const [dialog, setDialog] = useState(null); // null | "new" | transfer
	const [confirming, setConfirming] = useState(null); // { transfer, action }
	const [status, setStatus] = useState("");

	// Handoff Module 7: filters sourceBranchId, destinationBranchId, status (DRAFT, REQUESTED, IN_TRANSIT, COMPLETED, CANCELLED).
	const transfers = useResource(() => supermarketApi.stockTransfers({ page: 1, limit: 20, status: status || undefined }), [status]);
	const rows = unwrap(transfers.data, ROW_KEYS.transfers);

	const runAction = async ({ transfer, action }) => {
		const id = transfer.id ?? transfer._id;
		try {
			// Updated handoff Module 7 lifecycle: REQUESTED → approve/reject → dispatch (IN_TRANSIT) → receive.
			if (action === "approve") await supermarketApi.approveTransfer(id);
			else if (action === "reject") await supermarketApi.rejectTransfer(id, { reason: "Rejected from owner web" });
			else if (action === "dispatch") await supermarketApi.dispatchTransfer(id);
			else if (action === "receive") await supermarketApi.receiveTransfer(id, {});
			else await supermarketApi.cancelTransfer(id);
			setConfirming(null);
			const messages = { approve: "Transfer approved.", reject: "Transfer rejected.", dispatch: "Transfer dispatched — now in transit.", receive: "Transfer received.", cancel: "Transfer cancelled." };
			notify(messages[action]);
			transfers.reload();
		} catch (error) { setConfirming(null); notify(apiErrorMessage(error, `Could not ${action} the transfer.`), true); }
	};

	return (
		<>
			<PageHeader title="Stock transfers" subtitle="Move stock between branches." actions={<button type="button" className={buttonPrimary} onClick={() => setDialog("new")}>+ Request transfer</button>} />
			<div className="mb-3">
				<select aria-label="Status filter" className={`${inputClass} w-40`} value={status} onChange={(event) => setStatus(event.target.value)}>
					<option value="">All statuses</option>
					<option value="DRAFT">Draft</option>
					<option value="REQUESTED">Requested</option>
					<option value="APPROVED">Approved</option>
					<option value="IN_TRANSIT">In transit</option>
					<option value="COMPLETED">Completed</option>
					<option value="CANCELLED">Cancelled</option>
				</select>
			</div>
			{transfers.isLoading ? <LoadingState /> : transfers.error ? <ErrorState message={transfers.error} onRetry={transfers.reload} /> : (
				<DataTable
					rows={rows}
					keyOf={(row) => row.id ?? row._id}
					columns={[
						{ key: "reference", label: "Transfer", render: (row) => <span className="font-semibold">{row.reference ?? row.transferNumber ?? row.id}</span> },
						{ key: "from", label: "From", render: (row) => row.sourceBranch?.name ?? row.fromBranch?.name ?? row.sourceBranchName ?? "—" },
						{ key: "to", label: "To", render: (row) => row.destinationBranch?.name ?? row.toBranch?.name ?? row.destinationBranchName ?? "—" },
						{ key: "status", label: "Status", render: (row) => <StatusBadge value={row.status} /> },
						{ key: "createdAt", label: "Created", render: (row) => formatDate(row.createdAt) },
						{
							key: "actions", label: "Actions", align: "right", render: (row) => {
								const status = String(row.status).toUpperCase();
								return (
									<span className="flex justify-end gap-1.5">
										<button type="button" className={buttonSecondary} onClick={() => setDialog(row)}>Detail</button>
										{status === "REQUESTED" && <button type="button" className={buttonPrimary} onClick={() => setConfirming({ transfer: row, action: "approve" })}>Approve</button>}
										{status === "REQUESTED" && <button type="button" className={buttonDanger} onClick={() => setConfirming({ transfer: row, action: "reject" })}>Reject</button>}
										{status === "APPROVED" && <button type="button" className={buttonPrimary} onClick={() => setConfirming({ transfer: row, action: "dispatch" })}>Dispatch</button>}
										{status === "IN_TRANSIT" && <button type="button" className={buttonPrimary} onClick={() => setConfirming({ transfer: row, action: "receive" })}>Receive</button>}
										{status === "REQUESTED" && <button type="button" className={buttonDanger} onClick={() => setConfirming({ transfer: row, action: "cancel" })}>Cancel</button>}
									</span>
								);
							}
						},
					]}
				/>
			)}

			{dialog === "new" && <RequestTransferModal defaultBranchId={branchId} onClose={() => setDialog(null)} onSaved={(message) => { setDialog(null); notify(message); transfers.reload(); }} />}
			{dialog && dialog !== "new" && <TransferDetailDrawer transfer={dialog} onClose={() => setDialog(null)} />}
			{confirming && (
				<ConfirmDialog
					title={`${confirming.action[0].toUpperCase()}${confirming.action.slice(1)} transfer`}
					message={`Confirm to ${confirming.action} transfer ${confirming.transfer.reference ?? confirming.transfer.id}.`}
					confirmLabel={confirming.action[0].toUpperCase() + confirming.action.slice(1)}
					danger={confirming.action === "cancel"}
					onConfirm={() => runAction(confirming)}
					onCancel={() => setConfirming(null)}
				/>
			)}
		</>
	);
}

function RequestTransferModal({ onClose, onSaved, defaultBranchId }) {
	// Real branch and product records so users pick names, not UUIDs.
	const branches = useResource(() => supermarketApi.branches().catch(() => null), []);
	const products = useResource(() => supermarketApi.products({ page: 1, limit: 100 }).catch(() => null), []);
	const branchRows = unwrap(branches.data, ["branches", "items"]);
	const productRows = unwrap(products.data, ["products", "items"]);

	const [form, setForm] = useState({ sourceBranchId: defaultBranchId ?? "", destinationBranchId: "", notes: "", lines: [{ productId: "", quantity: "" }] });
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	const submit = async (event) => {
		event.preventDefault();
		setError("");
		if (form.sourceBranchId && form.sourceBranchId === form.destinationBranchId) {
			setError("Source and destination branches must be different.");
			return;
		}
		setBusy(true);
		try {
			// IDs come straight from the loaded records — always valid UUIDs.
			await supermarketApi.requestTransfer({
				sourceBranchId: form.sourceBranchId,
				destinationBranchId: form.destinationBranchId,
				notes: form.notes || undefined,
				items: form.lines.filter((line) => line.productId).map((line) => ({ productId: line.productId, quantity: Number(line.quantity) })),
			});
			onSaved("Transfer requested.");
		} catch (submitError) { setError(apiErrorMessage(submitError, "Could not request the transfer.")); }
		finally { setBusy(false); }
	};

	return (
		<Modal wide title="Request stock transfer" onClose={onClose} footer={
			<>
				<button type="button" className={buttonSecondary} onClick={() => setForm((current) => ({ ...current, lines: [...current.lines, { productId: "", quantity: "" }] }))}>Add line</button>
				<button type="submit" form="transfer-form" disabled={busy} className={buttonPrimary}>{busy ? "Saving…" : "Request"}</button>
			</>
		}>
			<form id="transfer-form" onSubmit={submit} className="space-y-3">
				{error && <p role="alert" className="rounded-[7px] bg-[#fff1ef] px-3 py-2 text-[10px] text-[#a33a32]">{error}</p>}
				<div className="grid grid-cols-2 gap-3">
					<FormField label="From branch" required>
						<select required className={inputClass} value={form.sourceBranchId} onChange={(event) => setForm({ ...form, sourceBranchId: event.target.value })}>
							<option value="">{branches.isLoading ? "Loading branches…" : "Select source branch"}</option>
							{branchRows.map((branch) => <option key={branch.id ?? branch._id} value={branch.id ?? branch._id}>{branch.name ?? branch.branchName}</option>)}
						</select>
					</FormField>
					<FormField label="To branch" required>
						<select required className={inputClass} value={form.destinationBranchId} onChange={(event) => setForm({ ...form, destinationBranchId: event.target.value })}>
							<option value="">{branches.isLoading ? "Loading branches…" : "Select destination branch"}</option>
							{branchRows.map((branch) => <option key={branch.id ?? branch._id} value={branch.id ?? branch._id}>{branch.name ?? branch.branchName}</option>)}
						</select>
					</FormField>
				</div>
				{form.sourceBranchId && form.sourceBranchId === form.destinationBranchId && (
					<p className="text-[10px] text-[#8a5c14]">Source and destination must be different branches.</p>
				)}
				{form.lines.map((line, index) => (
					<div key={index} className="grid grid-cols-[2fr_1fr_auto] items-end gap-2">
						<FormField label="Product" required>
							<select required className={inputClass} value={line.productId} onChange={(event) => setForm((current) => ({ ...current, lines: current.lines.map((entry, i) => i === index ? { ...entry, productId: event.target.value } : entry) }))}>
								<option value="">{products.isLoading ? "Loading products…" : "Select product"}</option>
								{productRows.map((product) => <option key={product.id ?? product._id} value={product.id ?? product._id}>{product.name ?? product.productName}</option>)}
							</select>
						</FormField>
						<FormField label="Qty" required><input required type="number" min="1" step="1" className={inputClass} value={line.quantity} onChange={(event) => setForm((current) => ({ ...current, lines: current.lines.map((entry, i) => i === index ? { ...entry, quantity: event.target.value } : entry) }))} /></FormField>
						<button type="button" aria-label="Remove line" className={buttonSecondary} onClick={() => setForm((current) => ({ ...current, lines: current.lines.filter((_, i) => i !== index) }))}>×</button>
					</div>
				))}
				<FormField label="Note"><textarea rows={2} className={inputClass} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></FormField>
			</form>
		</Modal>
	);
}

function TransferDetailDrawer({ transfer, onClose }) {
	const detail = useResource(() => supermarketApi.stockTransfer(transfer.id ?? transfer._id), []);
	const data = unwrapObject(detail.data, ["transfer", "stockTransfer"]);
	const items = unwrap(detail.data, ["items", "lines", "transferItems"]);
	return (
		<Drawer title={`Transfer ${data?.reference ?? transfer.reference ?? ""}`} onClose={onClose}>
			{detail.isLoading ? <LoadingState /> : detail.error ? <ErrorState message={detail.error} onRetry={detail.reload} /> : (
				<div className="space-y-3 text-[11px]">
					<div className="flex items-center gap-2"><StatusBadge value={data?.status ?? transfer.status} /><span className="text-[#82909a]">{formatDateTime(data?.createdAt ?? transfer.createdAt)}</span></div>
					<p><span className="font-semibold">From:</span> {data?.sourceBranch?.name ?? transfer.sourceBranch?.name ?? "—"} → <span className="font-semibold">To:</span> {data?.destinationBranch?.name ?? transfer.destinationBranch?.name ?? "—"}</p>
					<DataTable
						empty="No items on this transfer."
						rows={items}
						keyOf={(row, index) => row.id ?? index}
						columns={[
							{ key: "product", label: "Product", render: (row) => row.productName ?? row.product?.name ?? row.productId },
							{ key: "quantity", label: "Qty", align: "right", render: (row) => compact(row.quantity) },
							{ key: "receivedQty", label: "Received", align: "right", render: (row) => compact(row.receivedQty ?? 0) },
						]}
					/>
				</div>
			)}
		</Drawer>
	);
}
