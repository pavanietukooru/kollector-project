import { useState } from "react";
import { supermarketApi, apiErrorMessage } from "../API/supermarket.js";
import {
	PageHeader, LoadingState, ErrorState, EmptyState, DataTable, Pagination, Modal, Drawer, ConfirmDialog, FormField, inputClass, StatusBadge, SearchInput, buttonPrimary, buttonSecondary, buttonDanger, compact, formatDate, formatDateTime, useResource, unwrap, unwrapObject,
} from "./ui.jsx";
const ROW_KEYS = {
	products: ["products", "items"],
	inventory: ["inventory", "items"],
	categories: ["categories", "items"],
	stockCounts: ["stockCounts", "counts", "items"],
	transfers: ["transfers", "items"],
};
// ---------------------------------------------------------------- Stock counts
export function StockCountsScreen({ branchId, notify }) {
	const [dialog, setDialog] = useState(null); // null | "new" | count
	const [posting, setPosting] = useState(null);
	const [cancelling, setCancelling] = useState(null);
	const [status, setStatus] = useState("");
	const [page, setPage] = useState(1);

	const counts = useResource(() => (branchId ? supermarketApi.stockCounts({ branchId, page, limit: 20, status: status || undefined }) : Promise.resolve({ data: [] })), [branchId, page, status]);
	const rows = unwrap(counts.data, ROW_KEYS.stockCounts);
	const pageInfo = counts.data?.pagination ?? counts.data?.data?.pagination ?? {};
	const totalPages = pageInfo.totalPages ?? Math.max(1, Math.ceil((pageInfo.total ?? rows.length) / 20));

	return (
		<>
			<PageHeader title="Stock counts" subtitle="Cycle counting with variance review before posting." actions={<button type="button" className={buttonPrimary} onClick={() => setDialog("new")} disabled={!branchId}>+ Start count</button>} />
			{branchId && <div className="mb-3 flex flex-wrap gap-2">
				<select aria-label="Status filter" className={`${inputClass} w-48`} value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
					<option value="">All status</option>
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
						{ key: "reference", label: "Count", render: (row) => <span className="font-semibold">{row.reference ?? row.countNumber ?? row.id ?? row.countId}</span> },
						{ key: "status", label: "Status", render: (row) => <StatusBadge value={row.status} /> },
						{ key: "items", label: "Items", align: "right", render: (row) => compact(row.itemCount ?? row.items?.length) },
						{ key: "createdAt", label: "Started", render: (row) => formatDateTime(row.createdAt ?? row.startedAt) },
						{ key: "actions", label: "Actions", align: "right", render: (row) => <CountActions count={row} counts={counts} notify={notify} setDialog={setDialog} setPosting={setPosting} setCancelling={setCancelling} /> },
					]}
				/>
			)}
			{branchId && !counts.isLoading && !counts.error && rows.length > 0 && <Pagination page={page} totalPages={totalPages} onChange={setPage} />}

			{dialog === "new" && <StartCountModal branchId={branchId} onClose={() => setDialog(null)} onSaved={(message) => { setDialog(null); notify(message); counts.reload(); }} />}
			{dialog && dialog !== "new" && <CountDetailDrawer count={dialog} onClose={() => setDialog(null)} notify={notify} />}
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
	const id = count.id ?? count._id ?? count.countId;
	// Updated handoff Module 6 lifecycle: DRAFT → start → IN_PROGRESS → submit-review → approve.
	const status = String(count.status).toUpperCase();
	const [busy, setBusy] = useState(false);
	return (
		<span className="flex justify-end gap-1.5">
			<button type="button" className={buttonSecondary} onClick={() => setDialog(count)}>Open</button>
			{status === "DRAFT" && <button type="button" disabled={busy} className={buttonPrimary} onClick={async () => {
				setBusy(true);
				try { await supermarketApi.startCounting(id); notify("Counting started. The inventory snapshot is ready."); counts.reload(); }
				catch (error) { notify(apiErrorMessage(error, "Could not start counting."), true); }
				finally { setBusy(false); }
			}}>{busy ? "Starting…" : "Start counting"}</button>}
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
	const categories = useResource(() => supermarketApi.categories(), []);
	const categoryRows = unwrap(categories.data, ["categories", "items"]);
	const [form, setForm] = useState({ scope: "ALL_ITEMS", isBlind: false, notes: "" });
	const [selectedCategories, setSelectedCategories] = useState([]);
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	const submit = async (event) => {
		event.preventDefault();
		setError("");
		if (form.scope === "CHOSEN_ITEMS" && selectedCategories.length === 0) {
			setError("Select at least one category for a partial count.");
			return;
		}
		setBusy(true);
		try {
			await supermarketApi.startStockCount({
				branchId,
				scope: form.scope,
				categoryIds: form.scope === "CHOSEN_ITEMS" ? selectedCategories : undefined,
				isBlind: form.isBlind,
				notes: form.notes || undefined,
			});
			onSaved("Stock count created. Use Start counting in the list to take the inventory snapshot.");
		} catch (submitError) { setError(apiErrorMessage(submitError, "Could not start the count.")); }
		finally { setBusy(false); }
	};

	return (
		<Modal title="Create stock count" onClose={onClose} footer={
			<>
				<button type="button" className={buttonSecondary} onClick={onClose}>Cancel</button>
				<button type="submit" form="count-form" disabled={busy} className={buttonPrimary}>{busy ? "Creating…" : "Create count"}</button>
			</>
		}>
			<form id="count-form" onSubmit={submit} className="space-y-3">
				{error && <p role="alert" className="rounded-[7px] bg-[#fff1ef] px-3 py-2 text-[10px] text-[#a33a32]">{error}</p>}
				<FormField label="Count type" required>
					<select required className={inputClass} value={form.scope} onChange={(event) => setForm({ ...form, scope: event.target.value })}>
						<option value="ALL_ITEMS">Full count (all categories)</option>
						<option value="CHOSEN_ITEMS">Partial count (selected categories)</option>
					</select>
				</FormField>
				{form.scope === "CHOSEN_ITEMS" && (
					<fieldset><legend className="text-[10px] font-semibold">Categories to count</legend>
						<div className="mt-1.5 max-h-32 space-y-1 overflow-y-auto rounded-[7px] border border-[#eef1f3] p-2">
							{categories.isLoading ? <p className="text-[10px] text-[#82909a]">Loading categories…</p> : categories.error ? <p role="alert" className="text-[10px] text-[#a33a32]">Could not load categories. <button type="button" className="underline" onClick={categories.reload}>Retry</button></p> : categoryRows.length === 0 ? <p className="text-[10px] text-[#82909a]">No categories available.</p> : categoryRows.map((category) => (
								<label key={category.id ?? category._id} className="flex items-center gap-2 text-[10px]">
									<input type="checkbox" checked={selectedCategories.includes(category.id ?? category._id)} onChange={(event) => setSelectedCategories((current) => event.target.checked ? [...current, category.id ?? category._id] : current.filter((entry) => entry !== (category.id ?? category._id)))} className="h-4 w-4 accent-[#079b78]" />
									{category.name}
								</label>
							))}
						</div>
					</fieldset>
				)}
				<label className="flex items-start gap-2 text-[11px] text-[#425362]">
					<input type="checkbox" checked={form.isBlind} onChange={(event) => setForm({ ...form, isBlind: event.target.checked })} className="mt-0.5 h-4 w-4 accent-[#079b78]" />
					<span><strong className="text-[#17212b]">Blind count</strong><br />Hide the system quantity while entering counted stock.</span>
				</label>
				<FormField label="Notes"><textarea rows={2} className={inputClass} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></FormField>
			</form>
		</Modal>
	);
}

function CountDetailDrawer({ count, onClose, notify }) {
	const countId = count.id ?? count._id ?? count.countId;
	const detail = useResource(() => supermarketApi.stockCount(countId), [countId]);
	const [productSearch, setProductSearch] = useState("");
	const products = useResource(() => supermarketApi.products({ page: 1, limit: 100, status: "ACTIVE", search: productSearch || undefined }), [productSearch]);
	const data = unwrapObject(detail.data, ["count", "stockCount"]);
	// Handoff: PUT .../items takes { items: [{ productId, countedQuantity, batchNumber }] }.
	const [form, setForm] = useState({ productId: "", countedQuantity: "", batchNumber: "", reason: "" });
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	const items = unwrap(detail.data, ["items", "countItems"]);
	const productRows = unwrap(products.data, ["products", "items"]);
	const countStatus = String(data?.status ?? count.status ?? "").toUpperCase();
	const isBlind = Boolean(data?.isBlind ?? count.isBlind);

	const addItem = async (event) => {
		event.preventDefault();
		setError("");
		setBusy(true);
		try {
			await supermarketApi.addStockCountItems(countId, {
				items: [{ productId: form.productId, countedQuantity: Number(form.countedQuantity), batchNumber: form.batchNumber || undefined, reason: form.reason || undefined }],
			});
			setForm({ productId: "", countedQuantity: "", batchNumber: "", reason: "" });
			notify("Item recorded.");
			detail.reload();
		} catch (submitError) { setError(apiErrorMessage(submitError, "Could not record the item.")); }
		finally { setBusy(false); }
	};

	return (
		<Drawer title={`Stock count — ${count.reference ?? count.name ?? countId}`} onClose={onClose}>
			{detail.isLoading ? <LoadingState /> : detail.error ? <ErrorState message={detail.error} onRetry={detail.reload} /> : (
				<div className="space-y-4">
					<StatusBadge value={countStatus} />
					{countStatus === "DRAFT" && <p className="rounded-[7px] bg-[#f4f7f9] px-3 py-2 text-[11px] text-[#425362]">Start counting from the count list to take the inventory snapshot before entering quantities.</p>}
					{countStatus === "IN_PROGRESS" && <form onSubmit={addItem} className="grid grid-cols-[2fr_1fr_1fr_1fr_auto] items-end gap-2 rounded-[10px] border border-[#dce4e9] p-3">
						<SearchInput value={productSearch} onChange={setProductSearch} placeholder="Search products" className="col-span-full w-full" />
						<FormField label="Product" required>
							<select required className={inputClass} value={form.productId} disabled={products.isLoading || Boolean(products.error)} onChange={(event) => setForm({ ...form, productId: event.target.value })}>
								<option value="">{products.isLoading ? "Loading products…" : productRows.length ? "Select product" : "No products available"}</option>
								{productRows.map((product) => {
									const id = product.id ?? product._id;
									return <option key={id} value={id}>{product.name ?? product.productName}{product.sku ? ` · ${product.sku}` : ""}</option>;
								})}
							</select>
						</FormField>
						<FormField label="Counted qty" required><input required type="number" min="0" step="0.01" className={inputClass} value={form.countedQuantity} onChange={(event) => setForm({ ...form, countedQuantity: event.target.value })} /></FormField>
						<FormField label="Batch"><input className={inputClass} value={form.batchNumber} onChange={(event) => setForm({ ...form, batchNumber: event.target.value })} /></FormField>
						<FormField label="Reason"><input className={inputClass} value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })} /></FormField>
						<button type="submit" disabled={busy || products.isLoading || Boolean(products.error)} className={buttonPrimary}>{busy ? "Saving…" : "Add"}</button>
						{error && <p role="alert" className="col-span-full text-[10px] text-[#a33a32]">{error}</p>}
						{products.error && <p role="alert" className="col-span-full text-[10px] text-[#a33a32]">Could not load products. <button type="button" className="underline" onClick={products.reload}>Retry</button></p>}
					</form>}
					<DataTable
						empty="No items counted yet."
						rows={items}
						keyOf={(row, index) => row.id ?? index}
						columns={[
							{ key: "product", label: "Product", render: (row) => row.productName ?? row.product?.name ?? row.productId },
							{ key: "countedQty", label: "Counted", align: "right", render: (row) => compact(row.countedQuantity ?? row.countedQty) },
							...((!isBlind || !["DRAFT", "IN_PROGRESS"].includes(countStatus)) ? [
								{ key: "systemQty", label: "System", align: "right", render: (row) => compact(row.systemQuantity ?? row.systemQty) },
								{ key: "variance", label: "Variance", align: "right", render: (row) => { const v = Number(row.countedQuantity ?? row.countedQty ?? 0) - Number(row.systemQuantity ?? row.systemQty ?? 0); return <span className={v < 0 ? "font-bold text-[#a33a32]" : v > 0 ? "font-bold text-[#067f64]" : ""}>{v > 0 ? "+" : ""}{v}</span>; } },
							] : []),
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
					<option value="">All status</option>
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
