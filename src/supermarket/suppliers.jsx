import { useState } from "react";
import { supermarketApi, apiErrorMessage } from "../API/supermarket.js";
import {
	PageHeader, LoadingState, ErrorState, DataTable, Pagination, Modal, FormField, inputClass, SearchInput, buttonPrimary, buttonSecondary, money, useResource, unwrap, unwrapObject,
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
		const gstin = String(form.gstin || "").trim();
		if (gstin && gstin.length !== 15) {
			setError("GSTIN must be exactly 15 characters.");
			return;
		}
		setBusy(true);
		const body = {
			...form,
			gstin,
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
					<FormField label="GSTIN" hint="If provided, enter exactly 15 characters."><input maxLength={15} className={inputClass} value={form.gstin} onChange={(event) => setForm({ ...form, gstin: event.target.value })} /></FormField>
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
