import { useState } from "react";
import { supermarketApi, apiErrorMessage } from "../API/supermarket.js";
import {
	PageHeader, KpiCard, LoadingState, ErrorState, EmptyState, DataTable, Pagination, Modal, Drawer, FormField, inputClass, StatusBadge, SearchInput, buttonPrimary, buttonSecondary, compact, formatDate, formatDateTime, useResource, unwrap, unwrapObject,
} from "./ui.jsx";
const ROW_KEYS = {
	products: ["products", "items"],
	inventory: ["inventory", "items"],
	categories: ["categories", "items"],
	stockCounts: ["stockCounts", "counts", "items"],
	transfers: ["transfers", "items"],
};

const PAGE_LIMIT = 20;

// ---------------------------------------------------------------- Inventory
export function InventoryScreen({ branchId, notify, onNavigate, inventoryView = "stock" }) {
	const view = ["movements", "batches", "valuation"].includes(inventoryView) ? inventoryView : "stock";
	const [search, setSearch] = useState("");
	const [page, setPage] = useState(1);
	const [adjusting, setAdjusting] = useState(null);
	const [opening, setOpening] = useState(false);
	const [ledgerFor, setLedgerFor] = useState(null);

	// Handoff Module 5: inventory filters search, status, isNearExpiry, isBatchTracked; branchId REQUIRED.
	const inventory = useResource(() => {
		if (!branchId || view !== "stock") return Promise.resolve({ data: [] });
		return supermarketApi.inventory({ branchId, page, limit: PAGE_LIMIT, search: search || undefined });
	}, [branchId, page, search, view]);
	const batches = useResource(() => (branchId && view === "batches" ? supermarketApi.batches({ branchId }) : Promise.resolve(null)), [branchId, view]);
	const movements = useResource(() => (branchId && view === "movements" ? supermarketApi.movements({ branchId, page, limit: PAGE_LIMIT }) : Promise.resolve(null)), [branchId, page, view]);
	const valuation = useResource(() => (branchId && view === "valuation" ? supermarketApi.inventoryValuation({ branchId }) : Promise.resolve(null)), [branchId, view]);

	const rows = unwrap(inventory.data, ROW_KEYS.inventory);
	const pageInfo = inventory.data?.pagination ?? inventory.data?.data?.pagination ?? {};
	const totalPages = pageInfo.totalPages ?? Math.max(1, Math.ceil((pageInfo.total ?? rows.length) / PAGE_LIMIT));
	const batchRows = unwrap(batches.data, ["batches", "items"]);
	const movementRows = unwrap(movements.data, ["movements", "items", "ledger"]);
	const valuationObject = unwrapObject(valuation.data, ["valuation", "summary"]);
	const valuationSummary = unwrapObject(valuationObject, ["summary", "totals", "kpis"]);
	const valuationEntries = Object.entries(valuationSummary || {}).filter(([, value]) =>
		value == null || ["string", "number", "boolean"].includes(typeof value),
	);
	const valuationRows = unwrap(valuation.data, ["items", "products", "rows", "valuations"]);
	const reportColumns = (dataRows) => dataRows.length > 0
		? Object.keys(dataRows[0]).filter((key) => dataRows[0][key] == null || ["string", "number", "boolean"].includes(typeof dataRows[0][key])).map((key) => ({
			key,
			label: key.replace(/([A-Z])/g, " $1").replace(/^./, (letter) => letter.toUpperCase()),
			render: (row) => row[key] == null ? "—" : String(row[key]),
		}))
		: [];

	if (view === "movements") {
		return (
			<>
				<PageHeader title="Stock movements" subtitle="A ledger of stock receipts, adjustments and transfers." />
				{!branchId ? <EmptyState title="Branch required" hint="Choose a branch from the selector above to view stock movements." /> : movements.isLoading ? <LoadingState /> : movements.error ? <ErrorState message={movements.error} onRetry={movements.reload} /> : (
					<DataTable
						rows={movementRows}
						columns={[
							{ key: "createdAt", label: "Date", render: (row) => formatDateTime(row.createdAt ?? row.timestamp ?? row.date) },
							{ key: "product", label: "Product", render: (row) => row.productName ?? row.product?.name ?? "—" },
							{ key: "type", label: "Movement", render: (row) => row.movementType ?? row.type ?? row.action ?? "—" },
							{ key: "quantity", label: "Quantity", align: "right", render: (row) => compact(row.quantity ?? row.quantityChange ?? row.delta) },
							{ key: "reason", label: "Reason", render: (row) => row.reason ?? row.notes ?? "—" },
							{ key: "actor", label: "Recorded by", render: (row) => row.userName ?? row.actor?.name ?? "—" },
						]}
						empty="No stock movements found."
					/>
				)}
			</>
		);
	}

	if (view === "batches") {
		return (
			<>
				<PageHeader title="Batches and expiry" subtitle="Track batch quantities and upcoming expiry dates." />
				{!branchId ? <EmptyState title="Branch required" hint="Choose a branch from the selector above to view batch stock." /> : batches.isLoading ? <LoadingState /> : batches.error ? <ErrorState message={batches.error} onRetry={batches.reload} /> : (
					<DataTable
						empty="No batches tracked for this branch."
						rows={batchRows}
						keyOf={(row, index) => row.id ?? row.batchId ?? index}
						columns={[
							{ key: "product", label: "Product", render: (row) => row.productName ?? row.product?.name ?? "—" },
							{ key: "batch", label: "Batch", render: (row) => row.batchNumber ?? row.batchNo ?? "—" },
							{ key: "quantity", label: "Qty", align: "right", render: (row) => compact(row.quantity ?? row.remainingQuantity) },
							{ key: "expiry", label: "Expiry", render: (row) => formatDate(row.expiryDate ?? row.expiresAt) },
							{ key: "state", label: "State", render: (row) => <StatusBadge value={row.state ?? row.status ?? (new Date(row.expiryDate ?? 0) < new Date(Date.now() + 7 * 864e5) ? "NEAR EXPIRY" : "OK")} /> },
						]}
					/>
				)}
			</>
		);
	}

	if (view === "valuation") {
		return (
			<>
				<PageHeader title="Stock valuation" subtitle="Current inventory value and product-level stock costs." />
				{!branchId ? <EmptyState title="Branch required" hint="Choose a branch from the selector above to view stock valuation." /> : valuation.isLoading ? <LoadingState /> : valuation.error ? <ErrorState message={valuation.error} onRetry={valuation.reload} /> : (
					<div className="space-y-3">
						{valuationEntries.length > 0 && <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{valuationEntries.map(([key, value]) => <KpiCard key={key} label={key.replace(/([A-Z])/g, " $1")} value={value == null ? "—" : String(value)} />)}</div>}
						{valuationRows.length > 0 ? <DataTable rows={valuationRows} columns={reportColumns(valuationRows)} empty="No valuation rows found." /> : valuationEntries.length === 0 && <EmptyState title="No stock valuation data available." />}
					</div>
				)}
			</>
		);
	}

	return (
		<>
			<PageHeader
				title="Inventory"
				subtitle={branchId ? "Stock levels for the selected branch." : "Select a branch to view stock — inventory is branch-specific."}
				actions={
					<>
						<button type="button" className={buttonSecondary} onClick={() => setOpening(true)} disabled={!branchId}>Opening stock</button>
						<button type="button" className={buttonSecondary} onClick={() => onNavigate("/inventory/counts")}>Stock counts</button>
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
									{ key: "stock", label: "On hand", align: "right", render: (row) => `${compact(row.currentStock ?? row.stockOnHand ?? row.quantity ?? row.onHand)} ${row.unit ?? ""}` },
									{ key: "reorder", label: "Reorder level", align: "right", render: (row) => compact(row.reorderThreshold ?? row.reorderLevel ?? row.reorderPoint) },
									{ key: "state", label: "Stock state", render: (row) => <StatusBadge value={row.stockStatus ?? (Number(row.currentStock ?? row.stockOnHand ?? row.quantity ?? 0) <= Number(row.reorderThreshold ?? row.reorderLevel ?? row.reorderPoint ?? 0) ? "LOW_STOCK" : "IN_STOCK")} /> },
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
	const [productSearch, setProductSearch] = useState("");
	const products = useResource(() => supermarketApi.products({ page: 1, limit: 100, status: "ACTIVE", branchId, search: productSearch || undefined }), [branchId, productSearch]);
	const productRows = unwrap(products.data, ["products", "items"]);

	const submit = async (event) => {
		event.preventDefault();
		setError("");
		if (!lines.length || lines.some((line) => !line.productId || !line.quantity || Number(line.quantity) <= 0)) {
			setError("Choose a product and enter a quantity greater than zero for every line.");
			return;
		}
		setBusy(true);
		try {
			const items = lines.map((line) => ({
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
				<button type="button" className={buttonSecondary} onClick={() => setLines((current) => [...current, { productId: "", quantity: "", unitCost: "", batchNumber: "", expiryDate: "" }])}>Add line</button>
				<button type="submit" form="opening-form" disabled={busy} className={buttonPrimary}>{busy ? "Saving…" : "Save"}</button>
			</>
		}>
			<form id="opening-form" onSubmit={submit} className="space-y-3">
				{error && <p role="alert" className="rounded-[7px] bg-[#fff1ef] px-3 py-2 text-[10px] text-[#a33a32]">{error}</p>}
				{products.error && <p role="alert" className="text-[10px] text-[#a33a32]">Could not load products. <button type="button" className="underline" onClick={products.reload}>Retry</button></p>}
				<SearchInput value={productSearch} onChange={setProductSearch} placeholder="Search products" className="w-full" />
				{lines.map((line, index) => (
					<div key={index} className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr_auto] items-end gap-2">
						<FormField label="Product" required>
							<select required className={inputClass} value={line.productId} disabled={products.isLoading || Boolean(products.error)} onChange={(event) => setLines((current) => current.map((entry, i) => i === index ? { ...entry, productId: event.target.value } : entry))}>
								<option value="">{products.isLoading ? "Loading products…" : productRows.length ? "Select product" : "No products available"}</option>
								{productRows.map((product) => {
									const id = product.id ?? product._id;
									return <option key={id} value={id}>{product.name ?? product.productName}{product.sku ? ` · ${product.sku}` : ""}</option>;
								})}
							</select>
						</FormField>
						<FormField label="Qty" required><input required type="number" min="0.01" step="0.01" className={inputClass} value={line.quantity} onChange={(event) => setLines((current) => current.map((entry, i) => i === index ? { ...entry, quantity: event.target.value } : entry))} /></FormField>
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
