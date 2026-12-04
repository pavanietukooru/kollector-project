import { useState } from "react";
import { supermarketApi, apiErrorMessage } from "../API/supermarket.js";
import {
	PageHeader, LoadingState, ErrorState, EmptyState, DataTable, Pagination, Modal, Drawer, ConfirmDialog, FormField, inputClass, StatusBadge, buttonPrimary, buttonSecondary, buttonDanger, money, compact, formatDateTime, useResource, unwrap, unwrapObject,
} from "./ui.jsx";
// ---------------------------------------------------------------- Purchase Returns (updated handoff Module 9b — now IMPLEMENTED)
// Maker-Checker: creator/submitter cannot approve (backend enforces via canApprove flag).
export function PurchaseReturnsScreen({ notify, branchId, route }) {
	const [page, setPage] = useState(1);
	const [status, setStatus] = useState("");
	const [creating, setCreating] = useState(() => route === "/purchases/returns/new");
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
					<option value="">All status</option>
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
