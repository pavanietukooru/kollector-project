import { useState } from "react";
import { supermarketApi, apiErrorMessage } from "../API/supermarket.js";
import {
	PageHeader, LoadingState, ErrorState, DataTable, Pagination, Modal, FormField, inputClass, StatusBadge, SearchInput, buttonPrimary, buttonSecondary, money, formatDate, useResource, unwrap, unwrapObject,
} from "./ui.jsx";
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
					<option value="">All status</option>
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
					<option value="">All status</option>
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
