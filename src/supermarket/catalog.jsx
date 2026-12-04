import { useState } from "react";
import { supermarketApi, apiErrorMessage } from "../API/supermarket.js";
import {
	PageHeader, LoadingState, ErrorState, EmptyState, DataTable, Pagination, Modal, Drawer, ConfirmDialog, FormField, inputClass, StatusBadge, SearchInput, buttonPrimary, buttonSecondary, buttonDanger, money, compact, useResource, unwrap, unwrapObject,
} from "./ui.jsx";
const ROW_KEYS = {
	products: ["products", "items"],
	inventory: ["inventory", "items"],
	categories: ["categories", "items"],
	stockCounts: ["stockCounts", "counts", "items"],
	transfers: ["transfers", "items"],
};

// ---------------------------------------------------------------- Products
export function ProductsScreen({ branchId, notify, route, onNavigate }) {
	const [search, setSearch] = useState("");
	const [category, setCategory] = useState("");
	const [status, setStatus] = useState("");
	const [brand, setBrand] = useState("");
	const [perishable, setPerishable] = useState("");
	const [page, setPage] = useState(1);
	const [editing, setEditing] = useState(() => route === "/products/new" ? "new" : null); // null | "new" | product object
	const [detailFor, setDetailFor] = useState(() => {
		const productId = route?.match(/^\/products\/([^/]+)$/)?.[1];
		return productId ? { id: productId } : null;
	});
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
					<option value="">All status</option>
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
							{ key: "name", label: "Product", render: (row) => <button type="button" className="font-semibold text-left underline decoration-transparent hover:decoration-current" onClick={() => onNavigate?.(`/products/${encodeURIComponent(row.id ?? row._id)}`)}>{row.name ?? row.productName}</button> },
							{ key: "sku", label: "Product code", render: (row) => row.productCode ?? row.sku ?? row.code ?? "—" },
							{ key: "category", label: "Category", render: (row) => row.category?.name ?? row.categoryName ?? "—" },
							{ key: "price", label: "Price", align: "right", render: (row) => money(row.basePrice ?? row.price ?? row.sellingPrice ?? row.mrp) },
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
			{editing && <ProductForm product={editing === "new" ? null : editing} onClose={() => setEditing(null)} onNavigate={onNavigate} onSaved={(message) => { setEditing(null); notify(message); products.reload(); }} />}
			{detailFor && <ProductDetailDrawer product={detailFor} onClose={() => { setDetailFor(null); onNavigate("/products"); }} onEdit={(product) => { setDetailFor(null); setEditing(product); }} />}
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
	const [form, setForm] = useState({
		name: product?.name ?? "",
		brandName: product?.brandName ?? product?.brand ?? "",
		categoryId: String(product?.categoryId ?? product?.category?.id ?? ""),
		barcodeType: String(product?.barcodeType ?? product?.barcodeTypeCode ?? product?.barcodeType?.code ?? ""),
		barcodeValue: product?.barcodeValue ?? product?.barcode ?? "",
		unit: String(product?.unitId ?? product?.unit?.id ?? product?.unit?.code ?? ""),
		taxRuleId: String(product?.taxRuleId ?? product?.taxRule?.id ?? product?.taxClass?.id ?? ""),
		hsnCode: product?.hsnCode ?? "",
		mrp: product?.mrp ?? "",
		trackBatchesAndExpiry: Boolean(product?.trackBatchesAndExpiry),
	});
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	const categories = useResource(() => supermarketApi.categories(), []);
	const units = useResource(() => supermarketApi.productUnits(), []);
	const barcodeTypes = useResource(() => supermarketApi.productBarcodeTypes(), []);
	const taxClasses = useResource(() => supermarketApi.productTaxClasses().catch(() => supermarketApi.taxClasses()), []);
	const unitRows = unwrap(units.data, ["units", "items"])
		.map((unit) => ({
			...unit,
			id: String(unit.id ?? unit._id ?? unit.unitId ?? unit.code ?? ""),
		}))
		.filter((unit) => unit.id && unit.isActive !== false && String(unit.status ?? "ACTIVE").toUpperCase() === "ACTIVE");
	const barcodeTypeRows = unwrap(barcodeTypes.data, ["barcodeTypes", "types", "items"])
		.map((type) => ({
			...type,
			id: String(type.id ?? type._id ?? type.barcodeTypeId ?? type.code ?? ""),
		}))
		.filter((type) => type.id && type.isActive !== false && String(type.status ?? "ACTIVE").toUpperCase() === "ACTIVE");
	const taxRules = unwrap(taxClasses.data, ["rules", "taxRules", "classes", "taxClasses", "items"])
		.map((rule) => ({
			...rule,
			id: String(rule.taxRuleId ?? rule.id ?? rule._id ?? rule.taxClassId ?? rule.code ?? ""),
			rate: Number(rule.ratePct ?? rule.rate ?? rule.taxRate),
		}))
		.filter((rule) => Boolean(rule.id));

	const submit = async (event) => {
		event.preventDefault();
		setError("");
		if (units.isLoading) {
			setError("Units are still loading. Please wait and try again.");
			return;
		}
		if (units.error) {
			setError(`Could not load units: ${units.error}. Retry the unit list, then try again.`);
			return;
		}
		const selectedUnit = unitRows.find((unit) => unit.id === form.unit);
		if (!selectedUnit) {
			setError("Select an active unit from the Sold by list.");
			return;
		}
		if (taxClasses.isLoading) {
			setError("Tax rules are still loading. Please wait and try again.");
			return;
		}
		const selectedTaxRule = taxRules.find((rule) => rule.id === form.taxRuleId);
		const selectedBarcodeType = barcodeTypeRows.find((type) => type.id === form.barcodeType);
		if (form.barcodeValue.trim() && !selectedBarcodeType) {
			setError(barcodeTypes.error
				? `Could not load barcode types: ${barcodeTypes.error}. Retry the barcode type list, then try again.`
				: "Select a barcode type when entering a barcode.");
			return;
		}
		setBusy(true);
		const body = {
			name: form.name.trim(),
			brandName: form.brandName.trim() || null,
			unitId: selectedUnit.id,
			categoryId: form.categoryId || null,
			barcodeType: form.barcodeValue.trim() ? (selectedBarcodeType?.code ?? selectedBarcodeType?.id) : undefined,
			barcodeValue: form.barcodeValue.trim() || undefined,
			taxRuleId: selectedTaxRule?.code ?? selectedTaxRule?.id ?? (form.taxRuleId || undefined),
			hsnCode: form.hsnCode.trim() || undefined,
			mrp: form.mrp === "" ? null : Number(form.mrp),
			trackBatchesAndExpiry: form.trackBatchesAndExpiry,
		};
		try {
			if (product) {
				await supermarketApi.updateProduct(product.id ?? product._id, body);
			}
			else await supermarketApi.createProduct(body);
			onSaved(product ? "Product updated." : "Product created.");
		} catch (submitError) {
			const message = apiErrorMessage(submitError, "Could not save the product.");
			setError(/unit of measure.*not found|unit.*inactive/i.test(message)
				? `${message} Use an active unit ID configured by your backend administrator.`
				: message);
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
				{product && <FormField label="Product code"><input readOnly className={`${inputClass} bg-[#f4f7f9]`} value={product.sku ?? product.productCode ?? product.code ?? "Generated by system"} /></FormField>}
				<div className="grid grid-cols-2 gap-3">
					<FormField label="Sold by / Unit" required>
						<select required className={inputClass} value={form.unit} disabled={units.isLoading || Boolean(units.error) || unitRows.length === 0} onChange={(event) => { setForm({ ...form, unit: event.target.value }); setError(""); }}>
							<option value="">{units.isLoading ? "Loading units…" : unitRows.length ? "Select unit" : "No active units available"}</option>
							{unitRows.map((unit) => <option key={unit.id} value={unit.id}>{unit.name ?? unit.label ?? unit.code ?? unit.id}</option>)}
						</select>
						{units.error && <div role="alert" className="mt-1 flex items-center gap-2 text-[9px] text-[#a33a32]"><span>Could not load units: {units.error}</span><button type="button" className="underline" onClick={units.reload}>Retry</button></div>}
					</FormField>
					<FormField label="Brand"><input className={inputClass} value={form.brandName} onChange={(event) => setForm({ ...form, brandName: event.target.value })} /></FormField>
				</div>
				<FormField label="Category">
					<select className={inputClass} value={form.categoryId} onChange={(event) => setForm({ ...form, categoryId: event.target.value })}>
						<option value="">No category</option>
						{unwrap(categories.data, ROW_KEYS.categories).map((entry) => <option key={entry.id ?? entry._id} value={entry.id ?? entry._id}>{entry.name}</option>)}
					</select>
					{categories.error && <div role="alert" className="mt-1 flex items-center gap-2 text-[9px] text-[#a33a32]"><span>Could not load categories: {categories.error}</span><button type="button" className="underline" onClick={categories.reload}>Retry</button></div>}
				</FormField>
				<div className="grid grid-cols-2 gap-3">
					<FormField label="Barcode type">
						<select className={inputClass} value={form.barcodeType} disabled={barcodeTypes.isLoading || Boolean(barcodeTypes.error) || barcodeTypeRows.length === 0} onChange={(event) => { setForm({ ...form, barcodeType: event.target.value }); setError(""); }}>
							<option value="">{barcodeTypes.isLoading ? "Loading barcode types…" : barcodeTypeRows.length ? "Select barcode type" : "No barcode types available"}</option>
							{barcodeTypeRows.map((type) => <option key={type.id} value={type.id}>{type.name ?? type.label ?? type.code ?? type.id}</option>)}
						</select>
						{barcodeTypes.error && <div role="alert" className="mt-1 flex items-center gap-2 text-[9px] text-[#a33a32]"><span>Could not load barcode types: {barcodeTypes.error}</span><button type="button" className="underline" onClick={barcodeTypes.reload}>Retry</button></div>}
					</FormField>
					<FormField label="Barcode value"><input className={inputClass} value={form.barcodeValue} onChange={(event) => setForm({ ...form, barcodeValue: event.target.value })} /></FormField>
				</div>
				<FormField label="Tax rule">
					<select className={inputClass} value={form.taxRuleId} onChange={(event) => { setForm({ ...form, taxRuleId: event.target.value }); setError(""); }} disabled={taxClasses.isLoading}>
						<option value="">{taxClasses.isLoading ? "Loading tax rules…" : "Use default tax rule"}</option>
						{taxRules.map((rule) => <option key={rule.id} value={rule.id}>{rule.name ?? rule.label ?? rule.code ?? "Tax rule"}{Number.isFinite(rule.rate) ? ` · ${rule.rate}%` : ""}</option>)}
					</select>
					{taxClasses.error && (
						<div role="alert" className="mt-1 flex items-center gap-2 text-[9px] text-[#a33a32]">
							<span>Could not load tax rules: {taxClasses.error}</span>
							<button type="button" className="underline" onClick={taxClasses.reload}>Retry</button>
						</div>
					)}
				</FormField>
				<div className="grid grid-cols-2 gap-3">
					<FormField label="HSN code"><input className={inputClass} value={form.hsnCode} onChange={(event) => setForm({ ...form, hsnCode: event.target.value })} /></FormField>
					<FormField label="MRP ₹"><input type="number" min="0" step="0.01" className={inputClass} value={form.mrp} onChange={(event) => setForm({ ...form, mrp: event.target.value })} /></FormField>
				</div>
				<label className="flex items-center gap-2 text-[11px] text-[#425362]">
					<input type="checkbox" checked={form.trackBatchesAndExpiry} onChange={(event) => setForm({ ...form, trackBatchesAndExpiry: event.target.checked })} className="h-4 w-4 accent-[#079b78]" />
					Track batches and expiry
				</label>
			</form>
		</Modal>
	);
}

function ProductDetailDrawer({ product, onClose, onEdit }) {
	const id = product.id ?? product._id;
	const detail = useResource(() => supermarketApi.product(id), [id]);
	const branches = useResource(() => supermarketApi.branches({ page: 1, limit: 100 }), [id]);
	const [editingPrices, setEditingPrices] = useState(false);
	const data = unwrapObject(detail.data, ["product", "item"]);
	const branchPrices = Array.isArray(data.branchPrices) ? data.branchPrices : [];
	const branchRows = unwrap(branches.data, ["branches", "items"]);
	return (
		<Drawer title={data.name ?? data.productName ?? "Product details"} onClose={onClose}>
			{detail.isLoading ? <LoadingState /> : detail.error ? <ErrorState message={detail.error} onRetry={detail.reload} /> : (
				<div className="space-y-4 text-[11px]">
					<div className="grid grid-cols-2 gap-3 rounded-[9px] border border-[#dce4e9] bg-white p-3">
						<p><span className="block text-[9px] text-[#62717c]">Product code</span><strong>{data.productCode ?? data.sku ?? data.code ?? "—"}</strong></p>
						<p><span className="block text-[9px] text-[#62717c]">Barcode</span><strong>{data.barcode ?? "—"}</strong></p>
						<p><span className="block text-[9px] text-[#62717c]">Category</span><strong>{data.category?.name ?? data.categoryName ?? "—"}</strong></p>
						<p><span className="block text-[9px] text-[#62717c]">Status</span><StatusBadge value={data.status} /></p>
						<p><span className="block text-[9px] text-[#62717c]">Purchase price</span><strong>{money(data.purchasePrice)}</strong></p>
						<p><span className="block text-[9px] text-[#62717c]">Selling price</span><strong>{money(data.sellingPrice ?? data.price)}</strong></p>
						<p><span className="block text-[9px] text-[#62717c]">MRP</span><strong>{money(data.mrp)}</strong></p>
						<p><span className="block text-[9px] text-[#62717c]">Unit</span><strong>{data.unitName ?? data.unit?.name ?? data.unitId ?? "—"}</strong></p>
					</div>
					<div>
						<div className="mb-2 flex items-center justify-between gap-2">
							<h2 className="text-[12px] font-bold">Branch prices</h2>
							<div className="flex gap-1.5">
								<button type="button" className={buttonSecondary} onClick={() => setEditingPrices(true)}>Branch prices</button>
								<button type="button" className={buttonSecondary} onClick={() => onEdit(data)}>Edit product</button>
							</div>
						</div>
						<DataTable
							empty="No branch-specific prices are configured."
							rows={branchPrices}
							columns={[
								{ key: "branch", label: "Branch", render: (row) => row.branchName ?? row.branch?.name ?? "—" },
								{ key: "price", label: "Price", align: "right", render: (row) => money(row.price ?? row.sellingPrice) },
								{ key: "specialPrice", label: "Special price", align: "right", render: (row) => row.specialPrice == null ? "—" : money(row.specialPrice) },
								{ key: "status", label: "Status", render: (row) => <StatusBadge value={row.isActive === false ? "INACTIVE" : "ACTIVE"} /> },
							]}
						/>
					</div>
				</div>
			)}
			{editingPrices && !branches.isLoading && !branches.error && (
				<ProductBranchPricesEditor
					productId={id}
					product={data}
					branches={branchRows}
					prices={branchPrices}
					onClose={() => setEditingPrices(false)}
					onSaved={() => { setEditingPrices(false); detail.reload(); }}
				/>
			)}
			{editingPrices && branches.error && <p role="alert" className="mt-3 text-[10px] text-[#a33a32]">Could not load branches: {branches.error}</p>}
		</Drawer>
	);
}

function ProductBranchPricesEditor({ productId, product, branches, prices, onClose, onSaved }) {
	const [draft, setDraft] = useState(() => branches.map((branch) => {
		const branchId = branch.id ?? branch._id;
		const existing = prices.find((price) => (price.branchId ?? price.branch?.id) === branchId);
		return {
			branchId,
			branchName: branch.name ?? branch.branchName,
			price: String(existing?.price ?? product.sellingPrice ?? product.price ?? ""),
			specialPrice: String(existing?.specialPrice ?? ""),
			isActive: existing?.isActive !== false,
		};
	}));
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	const update = (branchId, key, value) => setDraft((current) => current.map((entry) => entry.branchId === branchId ? { ...entry, [key]: value } : entry));
	const save = async (event) => {
		event.preventDefault();
		setError("");
		setBusy(true);
		try {
			await supermarketApi.setBranchPrices(productId, {
				branchPrices: draft.map((entry) => ({
					branchId: entry.branchId,
					price: Number(entry.price),
					specialPrice: entry.specialPrice === "" ? undefined : Number(entry.specialPrice),
					isActive: entry.isActive,
				})),
			});
			onSaved();
		} catch (saveError) {
			setError(apiErrorMessage(saveError, "Could not save branch prices."));
		} finally {
			setBusy(false);
		}
	};
	return (
		<Modal title="Branch prices" onClose={onClose} wide footer={
			<>
				<button type="button" className={buttonSecondary} onClick={onClose}>Cancel</button>
				<button type="submit" form="branch-prices-form" disabled={busy || draft.length === 0} className={buttonPrimary}>{busy ? "Saving…" : "Save prices"}</button>
			</>
		}>
			{error && <p role="alert" className="rounded-[7px] bg-[#fff1ef] px-3 py-2 text-[10px] text-[#a33a32]">{error}</p>}
			{draft.length === 0 ? <EmptyState title="No branches available to price this product." /> : (
				<form id="branch-prices-form" onSubmit={save} className="space-y-3">
					{draft.map((entry) => (
						<div key={entry.branchId} className="grid grid-cols-[1.4fr_1fr_1fr_auto] items-end gap-2">
							<p className="pb-2 text-[10px] font-semibold">{entry.branchName}</p>
							<FormField label="Price ₹" required><input required type="number" min="0" step="0.01" className={inputClass} value={entry.price} onChange={(event) => update(entry.branchId, "price", event.target.value)} /></FormField>
							<FormField label="Special price ₹"><input type="number" min="0" step="0.01" className={inputClass} value={entry.specialPrice} onChange={(event) => update(entry.branchId, "specialPrice", event.target.value)} /></FormField>
							<label className="flex h-9 items-center gap-1.5 text-[9px]"><input type="checkbox" checked={entry.isActive} onChange={(event) => update(entry.branchId, "isActive", event.target.checked)} />Active</label>
						</div>
					))}
				</form>
			)}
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
		const name = form.name.trim();
		if (!name) {
			setError("Category name is required.");
			return;
		}
		setBusy(true);
		const body = { ...form, name, parentId: form.parentId || null };
		try {
			if (category) await supermarketApi.updateCategory(category.id ?? category._id, body);
			else await supermarketApi.createCategory(body);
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
