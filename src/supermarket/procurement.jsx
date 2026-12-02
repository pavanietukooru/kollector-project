import { useState } from "react";
import { supermarketApi, apiErrorMessage } from "../API/supermarket.js";
import {
	PageHeader, LoadingState, ErrorState, EmptyState, DataTable, Pagination,
	Modal, Drawer, ConfirmDialog, FormField, inputClass, StatusBadge, SearchInput,
	buttonPrimary, buttonSecondary, buttonDanger, money, compact, formatDate, formatDateTime,
	useResource, unwrap, unwrapObject,
} from "./ui.jsx";

// ---------------------------------------------------------------- Suppliers
export function SuppliersScreen({ notify }) {
	const [search, setSearch] = useState("");
	const [page, setPage] = useState(1);
	const [dialog, setDialog] = useState(null); // null | "new" | supplier
	const suppliers = useResource(() => supermarketApi.suppliers({ page, limit: 20, search: search || undefined }), [page, search]);
	const rows = unwrap(suppliers.data, ["suppliers", "items"]);
	const pageInfo = unwrapObject(suppliers.data, ["pagination", "pageInfo"]) || {};
	const totalPages = pageInfo.totalPages ?? Math.max(1, Math.ceil((pageInfo.total ?? rows.length) / 20));

	return (
		<>
			<PageHeader title="Suppliers" subtitle="Vendor directory and contacts." actions={<button type="button" className={buttonPrimary} onClick={() => setDialog("new")}>+ Add supplier</button>} />
			<div className="mb-3"><SearchInput value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search suppliers" className="w-56" /></div>
			{suppliers.isLoading ? <LoadingState /> : suppliers.error ? <ErrorState message={suppliers.error} onRetry={suppliers.reload} /> : (
				<>
					<DataTable
						rows={rows}
						keyOf={(row) => row.id ?? row._id}
						columns={[
							{ key: "name", label: "Supplier", render: (row) => <span className="font-semibold">{row.name ?? row.supplierName}</span> },
							{ key: "contact", label: "Contact", render: (row) => row.contactPerson ?? row.contactName ?? "—" },
							{ key: "terms", label: "Terms", align: "right", render: (row) => (row.paymentTermsDays != null ? `${row.paymentTermsDays} days` : "—") },
							{ key: "phone", label: "Phone" },
							{ key: "email", label: "Email" },
							{ key: "balance", label: "Outstanding", align: "right", render: (row) => money(row.outstandingBalance ?? row.balance) },
							{ key: "actions", label: "Actions", align: "right", render: (row) => <button type="button" className={buttonSecondary} onClick={() => setDialog(row)}>Edit</button> },
						]}
					/>
					<Pagination page={page} totalPages={totalPages} onChange={setPage} />
				</>
			)}
			{dialog && <SupplierForm supplier={dialog === "new" ? null : dialog} onClose={() => setDialog(null)} onSaved={(message) => { setDialog(null); notify(message); suppliers.reload(); }} />}
		</>
	);
}

function SupplierForm({ supplier, onClose, onSaved }) {
	// Handoff Module 8 supplier fields: name, code, gstin, contactPerson, phone, email, paymentTermsDays, leadTimeDays, address.
	const [form, setForm] = useState({
		name: supplier?.name ?? "", code: supplier?.code ?? "", gstin: supplier?.gstin ?? "",
		contactPerson: supplier?.contactPerson ?? supplier?.contactName ?? "", phone: supplier?.phone ?? "", email: supplier?.email ?? "",
		paymentTermsDays: supplier?.paymentTermsDays ?? "", leadTimeDays: supplier?.leadTimeDays ?? "", address: supplier?.address ?? "",
	});
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	const submit = async (event) => {
		event.preventDefault();
		setError("");
		setBusy(true);
		const body = {
			...form,
			paymentTermsDays: form.paymentTermsDays === "" ? undefined : Number(form.paymentTermsDays),
			leadTimeDays: form.leadTimeDays === "" ? undefined : Number(form.leadTimeDays),
		};
		try {
			if (supplier) await supermarketApi.updateSupplier(supplier.id ?? supplier._id, body);
			else await supermarketApi.createSupplier(body);
			onSaved(supplier ? "Supplier updated." : "Supplier created.");
		} catch (submitError) { setError(apiErrorMessage(submitError, "Could not save the supplier.")); }
		finally { setBusy(false); }
	};

	return (
		<Modal title={supplier ? "Edit supplier" : "Add supplier"} onClose={onClose} footer={
			<>
				<button type="button" className={buttonSecondary} onClick={onClose}>Cancel</button>
				<button type="submit" form="supplier-form" disabled={busy} className={buttonPrimary}>{busy ? "Saving…" : "Save"}</button>
			</>
		}>
			<form id="supplier-form" onSubmit={submit} className="space-y-3">
				{error && <p role="alert" className="rounded-[7px] bg-[#fff1ef] px-3 py-2 text-[10px] text-[#a33a32]">{error}</p>}
				<FormField label="Supplier name" required><input required className={inputClass} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></FormField>
				<div className="grid grid-cols-2 gap-3">
					<FormField label="Supplier code"><input className={inputClass} value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} /></FormField>
					<FormField label="GSTIN"><input className={inputClass} value={form.gstin} onChange={(event) => setForm({ ...form, gstin: event.target.value })} /></FormField>
				</div>
				<div className="grid grid-cols-2 gap-3">
					<FormField label="Contact person"><input className={inputClass} value={form.contactPerson} onChange={(event) => setForm({ ...form, contactPerson: event.target.value })} /></FormField>
					<FormField label="Phone" required><input required type="tel" className={inputClass} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></FormField>
				</div>
				<FormField label="Email"><input type="email" className={inputClass} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></FormField>
				<div className="grid grid-cols-2 gap-3">
					<FormField label="Payment terms (days)"><input type="number" min="0" className={inputClass} value={form.paymentTermsDays} onChange={(event) => setForm({ ...form, paymentTermsDays: event.target.value })} /></FormField>
					<FormField label="Lead time (days)"><input type="number" min="0" className={inputClass} value={form.leadTimeDays} onChange={(event) => setForm({ ...form, leadTimeDays: event.target.value })} /></FormField>
				</div>
				<FormField label="Address"><textarea rows={2} className={inputClass} value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} /></FormField>
			</form>
		</Modal>
	);
}

// ---------------------------------------------------------------- Purchase orders
export function PurchaseOrdersScreen({ notify, branchId }) {
	const [page, setPage] = useState(1);
	const [creating, setCreating] = useState(false);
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
					<option value="">All statuses</option>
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
	// Create-PO DTO: the earlier live 400 rejected "branchId must be a UUID" and
	// "deliverToBranchId should not be empty", so deliverToBranchId is what the runtime
	// expects. If the updated backend flips back to branchId, change only these two keys.
	const suppliers = useResource(() => supermarketApi.suppliers({ page: 1, limit: 100 }).catch(() => null), []);
	const branches = useResource(() => supermarketApi.branches().catch(() => null), []);
	const products = useResource(() => supermarketApi.products({ page: 1, limit: 100 }).catch(() => null), []);
	const supplierRows = unwrap(suppliers.data, ["suppliers", "items"]);
	const branchRows = unwrap(branches.data, ["branches", "items"]);
	const productRows = unwrap(products.data, ["products", "items"]);

	const [form, setForm] = useState({ supplierId: "", deliverToBranchId: defaultBranchId ?? "", expectedDeliveryDate: "", lines: [{ productId: "", quantity: "", unitCost: "", taxRate: "" }] });
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	const submit = async (event) => {
		event.preventDefault();
		setError("");
		setBusy(true);
		try {
			await supermarketApi.createPurchaseOrder({
				supplierId: form.supplierId,
				deliverToBranchId: form.deliverToBranchId,
				expectedDeliveryDate: form.expectedDeliveryDate || undefined,
				items: form.lines.filter((line) => line.productId).map((line) => ({
					productId: line.productId,
					quantity: Number(line.quantity),
					unitCost: Number(line.unitCost || 0),
					taxRate: line.taxRate === "" ? undefined : Number(line.taxRate),
				})),
			});
			onSaved("Purchase order created.");
		} catch (submitError) { setError(apiErrorMessage(submitError, "Could not create the purchase order.")); }
		finally { setBusy(false); }
	};

	return (
		<Modal wide title="New purchase order" onClose={onClose} footer={
			<>
				<button type="button" className={buttonSecondary} onClick={() => setForm((current) => ({ ...current, lines: [...current.lines, { productId: "", quantity: "", unitCost: "", taxRate: "" }] }))}>Add line</button>
				<button type="submit" form="po-form" disabled={busy} className={buttonPrimary}>{busy ? "Saving…" : "Create"}</button>
			</>
		}>
			<form id="po-form" onSubmit={submit} className="space-y-3">
				{error && <p role="alert" className="rounded-[7px] bg-[#fff1ef] px-3 py-2 text-[10px] text-[#a33a32]">{error}</p>}
				<div className="grid grid-cols-3 gap-3">
					<FormField label="Supplier" required>
						<select required className={inputClass} value={form.supplierId} onChange={(event) => setForm({ ...form, supplierId: event.target.value })}>
							<option value="">Select supplier</option>
							{supplierRows.map((supplier) => <option key={supplier.id ?? supplier._id} value={supplier.id ?? supplier._id}>{supplier.name}</option>)}
						</select>
					</FormField>
					<FormField label="Deliver to branch" required>
						<select required className={inputClass} value={form.deliverToBranchId} onChange={(event) => setForm({ ...form, deliverToBranchId: event.target.value })}>
							<option value="">Select branch</option>
							{branchRows.map((branch) => <option key={branch.id ?? branch._id} value={branch.id ?? branch._id}>{branch.name}</option>)}
						</select>
					</FormField>
					<FormField label="Expected delivery"><input type="date" className={inputClass} value={form.expectedDeliveryDate} onChange={(event) => setForm({ ...form, expectedDeliveryDate: event.target.value })} /></FormField>
				</div>
				{form.lines.map((line, index) => (
					<div key={index} className="grid grid-cols-[2fr_1fr_1fr_1fr_auto] items-end gap-2">
						<FormField label="Product" required>
							<select required className={inputClass} value={line.productId} onChange={(event) => setForm((current) => ({ ...current, lines: current.lines.map((entry, i) => i === index ? { ...entry, productId: event.target.value } : entry) }))}>
								<option value="">Select product</option>
								{productRows.map((product) => <option key={product.id ?? product._id} value={product.id ?? product._id}>{product.name}</option>)}
							</select>
						</FormField>
						<FormField label="Qty" required><input required type="number" min="1" className={inputClass} value={line.quantity} onChange={(event) => setForm((current) => ({ ...current, lines: current.lines.map((entry, i) => i === index ? { ...entry, quantity: event.target.value } : entry) }))} /></FormField>
						<FormField label="Unit cost ₹"><input type="number" min="0" step="0.01" className={inputClass} value={line.unitCost} onChange={(event) => setForm((current) => ({ ...current, lines: current.lines.map((entry, i) => i === index ? { ...entry, unitCost: event.target.value } : entry) }))} /></FormField>
						<FormField label="Tax %"><input type="number" min="0" step="0.01" className={inputClass} value={line.taxRate} onChange={(event) => setForm((current) => ({ ...current, lines: current.lines.map((entry, i) => i === index ? { ...entry, taxRate: event.target.value } : entry) }))} /></FormField>
						<button type="button" aria-label="Remove line" className={buttonSecondary} onClick={() => setForm((current) => ({ ...current, lines: current.lines.filter((_, i) => i !== index) }))}>×</button>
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

// ---------------------------------------------------------------- Purchase invoices
export function PurchaseInvoicesScreen({ notify }) {
	const [page, setPage] = useState(1);
	const [creating, setCreating] = useState(false);
	const [status, setStatus] = useState("");
	const [search, setSearch] = useState("");
	const invoices = useResource(() => supermarketApi.purchaseInvoices({ page, limit: 20, status: status || undefined, search: search || undefined }), [page, status, search]);
	const rows = unwrap(invoices.data, ["invoices", "items"]);
	const pageInfo = unwrapObject(invoices.data, ["pagination", "pageInfo"]) || {};
	const totalPages = pageInfo.totalPages ?? Math.max(1, Math.ceil((pageInfo.total ?? rows.length) / 20));

	return (
		<>
			<PageHeader title="Purchase invoices" subtitle="Supplier bills linked to goods receipts." actions={<button type="button" className={buttonPrimary} onClick={() => setCreating(true)}>+ Record invoice</button>} />
			<div className="mb-3 flex flex-wrap gap-2">
				<SearchInput value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search invoices" className="w-52" />
				<select aria-label="Status filter" className={`${inputClass} w-40`} value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
					<option value="">All statuses</option>
					<option value="DRAFT">Draft</option>
					<option value="PENDING_MATCH">Pending match</option>
					<option value="MATCHED">Matched</option>
					<option value="APPROVED">Approved</option>
					<option value="PAID">Paid</option>
					<option value="CANCELLED">Cancelled</option>
				</select>
			</div>
			{invoices.isLoading ? <LoadingState /> : invoices.error ? <ErrorState message={invoices.error} onRetry={invoices.reload} /> : (
				<>
					<DataTable
						rows={rows}
						keyOf={(row) => row.id ?? row._id}
						columns={[
							{ key: "number", label: "Invoice", render: (row) => <span className="font-semibold">{row.invoiceNumber ?? row.number ?? row.id}</span> },
							{ key: "supplier", label: "Supplier", render: (row) => row.supplier?.name ?? row.supplierName ?? "—" },
							{ key: "total", label: "Total", align: "right", render: (row) => money(row.totalAmount ?? row.total) },
							{ key: "status", label: "Status", render: (row) => <StatusBadge value={row.status} /> },
							{ key: "date", label: "Date", render: (row) => formatDate(row.invoiceDate ?? row.createdAt) },
						]}
					/>
					<Pagination page={page} totalPages={totalPages} onChange={setPage} />
				</>
			)}
			{creating && <InvoiceForm onClose={() => setCreating(false)} onSaved={(message) => { setCreating(false); notify(message); invoices.reload(); }} />}
		</>
	);
}

function InvoiceForm({ onClose, onSaved }) {
	// Handoff Module 10: { supplierId, branchId, purchaseOrderId, invoiceNumber, invoiceDate, dueDate, subtotal, taxAmount, totalAmount, items }.
	const [form, setForm] = useState({ supplierId: "", branchId: "", purchaseOrderId: "", invoiceNumber: "", invoiceDate: "", dueDate: "", subtotal: "", taxAmount: "", totalAmount: "" });
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	const submit = async (event) => {
		event.preventDefault();
		setError("");
		setBusy(true);
		try {
			await supermarketApi.createPurchaseInvoice({
				supplierId: form.supplierId,
				branchId: form.branchId || undefined,
				purchaseOrderId: form.purchaseOrderId || undefined,
				invoiceNumber: form.invoiceNumber,
				invoiceDate: form.invoiceDate || undefined,
				dueDate: form.dueDate || undefined,
				subtotal: Number(form.subtotal || 0),
				taxAmount: Number(form.taxAmount || 0),
				totalAmount: Number(form.totalAmount),
			});
			onSaved("Invoice recorded.");
		} catch (submitError) { setError(apiErrorMessage(submitError, "Could not record the invoice.")); }
		finally { setBusy(false); }
	};

	return (
		<Modal title="Record purchase invoice" onClose={onClose} footer={
			<button type="submit" form="invoice-form" disabled={busy} className={buttonPrimary}>{busy ? "Saving…" : "Save"}</button>
		}>
			<form id="invoice-form" onSubmit={submit} className="space-y-3">
				{error && <p role="alert" className="rounded-[7px] bg-[#fff1ef] px-3 py-2 text-[10px] text-[#a33a32]">{error}</p>}
				<div className="grid grid-cols-2 gap-3">
					<FormField label="Supplier ID" required><input required className={inputClass} value={form.supplierId} onChange={(event) => setForm({ ...form, supplierId: event.target.value })} /></FormField>
					<FormField label="Branch ID"><input className={inputClass} value={form.branchId} onChange={(event) => setForm({ ...form, branchId: event.target.value })} /></FormField>
				</div>
				<FormField label="Purchase order ID" hint="Optional link."><input className={inputClass} value={form.purchaseOrderId} onChange={(event) => setForm({ ...form, purchaseOrderId: event.target.value })} /></FormField>
				<div className="grid grid-cols-2 gap-3">
					<FormField label="Invoice number" required><input required className={inputClass} value={form.invoiceNumber} onChange={(event) => setForm({ ...form, invoiceNumber: event.target.value })} /></FormField>
					<FormField label="Invoice date" required><input required type="date" className={inputClass} value={form.invoiceDate} onChange={(event) => setForm({ ...form, invoiceDate: event.target.value })} /></FormField>
				</div>
				<FormField label="Due date"><input type="date" className={inputClass} value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} /></FormField>
				<div className="grid grid-cols-3 gap-3">
					<FormField label="Subtotal ₹" required><input required type="number" min="0" step="0.01" className={inputClass} value={form.subtotal} onChange={(event) => setForm({ ...form, subtotal: event.target.value })} /></FormField>
					<FormField label="Tax ₹"><input type="number" min="0" step="0.01" className={inputClass} value={form.taxAmount} onChange={(event) => setForm({ ...form, taxAmount: event.target.value })} /></FormField>
					<FormField label="Total ₹" required><input required type="number" min="0" step="0.01" className={inputClass} value={form.totalAmount} onChange={(event) => setForm({ ...form, totalAmount: event.target.value })} /></FormField>
				</div>
			</form>
		</Modal>
	);
}

// ---------------------------------------------------------------- Payables
export function PayablesScreen({ notify }) {
	const [page, setPage] = useState(1);
	const [paying, setPaying] = useState(null);
	const [status, setStatus] = useState("");
	const payables = useResource(() => supermarketApi.payables({ page, limit: 20, status: status || undefined }), [page, status]);
	const rows = unwrap(payables.data, ["payables", "items"]);
	const pageInfo = unwrapObject(payables.data, ["pagination", "pageInfo"]) || {};
	const totalPages = pageInfo.totalPages ?? Math.max(1, Math.ceil((pageInfo.total ?? rows.length) / 20));

	return (
		<>
			<PageHeader title="Payables" subtitle="Outstanding supplier payments." />
			<div className="mb-3">
				<select aria-label="Status filter" className={`${inputClass} w-44`} value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
					<option value="">All statuses</option>
					<option value="OUTSTANDING">Outstanding</option>
					<option value="PARTIALLY_PAID">Partially paid</option>
					<option value="PAID">Paid</option>
					<option value="OVERDUE">Overdue</option>
				</select>
			</div>
			{payables.isLoading ? <LoadingState /> : payables.error ? <ErrorState message={payables.error} onRetry={payables.reload} /> : (
				<>
					<DataTable
						rows={rows}
						keyOf={(row) => row.id ?? row._id}
						columns={[
							{ key: "reference", label: "Payable", render: (row) => <span className="font-semibold">{row.reference ?? row.payableNumber ?? row.id}</span> },
							{ key: "supplier", label: "Supplier", render: (row) => row.supplier?.name ?? row.supplierName ?? "—" },
							{ key: "amount", label: "Amount", align: "right", render: (row) => money(row.amount ?? row.totalAmount) },
							{ key: "balance", label: "Balance", align: "right", render: (row) => money(row.remainingBalance ?? row.balance ?? row.amount) },
							{ key: "due", label: "Due", render: (row) => formatDate(row.dueDate) },
							{ key: "status", label: "Status", render: (row) => <StatusBadge value={row.status} /> },
							{ key: "actions", label: "Actions", align: "right", render: (row) => Number(row.remainingBalance ?? row.balance ?? 1) > 0 && <button type="button" className={buttonPrimary} onClick={() => setPaying(row)}>Record payment</button> },
						]}
					/>
					<Pagination page={page} totalPages={totalPages} onChange={setPage} />
				</>
			)}
			{paying && <SupplierPaymentModal payable={paying} onClose={() => setPaying(null)} onSaved={(message) => { setPaying(null); notify(message); payables.reload(); }} />}
		</>
	);
}

function SupplierPaymentModal({ payable, onClose, onSaved }) {
	const balance = Number(payable.remainingBalance ?? payable.balance ?? payable.amount ?? 0);
	// Handoff Module 11 payment body: { amount, paymentMethod, paymentReference, paymentDate, notes }.
	const [form, setForm] = useState({ amount: String(balance), paymentMethod: "BANK_TRANSFER", paymentReference: "", paymentDate: "", notes: "" });
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	const submit = async (event) => {
		event.preventDefault();
		setError("");
		setBusy(true);
		try {
			await supermarketApi.recordSupplierPayment(payable.id ?? payable._id, {
				amount: Number(form.amount),
				paymentMethod: form.paymentMethod,
				paymentReference: form.paymentReference || undefined,
				paymentDate: form.paymentDate || undefined,
				notes: form.notes || undefined,
			});
			onSaved("Supplier payment recorded.");
		} catch (submitError) { setError(apiErrorMessage(submitError, "Could not record the payment.")); }
		finally { setBusy(false); }
	};

	return (
		<Modal title={`Record payment — ${payable.reference ?? payable.id}`} onClose={onClose} footer={
			<>
				<button type="button" className={buttonSecondary} onClick={onClose}>Cancel</button>
				<button type="submit" form="payment-form" disabled={busy} className={buttonPrimary}>{busy ? "Recording…" : "Record payment"}</button>
			</>
		}>
			<form id="payment-form" onSubmit={submit} className="space-y-3">
				{error && <p role="alert" className="rounded-[7px] bg-[#fff1ef] px-3 py-2 text-[10px] text-[#a33a32]">{error}</p>}
				<p className="rounded-[7px] bg-[#f4f7f9] px-3 py-2 text-[10px]">Outstanding balance: <strong>{money(balance)}</strong></p>
				<FormField label="Amount ₹" required><input required type="number" min="0.01" max={balance} step="0.01" className={inputClass} value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} /></FormField>
				<FormField label="Payment method" required>
					<select required className={inputClass} value={form.paymentMethod} onChange={(event) => setForm({ ...form, paymentMethod: event.target.value })}>
						{["BANK_TRANSFER", "CASH", "CHEQUE", "UPI"].map((method) => <option key={method} value={method}>{method}</option>)}
					</select>
				</FormField>
				<FormField label="Payment reference"><input className={inputClass} value={form.paymentReference} onChange={(event) => setForm({ ...form, paymentReference: event.target.value })} /></FormField>
				<FormField label="Payment date"><input type="date" className={inputClass} value={form.paymentDate} onChange={(event) => setForm({ ...form, paymentDate: event.target.value })} /></FormField>
				<FormField label="Notes"><textarea rows={2} className={inputClass} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></FormField>
			</form>
		</Modal>
	);
}

// ---------------------------------------------------------------- Sales
export function SalesScreen({ branchId }) {
	const [page, setPage] = useState(1);
	const [search, setSearch] = useState("");
	const [status, setStatus] = useState("");
	const [detailFor, setDetailFor] = useState(null);
	const sales = useResource(() => supermarketApi.sales({ page, limit: 20, search: search || undefined, status: status || undefined, branchId: branchId || undefined }), [page, search, status, branchId]);
	const rows = unwrap(sales.data, ["sales", "orders", "items"]);
	const pageInfo = unwrapObject(sales.data, ["pagination", "pageInfo"]) || {};
	const totalPages = pageInfo.totalPages ?? Math.max(1, Math.ceil((pageInfo.total ?? rows.length) / 20));

	return (
		<>
			<PageHeader title="Sales" subtitle="Review completed counter sales. Lookup only — checkout happens at the POS counter." />
			<div className="mb-3 flex flex-wrap gap-2">
				<SearchInput value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search by bill number" className="w-56" />
				<select aria-label="Status filter" className={`${inputClass} w-40`} value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
					<option value="">All statuses</option>
					<option value="COMPLETED">Completed</option>
					<option value="REFUNDED">Refunded</option>
					<option value="PARTIALLY_REFUNDED">Partially refunded</option>
				</select>
			</div>
			{sales.isLoading ? <LoadingState /> : sales.error ? <ErrorState message={sales.error} onRetry={sales.reload} /> : (
				<>
					<DataTable
						// Columns match the handoff Module 12 sales row shape.
						rows={rows}
						keyOf={(row) => row.id ?? row._id}
						columns={[
							{ key: "order", label: "Order", render: (row) => <span className="font-semibold">{row.orderNumber ?? row.invoiceNumber ?? row.id}</span> },
							{ key: "invoice", label: "Invoice", render: (row) => row.invoiceNumber ?? "—" },
							{ key: "branch", label: "Branch", render: (row) => row.branchName ?? row.branch?.name ?? "—" },
							{ key: "customer", label: "Customer", render: (row) => row.customerName ?? "Walk-in" },
							{ key: "cashier", label: "Cashier", render: (row) => row.cashierName ?? "—" },
							{ key: "items", label: "Items", align: "right", render: (row) => compact(row.itemsCount ?? row.itemCount) },
							{ key: "total", label: "Total", align: "right", render: (row) => money(row.totalAmount) },
							{ key: "method", label: "Payment", render: (row) => row.paymentMethod ?? "—" },
							{ key: "status", label: "Status", render: (row) => <StatusBadge value={row.status} /> },
							{ key: "at", label: "Time", render: (row) => formatDateTime(row.createdAt) },
							{ key: "actions", label: "", align: "right", render: (row) => <button type="button" className={buttonSecondary} onClick={() => setDetailFor(row)}>Detail</button> },
						]}
					/>
					<Pagination page={page} totalPages={totalPages} onChange={setPage} />
				</>
			)}
			{detailFor && <SaleDetailDrawer sale={detailFor} onClose={() => setDetailFor(null)} />}
		</>
	);
}

function SaleDetailDrawer({ sale, onClose }) {
	const detail = useResource(() => supermarketApi.sale(sale.id ?? sale._id), []);
	const data = unwrapObject(detail.data, ["sale", "order"]);
	const items = unwrap(detail.data, ["items", "saleItems", "lines"]);
	const payments = unwrap(detail.data, ["payments"]);
	return (
		<Drawer title={`Sale ${data?.billNumber ?? sale.billNumber ?? ""}`} onClose={onClose}>
			{detail.isLoading ? <LoadingState /> : detail.error ? <ErrorState message={detail.error} onRetry={detail.reload} /> : (
				<div className="space-y-4 text-[11px]">
					<div className="flex items-center gap-2"><StatusBadge value={data?.status ?? sale.status} /><span className="text-[#82909a]">{formatDateTime(data?.createdAt ?? sale.createdAt)}</span></div>
					<DataTable
						empty="No items."
						rows={items}
						keyOf={(row, index) => row.id ?? index}
						columns={[
							{ key: "product", label: "Item", render: (row) => row.productName ?? row.name ?? row.productId },
							{ key: "qty", label: "Qty", align: "right", render: (row) => compact(row.quantity ?? row.qty) },
							{ key: "price", label: "Price", align: "right", render: (row) => money(row.unitPrice ?? row.price) },
							{ key: "line", label: "Line total", align: "right", render: (row) => money(row.lineTotal ?? row.total) },
						]}
					/>
					{payments.length > 0 && (
						<section>
							<h3 className="text-[11px] font-bold">Payments</h3>
							<ul className="mt-1 space-y-1">
								{payments.map((payment, index) => <li key={payment.id ?? index} className="flex justify-between rounded-[7px] bg-[#f4f7f9] px-3 py-1.5"><span>{payment.methodName ?? payment.method ?? "Payment"}</span><span>{money(payment.amount)}</span></li>)}
							</ul>
						</section>
					)}
					<p className="text-right text-[13px] font-bold">Total: {money(data?.totalAmount ?? sale.totalAmount)}</p>
				</div>
			)}
		</Drawer>
	);
}

// ---------------------------------------------------------------- Customer returns (owner review only)
export function ReturnsScreen({ notify }) {
	const [page, setPage] = useState(1);
	const [deciding, setDeciding] = useState(null); // { return, decision }
	const [status, setStatus] = useState("");
	const returns = useResource(() => supermarketApi.returns({ page, limit: 20, status: status || undefined }), [page, status]);
	const rows = unwrap(returns.data, ["returns", "items"]);
	const pageInfo = unwrapObject(returns.data, ["pagination", "pageInfo"]) || {};
	const totalPages = pageInfo.totalPages ?? Math.max(1, Math.ceil((pageInfo.total ?? rows.length) / 20));

	const decide = async (customerReturn, body) => {
		try {
			// Handoff Module 13: { action: APPROVE|REJECT, reason, notes, refundMethod }.
			await supermarketApi.decideReturn(customerReturn.id ?? customerReturn._id, body);
			setDeciding(null);
			notify(`Return ${String(body.action).toLowerCase()}d.`);
			returns.reload();
		} catch (error) { setDeciding(null); notify(apiErrorMessage(error, "Could not record the decision."), true); }
	};

	return (
		<>
			<PageHeader title="Customer returns" subtitle="Review returns entered at the counter. Approve or reject each one." />
			<div className="mb-3">
				<select aria-label="Status filter" className={`${inputClass} w-44`} value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
					<option value="">All statuses</option>
					<option value="REQUESTED">Requested</option>
					<option value="APPROVED">Approved</option>
					<option value="REJECTED">Rejected</option>
					<option value="COMPLETED">Completed</option>
				</select>
			</div>
			{returns.isLoading ? <LoadingState /> : returns.error ? <ErrorState message={returns.error} onRetry={returns.reload} /> : rows.length === 0 ? <EmptyState title="No returns to review." /> : (
				<>
					<DataTable
						rows={rows}
						keyOf={(row) => row.id ?? row._id}
						columns={[
							{ key: "reference", label: "Return", render: (row) => <span className="font-semibold">{row.returnNumber ?? row.reference ?? row.id}</span> },
							{ key: "bill", label: "Original bill", render: (row) => row.sale?.billNumber ?? row.saleBillNumber ?? "—" },
							{ key: "amount", label: "Refund value", align: "right", render: (row) => money(row.refundAmount ?? row.totalAmount) },
							{ key: "status", label: "Status", render: (row) => <StatusBadge value={row.status} /> },
							{ key: "at", label: "Requested", render: (row) => formatDateTime(row.createdAt) },
							{
								key: "actions", label: "Actions", align: "right", render: (row) => String(row.status).toUpperCase() === "PENDING" && (
									<span className="flex justify-end gap-1.5">
										<button type="button" className={buttonPrimary} onClick={() => setDeciding({ customerReturn: row, decision: "APPROVE" })}>Approve</button>
										<button type="button" className={buttonDanger} onClick={() => setDeciding({ customerReturn: row, decision: "REJECT" })}>Reject</button>
									</span>
								)
							},
						]}
					/>
					<Pagination page={page} totalPages={totalPages} onChange={setPage} />
				</>
			)}
			{deciding && (
				<ReturnDecisionModal
					customerReturn={deciding.customerReturn}
					decision={deciding.decision}
					onClose={() => setDeciding(null)}
					onConfirm={(body) => decide(deciding.customerReturn, body)}
				/>
			)}
		</>
	);
}

// ---------------------------------------------------------------- Refunds
export function RefundsScreen({ notify }) {
	const [page, setPage] = useState(1);
	const [decision, setDecision] = useState(null); // { refund, verdict }
	const [status, setStatus] = useState("");
	const refunds = useResource(() => supermarketApi.refunds({ page, limit: 20, status: status || undefined }), [page, status]);
	const rows = unwrap(refunds.data, ["refunds", "items"]);
	const pageInfo = unwrapObject(refunds.data, ["pagination", "pageInfo"]) || {};
	const totalPages = pageInfo.totalPages ?? Math.max(1, Math.ceil((pageInfo.total ?? rows.length) / 20));

	const submit = async ({ refund, verdict }) => {
		try {
			// Handoff Module 14 decision body: { action, reason, refundMethod, notes } (idempotency key).
			await supermarketApi.decideRefund(refund.id ?? refund._id, {
				action: verdict,
				reason: verdict === "APPROVE" ? "Approved from refunds queue" : "Rejected from refunds queue",
			});
			setDecision(null);
			notify(`Refund ${verdict.toLowerCase()}d.`);
			refunds.reload();
		} catch (error) { setDecision(null); notify(apiErrorMessage(error, "Could not record the refund decision."), true); }
	};

	return (
		<>
			<PageHeader title="Refunds" subtitle="Customer refund approvals from the finance queue." />
			<div className="mb-3">
				<select aria-label="Status filter" className={`${inputClass} w-44`} value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
					<option value="">All statuses</option>
					<option value="PENDING">Pending</option>
					<option value="APPROVED">Approved</option>
					<option value="REJECTED">Rejected</option>
					<option value="PROCESSED">Processed</option>
				</select>
			</div>
			{refunds.isLoading ? <LoadingState /> : refunds.error ? <ErrorState message={refunds.error} onRetry={refunds.reload} /> : rows.length === 0 ? <EmptyState title="No refunds pending." /> : (
				<>
					<DataTable
						rows={rows}
						keyOf={(row) => row.id ?? row._id}
						columns={[
							{ key: "reference", label: "Refund", render: (row) => <span className="font-semibold">{row.refundNumber ?? row.reference ?? row.id}</span> },
							{ key: "customer", label: "Customer", render: (row) => row.customer?.name ?? row.customerName ?? "—" },
							{ key: "amount", label: "Amount", align: "right", render: (row) => money(row.amount ?? row.refundAmount) },
							{ key: "status", label: "Status", render: (row) => <StatusBadge value={row.status} /> },
							{ key: "at", label: "Requested", render: (row) => formatDateTime(row.createdAt) },
							{
								key: "actions", label: "Actions", align: "right", render: (row) => String(row.status).toUpperCase() === "PENDING" && (
									<span className="flex justify-end gap-1.5">
										<button type="button" className={buttonPrimary} onClick={() => setDecision({ refund: row, verdict: "APPROVE" })}>Approve</button>
										<button type="button" className={buttonDanger} onClick={() => setDecision({ refund: row, verdict: "REJECT" })}>Reject</button>
									</span>
								)
							},
						]}
					/>
					<Pagination page={page} totalPages={totalPages} onChange={setPage} />
				</>
			)}
			{decision && (
				<ConfirmDialog
					title={decision.verdict === "APPROVE" ? "Approve refund" : "Reject refund"}
					message={decision.verdict === "APPROVE"
						? `Approve refund of ${money(decision.refund.amount ?? decision.refund.refundAmount)} to ${decision.refund.customer?.name ?? "the customer"}?`
						: "Reject this refund request?"}
					confirmLabel={decision.verdict === "APPROVE" ? "Approve" : "Reject"}
					danger={decision.verdict === "REJECT"}
					onConfirm={() => submit(decision)}
					onCancel={() => setDecision(null)}
				/>
			)}
		</>
	);
}

// ---------------------------------------------------------------- Purchase returns — live implementation at the end of this file.

// Return decision modal — handoff Module 13 body:
// { action: APPROVE|REJECT, reason, notes, refundMethod }
function ReturnDecisionModal({ customerReturn, decision, onClose, onConfirm }) {
	const [reason, setReason] = useState("");
	const [notes, setNotes] = useState("");
	const [refundMethod, setRefundMethod] = useState("ORIGINAL_PAYMENT");
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	const submit = async (event) => {
		event.preventDefault();
		setError("");
		setBusy(true);
		try {
			await onConfirm({ action: decision, reason: reason || undefined, notes: notes || undefined, refundMethod: decision === "APPROVE" ? refundMethod : undefined });
		} catch (submitError) { setError(apiErrorMessage(submitError, "Could not record the decision.")); }
		finally { setBusy(false); }
	};

	return (
		<Modal
			title={decision === "APPROVE" ? "Approve return" : "Reject return"}
			onClose={onClose}
			footer={
				<>
					<button type="button" className={buttonSecondary} onClick={onClose}>Cancel</button>
					<button type="submit" form="return-decision-form" disabled={busy} className={decision === "APPROVE" ? buttonPrimary : buttonDanger}>{busy ? "Recording…" : decision === "APPROVE" ? "Approve" : "Reject"}</button>
				</>
			}
		>
			<form id="return-decision-form" onSubmit={submit} className="space-y-3">
				{error && <p role="alert" className="rounded-[7px] bg-[#fff1ef] px-3 py-2 text-[10px] text-[#a33a32]">{error}</p>}
				<p className="text-[11px] text-[#425362]">
					Return <strong>{customerReturn.returnNumber ?? customerReturn.reference ?? customerReturn.id}</strong>
					{decision === "APPROVE" ? " — approving accepts the return and starts the refund flow." : " — rejecting closes this return without a refund."}
				</p>
				<FormField label="Reason"><input className={inputClass} value={reason} onChange={(event) => setReason(event.target.value)} /></FormField>
				{decision === "APPROVE" && (
					<FormField label="Refund method" required>
						<select required className={inputClass} value={refundMethod} onChange={(event) => setRefundMethod(event.target.value)}>
							{["ORIGINAL_PAYMENT", "CASH", "STORE_CREDIT", "BANK_TRANSFER"].map((method) => <option key={method} value={method}>{method}</option>)}
						</select>
					</FormField>
				)}
				<FormField label="Notes"><textarea rows={2} className={inputClass} value={notes} onChange={(event) => setNotes(event.target.value)} /></FormField>
			</form>
		</Modal>
	);
}

// ---------------------------------------------------------------- Purchase Returns (updated handoff Module 9b — now IMPLEMENTED)
// Maker-Checker: creator/submitter cannot approve (backend enforces via canApprove flag).
export function PurchaseReturnsScreen({ notify, branchId }) {
	const [page, setPage] = useState(1);
	const [status, setStatus] = useState("");
	const [creating, setCreating] = useState(false);
	const [detailFor, setDetailFor] = useState(null);
	const [confirming, setConfirming] = useState(null); // { purchaseReturn, action }

	const returns = useResource(() => supermarketApi.purchaseReturns({ page, limit: 20, status: status || undefined, branchId: branchId || undefined }), [page, status, branchId]);
	const rows = unwrap(returns.data, ["returns", "items"]);
	const pageInfo = unwrapObject(returns.data, ["pagination"]) || {};
	const totalPages = pageInfo.totalPages ?? Math.max(1, Math.ceil((pageInfo.total ?? rows.length) / 20));

	const runAction = async ({ purchaseReturn, action, reason }) => {
		const id = purchaseReturn.id ?? purchaseReturn._id;
		try {
			if (action === "approve") await supermarketApi.approvePurchaseReturn(id);
			else if (action === "reject") await supermarketApi.rejectPurchaseReturn(id, reason);
			else if (action === "cancel") await supermarketApi.cancelPurchaseReturn(id, reason);
			else if (action === "submit") await supermarketApi.submitPurchaseReturn(id);
			setConfirming(null);
			const messages = { approve: "Purchase return approved — debit note issued.", reject: "Purchase return rejected.", cancel: "Purchase return cancelled.", submit: "Purchase return submitted for approval." };
			notify(messages[action]);
			returns.reload();
		} catch (error) {
			setConfirming(null);
			notify(apiErrorMessage(error, `Could not ${action} the purchase return.`), true);
		}
	};

	return (
		<>
			<PageHeader title="Purchase returns" subtitle="Vendor returns and debit notes with maker-checker approval." actions={<button type="button" className={buttonPrimary} onClick={() => setCreating(true)}>+ New purchase return</button>} />
			<div className="mb-3">
				<select aria-label="Status filter" className={`${inputClass} w-52`} value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
					<option value="">All statuses</option>
					<option value="DRAFT">Draft</option>
					<option value="AWAITING_APPROVAL">Awaiting approval</option>
					<option value="APPROVED">Approved</option>
					<option value="REJECTED">Rejected</option>
					<option value="CANCELLED">Cancelled</option>
				</select>
			</div>
			{returns.isLoading ? <LoadingState /> : returns.error ? <ErrorState message={returns.error} onRetry={returns.reload} /> : rows.length === 0 ? (
				<EmptyState title="No purchase returns yet." hint="Create one from a goods receipt to return damaged or excess stock to a vendor." />
			) : (
				<>
					<DataTable
						rows={rows}
						keyOf={(row) => row.id ?? row._id}
						columns={[
							{ key: "returnNumber", label: "Return", render: (row) => <span className="font-semibold">{row.returnNumber ?? row.reference ?? row.id}</span> },
							{ key: "supplier", label: "Supplier", render: (row) => row.supplierName ?? row.supplier?.name ?? "—" },
							{ key: "receipt", label: "Receipt", render: (row) => row.receiptNumber ?? row.goodsReceipt?.receiptNumber ?? "—" },
							{ key: "debitNote", label: "Debit note", render: (row) => row.debitNoteReference ?? "—" },
							{ key: "total", label: "Total", align: "right", render: (row) => money(row.totalAmount) },
							{ key: "status", label: "Status", render: (row) => <StatusBadge value={row.status} /> },
							{ key: "createdAt", label: "Created", render: (row) => formatDateTime(row.createdAt) },
							{ key: "actions", label: "Actions", align: "right", render: (row) => {
								const statusValue = String(row.status).toUpperCase();
								return (
									<span className="flex justify-end gap-1.5">
										<button type="button" className={buttonSecondary} onClick={() => setDetailFor(row)}>Detail</button>
										{statusValue === "DRAFT" && <button type="button" className={buttonPrimary} onClick={() => runAction({ purchaseReturn: row, action: "submit" })}>Submit</button>}
										{statusValue === "AWAITING_APPROVAL" && row.canApprove !== false && <button type="button" className={buttonPrimary} onClick={() => setConfirming({ purchaseReturn: row, action: "approve" })}>Approve</button>}
										{statusValue === "AWAITING_APPROVAL" && <button type="button" className={buttonDanger} onClick={() => setConfirming({ purchaseReturn: row, action: "reject" })}>Reject</button>}
										{(statusValue === "DRAFT" || statusValue === "AWAITING_APPROVAL") && row.canCancel !== false && <button type="button" className={buttonDanger} onClick={() => setConfirming({ purchaseReturn: row, action: "cancel" })}>Cancel</button>}
									</span>
								);
							} },
						]}
					/>
					<Pagination page={page} totalPages={totalPages} onChange={setPage} />
				</>
			)}

			{creating && <NewPurchaseReturnModal onClose={() => setCreating(false)} onSaved={(message) => { setCreating(false); notify(message); returns.reload(); }} />}
			{detailFor && <PurchaseReturnDrawer purchaseReturn={detailFor} onClose={() => setDetailFor(null)} />}
			{confirming && (confirming.action === "approve" ? (
				<ConfirmDialog
					title="Approve purchase return"
					message="Approving deducts the returned stock, issues a vendor debit note (DN-XXXXXX), and posts an AP debit. Maker-checker: you cannot approve a return you created or submitted."
					confirmLabel="Approve"
					onConfirm={() => runAction(confirming)}
					onCancel={() => setConfirming(null)}
				/>
			) : (
				<ReasonActionModal
					title={confirming.action === "reject" ? "Reject purchase return" : "Cancel purchase return"}
					action={confirming.action}
					onClose={() => setConfirming(null)}
					onConfirm={(reason) => runAction({ ...confirming, reason })}
				/>
			))}
		</>
	);
}

// Creating a return starts from a goods receipt — fetch the context, pick items and quantities.
function NewPurchaseReturnModal({ onClose, onSaved }) {
	const [receiptId, setReceiptId] = useState("");
	const [context, setContext] = useState(null);
	const [lines, setLines] = useState({});
	const [reason, setReason] = useState("");
	const [notes, setNotes] = useState("");
	const [submitForApproval, setSubmitForApproval] = useState(true);
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	const loadContext = async () => {
		setError("");
		setContext(null);
		setLines({});
		if (!receiptId) return;
		try {
			const payload = await supermarketApi.purchaseReturnContext({ receiptId });
			setContext(unwrapObject(payload, ["context", "receipt"]));
		} catch (loadError) { setError(apiErrorMessage(loadError, "Could not load the goods receipt context.")); }
	};

	const items = unwrap(context, ["items", "lines"]);

	const submit = async (event) => {
		event.preventDefault();
		setError("");
		setBusy(true);
		try {
			await supermarketApi.createPurchaseReturn({
				goodsReceiptId: receiptId,
				reason: reason,
				notes: notes || undefined,
				status: submitForApproval ? "AWAITING_APPROVAL" : "DRAFT",
				items: items
					.filter((item) => Number(lines[item.id ?? item._id] ?? 0) > 0)
					.map((item) => ({
						goodsReceiptItemId: item.id ?? item._id,
						returnQuantity: Number(lines[item.id ?? item._id]),
						batchNumber: item.batchNumber || undefined,
						reason: reason,
					})),
			});
			onSaved(submitForApproval ? "Purchase return submitted for approval." : "Purchase return draft saved.");
		} catch (submitError) { setError(apiErrorMessage(submitError, "Could not create the purchase return.")); }
		finally { setBusy(false); }
	};

	return (
		<Modal wide title="New purchase return" onClose={onClose} footer={
			<button type="submit" form="pr-form" disabled={busy || !context} className={buttonPrimary}>{busy ? "Saving…" : "Create return"}</button>
		}>
			<form id="pr-form" onSubmit={submit} className="space-y-3">
				{error && <p role="alert" className="rounded-[7px] bg-[#fff1ef] px-3 py-2 text-[10px] text-[#a33a32]">{error}</p>}
				<div className="flex items-end gap-2">
					<FormField label="Goods receipt ID / number" required><input required className={inputClass} value={receiptId} onChange={(event) => setReceiptId(event.target.value)} placeholder="e.g. GRN-2026-0042 or uuid" /></FormField>
					<button type="button" className={buttonSecondary} disabled={!receiptId || busy} onClick={loadContext}>Load receipt</button>
				</div>
				{context && (
					<>
						<p className="text-[10px] text-[#62717c]">Receipt {context.receiptNumber ?? receiptId} — supplier {context.supplierName ?? context.supplier?.name ?? "—"}</p>
						<div className="space-y-2">
							{items.map((item) => {
								const id = item.id ?? item._id;
								const available = Number(item.availableToReturn ?? item.acceptedQuantity ?? 0);
								return (
									<div key={id} className="grid grid-cols-[2fr_1fr_1fr] items-end gap-2 rounded-[8px] border border-[#eef1f3] p-2 text-[10px]">
										<div>
											<p className="font-semibold">{item.productName ?? item.productId}</p>
											<p className="text-[#82909a]">Accepted {compact(item.acceptedQuantity)} · already returned {compact(item.alreadyReturnedQuantity)} · available {compact(available)}</p>
										</div>
										<FormField label="Return qty"><input type="number" min="0" max={available} step="0.01" className={inputClass} value={lines[id] ?? ""} onChange={(event) => setLines((current) => ({ ...current, [id]: event.target.value }))} /></FormField>
										<p className="pb-2 text-[#82909a]">Unit cost {money(item.unitCost)}</p>
									</div>
								);
							})}
						</div>
						<FormField label="Reason" required><input required className={inputClass} value={reason} onChange={(event) => setReason(event.target.value)} /></FormField>
						<FormField label="Notes"><textarea rows={2} className={inputClass} value={notes} onChange={(event) => setNotes(event.target.value)} /></FormField>
						<label className="flex items-center gap-2 text-[10px]"><input type="checkbox" checked={submitForApproval} onChange={(event) => setSubmitForApproval(event.target.checked)} className="h-4 w-4 accent-[#079b78]" />Submit for approval immediately (uncheck to save as draft)</label>
					</>
				)}
			</form>
		</Modal>
	);
}

function PurchaseReturnDrawer({ purchaseReturn, onClose }) {
	const detail = useResource(() => supermarketApi.purchaseReturn(purchaseReturn.id ?? purchaseReturn._id), []);
	const data = unwrapObject(detail.data, ["return", "purchaseReturn"]);
	const items = unwrap(detail.data, ["items", "lineItems"]);
	return (
		<Drawer title={`Purchase return ${data?.returnNumber ?? purchaseReturn.returnNumber ?? ""}`} onClose={onClose}>
			{detail.isLoading ? <LoadingState /> : detail.error ? <ErrorState message={detail.error} onRetry={detail.reload} /> : (
				<div className="space-y-3 text-[11px]">
					<div className="flex items-center gap-2"><StatusBadge value={data?.status ?? purchaseReturn.status} /><span className="text-[#82909a]">{formatDateTime(data?.createdAt ?? purchaseReturn.createdAt)}</span></div>
					<p><span className="font-semibold">Supplier:</span> {data?.supplierName ?? "—"} · <span className="font-semibold">Receipt:</span> {data?.receiptNumber ?? "—"}</p>
					{data?.debitNoteReference && <p><span className="font-semibold">Debit note:</span> {data.debitNoteReference}</p>}
					<DataTable
						empty="No line items."
						rows={items}
						keyOf={(row, index) => row.id ?? index}
						columns={[
							{ key: "product", label: "Product", render: (row) => row.productName ?? row.productId },
							{ key: "qty", label: "Return qty", align: "right", render: (row) => compact(row.returnQuantity) },
							{ key: "batch", label: "Batch", render: (row) => row.batchNumber ?? "—" },
							{ key: "reason", label: "Reason", render: (row) => row.reason ?? "—" },
						]}
					/>
					<p className="text-right text-[12px] font-bold">Total: {money(data?.totalAmount)}</p>
					{data?.reason && <p><span className="font-semibold">Reason:</span> {data.reason}</p>}
				</div>
			)}
		</Drawer>
	);
}

// Reject / Cancel require a non-empty reason per the updated handoff Module 9b.
function ReasonActionModal({ title, action, onClose, onConfirm }) {
	const [reason, setReason] = useState("");
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	return (
		<Modal title={title} onClose={onClose} footer={
			<>
				<button type="button" className={buttonSecondary} onClick={onClose}>Back</button>
				<button type="submit" form="reason-form" disabled={busy} className={action === "reject" ? buttonDanger : buttonSecondary}>{busy ? "Working…" : action === "reject" ? "Reject" : "Cancel return"}</button>
			</>
		}>
			<form id="reason-form" onSubmit={async (event) => {
				event.preventDefault();
				setError("");
				setBusy(true);
				try { await onConfirm(reason); }
				catch (confirmError) { setError(apiErrorMessage(confirmError, "Could not complete the action.")); }
				finally { setBusy(false); }
			}} className="space-y-3">
				{error && <p role="alert" className="rounded-[7px] bg-[#fff1ef] px-3 py-2 text-[10px] text-[#a33a32]">{error}</p>}
				<p className="text-[11px] text-[#425362]">A reason is required and recorded in the audit trail.</p>
				<FormField label="Reason" required><input required className={inputClass} value={reason} onChange={(event) => setReason(event.target.value)} /></FormField>
			</form>
		</Modal>
	);
}
