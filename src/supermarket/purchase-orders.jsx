import { useState } from "react";
import { supermarketApi, apiErrorMessage } from "../API/supermarket.js";
import {
	PageHeader, LoadingState, ErrorState, EmptyState, DataTable, Pagination, Modal, Drawer, FormField, inputClass, StatusBadge, buttonPrimary, buttonSecondary, money, compact, formatDate, useResource, unwrap, unwrapObject,
} from "./ui.jsx";
// ---------------------------------------------------------------- Purchase orders
export function PurchaseOrdersScreen({ notify, branchId, route }) {
	const [page, setPage] = useState(1);
	const [creating, setCreating] = useState(() => route === "/purchases/orders/new");
	const [detailFor, setDetailFor] = useState(null);
	const [receiving, setReceiving] = useState(null);
	const [status, setStatus] = useState("");

	const orders = useResource(() => supermarketApi.purchaseOrders({ page, limit: 20, status: status || undefined, branchId: branchId || undefined }), [page, status, branchId]);
	const rows = unwrap(orders.data, ["orders", "purchaseOrders", "items"]);
	const pageInfo = unwrapObject(orders.data, ["pagination", "pageInfo"]) || {};
	const totalPages = pageInfo.totalPages ?? Math.max(1, Math.ceil((pageInfo.total ?? rows.length) / 20));

	return (
		<>
			<PageHeader title="Purchase orders" subtitle="Raise, approve and receive replenishment orders." actions={<button type="button" className={buttonPrimary} onClick={() => setCreating(true)}>+ New purchase order</button>} />
			<div className="mb-3">
				<select aria-label="Status filter" className={`${inputClass} w-44`} value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
					<option value="">All status</option>
					<option value="DRAFT">Draft</option>
					<option value="SUBMITTED">Submitted</option>
					<option value="APPROVED">Approved</option>
					<option value="PARTIALLY_RECEIVED">Partially received</option>
					<option value="RECEIVED">Received</option>
					<option value="CLOSED">Closed</option>
					<option value="CANCELLED">Cancelled</option>
				</select>
			</div>
			{orders.isLoading ? <LoadingState /> : orders.error ? <ErrorState message={orders.error} onRetry={orders.reload} /> : (
				<>
					<DataTable
						rows={rows}
						keyOf={(row) => row.id ?? row._id}
						columns={[
							{ key: "number", label: "PO", render: (row) => <span className="font-semibold">{row.poNumber ?? row.orderNumber ?? row.reference ?? row.id}</span> },
							{ key: "supplier", label: "Supplier", render: (row) => row.supplier?.name ?? row.supplierName ?? "—" },
							{ key: "total", label: "Total", align: "right", render: (row) => money(row.totalAmount ?? row.grandTotal ?? row.total) },
							{ key: "status", label: "Status", render: (row) => <StatusBadge value={row.status} /> },
							{ key: "createdAt", label: "Created", render: (row) => formatDate(row.createdAt ?? row.orderDate) },
							{
								key: "actions", label: "Actions", align: "right", render: (row) => {
									const status = String(row.status).toUpperCase();
									return (
										<span className="flex justify-end gap-1.5">
											<button type="button" className={buttonSecondary} onClick={() => setDetailFor(row)}>Detail</button>
											{status === "SUBMITTED" && <button type="button" className={buttonPrimary} onClick={async () => {
												try { await supermarketApi.approvePurchaseOrder(row.id ?? row._id); notify("Purchase order approved."); orders.reload(); }
												catch (error) { notify(apiErrorMessage(error, "Could not approve the purchase order."), true); }
											}}>Approve</button>}
											{status === "APPROVED" && <button type="button" className={buttonPrimary} onClick={() => setReceiving(row)}>Receive</button>}
											{status === "RECEIVED" && <button type="button" className={buttonSecondary} onClick={async () => {
												try { await supermarketApi.closePurchaseOrder(row.id ?? row._id, "Closed from owner web"); notify("Purchase order closed."); orders.reload(); }
												catch (error) { notify(apiErrorMessage(error, "Could not close the purchase order."), true); }
											}}>Close</button>}
										</span>
									);
								}
							},
						]}
					/>
					<Pagination page={page} totalPages={totalPages} onChange={setPage} />
				</>
			)}
			{creating && <PurchaseOrderForm defaultBranchId={branchId} onClose={() => setCreating(false)} onSaved={(message) => { setCreating(false); notify(message); orders.reload(); }} />}
			{detailFor && <PurchaseOrderDrawer order={detailFor} onClose={() => setDetailFor(null)} />}
			{receiving && <ReceiveGoodsModal order={receiving} onClose={() => setReceiving(null)} onSaved={(message) => { setReceiving(null); notify(message); orders.reload(); }} />}
		</>
	);
}

function PurchaseOrderForm({ onClose, onSaved, defaultBranchId }) {
	const suppliers = useResource(() => supermarketApi.suppliers({ page: 1, limit: 100 }), []);
	const branches = useResource(() => supermarketApi.branches(), []);
	const products = useResource(() => supermarketApi.products({ page: 1, limit: 100 }), []);
	const supplierRows = unwrap(suppliers.data, ["suppliers", "items"]);
	const branchRows = unwrap(branches.data, ["branches", "items"]);
	const productRows = unwrap(products.data, ["products", "items"]);
	const getBranchId = (branch) => branch.id ?? branch._id ?? branch.branchId;

	const [form, setForm] = useState({ supplierId: "", branchId: defaultBranchId ?? "", expectedDeliveryDate: "", lines: [{ productId: "", quantity: "", unitCost: "", taxRate: "" }] });
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	const optionsLoading = suppliers.isLoading || branches.isLoading || products.isLoading;
	const optionsError = suppliers.error || branches.error || products.error;

	const updateLine = (index, changes) => setForm((current) => ({
		...current,
		lines: current.lines.map((line, lineIndex) => lineIndex === index ? { ...line, ...changes } : line),
	}));

	const submit = async (event) => {
		event.preventDefault();
		setError("");
		if (!form.lines.length || form.lines.some((line) => !line.productId || Number(line.quantity) <= 0 || line.unitCost === "" || Number(line.unitCost) < 0)) {
			setError("Add at least one item and enter a product, positive quantity, and unit cost for each line.");
			return;
		}
		setBusy(true);
		try {
			await supermarketApi.createPurchaseOrder({
				supplierId: form.supplierId,
				branchId: form.branchId,
				expectedDeliveryDate: form.expectedDeliveryDate || undefined,
				items: form.lines.map((line) => ({
					productId: line.productId,
					quantity: Number(line.quantity),
					unitCost: Number(line.unitCost),
					taxRate: Number(line.taxRate || 0),
				})),
			});
			onSaved("Purchase order created.");
		} catch (submitError) {
			const message = apiErrorMessage(submitError, "Could not create the purchase order.");
			setError(/no active inventory warehouse configured/i.test(message)
				? "This branch has no active inventory warehouse. Ask an administrator to configure a warehouse for this branch before creating a purchase order."
				: message);
		}
		finally { setBusy(false); }
	};

	return (
		<Modal wide title="New purchase order" onClose={onClose} footer={
			<>
				<button type="button" className={buttonSecondary} onClick={() => setForm((current) => ({ ...current, lines: [...current.lines, { productId: "", quantity: "", unitCost: "", taxRate: "" }] }))} disabled={busy}>Add item</button>
				<button type="submit" form="po-form" disabled={busy || optionsLoading || Boolean(optionsError)} className={buttonPrimary}>{busy ? "Saving…" : "Create purchase order"}</button>
			</>
		}>
			<form id="po-form" onSubmit={submit} className="space-y-3">
				{error && <p role="alert" className="rounded-[7px] bg-[#fff1ef] px-3 py-2 text-[10px] text-[#a33a32]">{error}</p>}
				{optionsLoading && <LoadingState label="Loading suppliers, branches, and products…" />}
				{optionsError && (
					<div className="space-y-2">
						{suppliers.error && <ErrorState message={suppliers.error} onRetry={suppliers.reload} />}
						{branches.error && <ErrorState message={branches.error} onRetry={branches.reload} />}
						{products.error && <ErrorState message={products.error} onRetry={products.reload} />}
					</div>
				)}
				<div className="grid grid-cols-3 gap-3">
					<FormField label="Supplier" required>
						<select required disabled={optionsLoading || Boolean(suppliers.error)} className={inputClass} value={form.supplierId} onChange={(event) => setForm({ ...form, supplierId: event.target.value })}>
							<option value="">Select supplier</option>
							{supplierRows.map((supplier) => <option key={supplier.id ?? supplier._id} value={supplier.id ?? supplier._id}>{supplier.name ?? supplier.supplierName}</option>)}
						</select>
					</FormField>
					<FormField label="Deliver to branch" required>
						<select required disabled={optionsLoading || Boolean(branches.error)} className={inputClass} value={form.branchId} onChange={(event) => setForm({ ...form, branchId: event.target.value })}>
							<option value="">Select branch</option>
							{branchRows.map((branch) => <option key={getBranchId(branch)} value={getBranchId(branch)}>{branch.name ?? branch.branchName}</option>)}
						</select>
					</FormField>
					<FormField label="Expected delivery"><input type="date" className={inputClass} value={form.expectedDeliveryDate} onChange={(event) => setForm({ ...form, expectedDeliveryDate: event.target.value })} /></FormField>
				</div>
				{form.lines.map((line, index) => (
					<div key={index} className="grid grid-cols-[2fr_1fr_1fr_1fr_auto] items-end gap-2">
						<FormField label="Product" required>
							<select required disabled={optionsLoading || Boolean(products.error)} className={inputClass} value={line.productId} onChange={(event) => updateLine(index, { productId: event.target.value })}>
								<option value="">Select product</option>
								{productRows.map((product) => <option key={product.id ?? product._id} value={product.id ?? product._id}>{product.name ?? product.productName ?? product.sku}</option>)}
							</select>
						</FormField>
						<FormField label="Quantity" required><input required type="number" min="1" step="1" className={inputClass} value={line.quantity} onChange={(event) => updateLine(index, { quantity: event.target.value })} /></FormField>
						<FormField label="Unit cost ₹" required><input required type="number" min="0" step="0.01" className={inputClass} value={line.unitCost} onChange={(event) => updateLine(index, { unitCost: event.target.value })} /></FormField>
						<FormField label="Tax %"><input type="number" min="0" step="0.01" className={inputClass} value={line.taxRate} onChange={(event) => updateLine(index, { taxRate: event.target.value })} /></FormField>
						<button type="button" aria-label="Remove item" disabled={form.lines.length === 1 || busy} className={buttonSecondary} onClick={() => setForm((current) => ({ ...current, lines: current.lines.filter((_, i) => i !== index) }))}>×</button>
					</div>
				))}
			</form>
		</Modal>
	);
}

function PurchaseOrderDrawer({ order, onClose }) {
	const detail = useResource(() => supermarketApi.purchaseOrder(order.id ?? order._id), []);
	const data = unwrapObject(detail.data, ["order", "purchaseOrder"]);
	const items = unwrap(detail.data, ["items", "lines", "orderItems"]);
	return (
		<Drawer title={`Purchase order ${data?.poNumber ?? order.poNumber ?? ""}`} onClose={onClose}>
			{detail.isLoading ? <LoadingState /> : detail.error ? <ErrorState message={detail.error} onRetry={detail.reload} /> : (
				<div className="space-y-3 text-[11px]">
					<div className="flex items-center gap-2"><StatusBadge value={data?.status ?? order.status} /><span className="text-[#82909a]">{formatDate(data?.createdAt ?? order.createdAt)}</span></div>
					<p><span className="font-semibold">Supplier:</span> {data?.supplier?.name ?? order.supplier?.name ?? "—"}</p>
					<DataTable
						empty="No items on this order."
						rows={items}
						keyOf={(row, index) => row.id ?? index}
						columns={[
							{ key: "product", label: "Product", render: (row) => row.productName ?? row.product?.name ?? row.productId },
							{ key: "quantity", label: "Ordered", align: "right", render: (row) => compact(row.quantity ?? row.orderedQty) },
							{ key: "receivedQty", label: "Received", align: "right", render: (row) => compact(row.receivedQty ?? 0) },
							{ key: "unitCost", label: "Unit cost", align: "right", render: (row) => money(row.unitCost) },
						]}
					/>
					<p className="text-right text-[12px] font-bold">Total: {money(data?.totalAmount ?? order.totalAmount)}</p>
				</div>
			)}
		</Drawer>
	);
}

function ReceiveGoodsModal({ order, onClose, onSaved }) {
	const detail = useResource(() => supermarketApi.purchaseOrder(order.id ?? order._id), []);
	const items = unwrap(detail.data, ["items", "lines", "orderItems"]);
	// Handoff Module 9 receive body: { grnNumber, invoiceNumber, items: [{ orderItemId, receivedQuantity, acceptedQuantity, rejectedQuantity, rejectionReason, batchNumber, expiryDate }] }.
	const [form, setForm] = useState({ grnNumber: "", invoiceNumber: "" });
	const [lines, setLines] = useState({}); // orderItemId -> { receivedQuantity, acceptedQuantity, rejectedQuantity, rejectionReason, batchNumber, expiryDate }
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	const patchLine = (id, changes) => setLines((current) => ({ ...current, [id]: { ...current[id], ...changes } }));

	const submit = async (event) => {
		event.preventDefault();
		setError("");
		setBusy(true);
		try {
			const receiptItems = items.map((item) => {
				const id = item.id ?? item._id;
				const line = lines[id] || {};
				return {
					orderItemId: id,
					receivedQuantity: Number(line.receivedQuantity ?? 0),
					acceptedQuantity: Number(line.acceptedQuantity ?? line.receivedQuantity ?? 0),
					rejectedQuantity: Number(line.rejectedQuantity ?? 0),
					rejectionReason: line.rejectionReason || undefined,
					batchNumber: line.batchNumber || undefined,
					expiryDate: line.expiryDate || undefined,
				};
			});
			await supermarketApi.receiveGoods(order.id ?? order._id, {
				grnNumber: form.grnNumber || undefined,
				invoiceNumber: form.invoiceNumber || undefined,
				items: receiptItems,
			});
			onSaved("Goods received.");
		} catch (submitError) { setError(apiErrorMessage(submitError, "Could not record the receipt.")); }
		finally { setBusy(false); }
	};

	return (
		<Modal wide title={`Receive goods — ${order.poNumber ?? order.id}`} onClose={onClose} footer={
			<>
				<button type="button" className={buttonSecondary} onClick={onClose}>Cancel</button>
				<button type="submit" form="receive-form" disabled={busy} className={buttonPrimary}>{busy ? "Saving…" : "Confirm receipt"}</button>
			</>
		}>
			{detail.isLoading ? <LoadingState /> : (
				<form id="receive-form" onSubmit={submit} className="space-y-3">
					{error && <p role="alert" className="rounded-[7px] bg-[#fff1ef] px-3 py-2 text-[10px] text-[#a33a32]">{error}</p>}
					<div className="grid grid-cols-2 gap-3">
						<FormField label="GRN number"><input className={inputClass} value={form.grnNumber} onChange={(event) => setForm({ ...form, grnNumber: event.target.value })} /></FormField>
						<FormField label="Supplier invoice number"><input className={inputClass} value={form.invoiceNumber} onChange={(event) => setForm({ ...form, invoiceNumber: event.target.value })} /></FormField>
					</div>
					{items.length === 0 && <EmptyState title="No items to receive." />}
					{items.map((item) => {
						const id = item.id ?? item._id;
						const line = lines[id] || {};
						return (
							<div key={id} className="rounded-[10px] border border-[#eef1f3] p-3">
								<p className="text-[11px] font-semibold">{item.productName ?? item.product?.name ?? item.productId} — ordered {compact(item.quantity ?? item.orderedQty)}</p>
								<div className="mt-2 grid grid-cols-3 gap-2">
									<FormField label="Received qty"><input type="number" min="0" className={inputClass} value={line.receivedQuantity ?? ""} onChange={(event) => patchLine(id, { receivedQuantity: event.target.value })} /></FormField>
									<FormField label="Accepted"><input type="number" min="0" className={inputClass} value={line.acceptedQuantity ?? ""} onChange={(event) => patchLine(id, { acceptedQuantity: event.target.value })} /></FormField>
									<FormField label="Rejected"><input type="number" min="0" className={inputClass} value={line.rejectedQuantity ?? ""} onChange={(event) => patchLine(id, { rejectedQuantity: event.target.value })} /></FormField>
								</div>
								<div className="mt-2 grid grid-cols-3 gap-2">
									<FormField label="Rejection reason"><input className={inputClass} value={line.rejectionReason ?? ""} onChange={(event) => patchLine(id, { rejectionReason: event.target.value })} /></FormField>
									<FormField label="Batch number"><input className={inputClass} value={line.batchNumber ?? ""} onChange={(event) => patchLine(id, { batchNumber: event.target.value })} /></FormField>
									<FormField label="Expiry date"><input type="date" className={inputClass} value={line.expiryDate ?? ""} onChange={(event) => patchLine(id, { expiryDate: event.target.value })} /></FormField>
								</div>
							</div>
						);
					})}
				</form>
			)}
		</Modal>
	);
}
