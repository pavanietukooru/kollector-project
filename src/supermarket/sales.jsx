import { useState } from "react";
import { supermarketApi, apiErrorMessage } from "../API/supermarket.js";
import {
	PageHeader, LoadingState, ErrorState, EmptyState, DataTable, Pagination, Modal, Drawer, ConfirmDialog, FormField, inputClass, StatusBadge, SearchInput, buttonPrimary, buttonSecondary, buttonDanger, money, compact, formatDateTime, useResource, unwrap, unwrapObject,
} from "./ui.jsx";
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
					<option value="">All status</option>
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
					<option value="">All status</option>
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
					<option value="">All status</option>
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
