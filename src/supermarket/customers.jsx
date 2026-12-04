import { useState } from "react";
import { supermarketApi, apiErrorMessage } from "../API/supermarket.js";
import {
	PageHeader, KpiCard, LoadingState, ErrorState, DataTable, Pagination, Modal, Drawer, FormField, inputClass, SearchInput, StatusBadge, buttonPrimary, useResource, unwrap, unwrapObject,
} from "./ui.jsx";
// ---------------------------------------------------------------- Customers
export function CustomersScreen({ notify }) {
	const [search, setSearch] = useState("");
	const [status, setStatus] = useState("");
	const [page, setPage] = useState(1);
	const [adding, setAdding] = useState(false);
	const [profileFor, setProfileFor] = useState(null);
	const customers = useResource(() => supermarketApi.customers({
		page,
		limit: 20,
		search: search || undefined,
		status: status || undefined,
		hasKhata: true,
	}), [page, search, status]);
	const rows = unwrap(customers.data, ["customers", "items"]);
	const pageInfo = unwrapObject(customers.data, ["pagination", "pageInfo"]) || {};
	const totalPages = pageInfo.totalPages ?? Math.max(1, Math.ceil((pageInfo.total ?? rows.length) / 20));
	const responseData = customers.data?.data ?? customers.data?.result ?? customers.data ?? {};
	const summary = responseData.summary ?? responseData.totals ?? responseData.metrics ?? {};
	const totalOwed = readSummaryAmount(summary, ["owedByCustomers", "totalOwed", "totalOutstanding"], () =>
		rows.reduce((total, row) => total + readCustomerAmount(row, ["owes", "outstanding", "outstandingBalance"]), 0));
	const totalOverdue = readSummaryAmount(summary, ["overdue", "overdueAmount", "totalOverdue"], () =>
		rows.reduce((total, row) => total + readCustomerAmount(row, ["overdue", "overdueAmount"]), 0));
	const accountCount = summary.accountCount ?? summary.totalAccounts ?? pageInfo.total ?? rows.length;
	const blockedCount = summary.blockedAccounts ?? summary.accountsBlockedForNewCredit ?? rows.filter((row) =>
		Boolean((row.creditAccount ?? row.khata ?? row).isBlockedForNewCredit),
	).length;
	return (
		<>
			<PageHeader title="Customers" actions={<button type="button" className={buttonPrimary} onClick={() => setAdding(true)}>+ Open credit account</button>} />
			<div className="mb-3 flex flex-wrap items-center gap-2">
				<div role="group" aria-label="Filter customers by credit account status" className="flex items-center gap-0.5 rounded-[8px] border border-[#dce4e9] bg-[#f4f7f9] p-1">
					{[
						{ value: "", label: "All" },
						{ value: "ACTIVE", label: "Active" },
						{ value: "SUSPENDED", label: "Suspended" },
						{ value: "CLOSED", label: "Closed" },
					].map((option) => (
						<button
							key={option.value}
							type="button"
							aria-pressed={status === option.value}
							onClick={() => { setStatus(option.value); setPage(1); }}
							className={`rounded-[6px] px-3 py-1.5 text-[10px] font-semibold ${status === option.value ? "bg-white text-[#17212b] shadow-sm" : "text-[#62717c] hover:bg-white/70"}`}
						>{option.label}</button>
					))}
				</div>
				<SearchInput value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search by name or mobile" className="w-64" />
			</div>
			{customers.isLoading ? <LoadingState /> : customers.error ? <ErrorState message={customers.error} onRetry={customers.reload} /> : (
				<>
					<div className="mb-3 grid max-w-[460px] grid-cols-1 gap-2 sm:grid-cols-2">
						<KpiCard label="Owed by customers" value={formatRupees(totalOwed)} hint={`${accountCount} accounts`} />
						<KpiCard label="Overdue" value={formatRupees(totalOverdue)} hint={`${blockedCount} accounts blocked for new credit`} />
					</div>
					<DataTable
						rows={rows}
						keyOf={(row, index) => row.id ?? row._id ?? row.customerId ?? index}
						columns={[
							{ key: "customer", label: "Customer", render: (row) => (
								<div>
									<button type="button" className="font-semibold text-[#17212b] hover:text-[#067f64]" onClick={() => setProfileFor(row)}>{row.name ?? row.fullName ?? "Customer"}</button>
									<p className="mt-0.5 text-[9px] text-[#82909a]">{maskedPhone(row.maskedPhone ?? row.phoneMasked ?? row.phone)}</p>
								</div>
							) },
							{ key: "state", label: "State", render: (row) => <StatusBadge value={(row.creditAccount ?? row.khata ?? row).status ?? row.status} /> },
							{ key: "owes", label: "Owes", align: "right", render: (row) => formatRupees(readCustomerAmount(row, ["owes", "outstanding", "outstandingBalance"])) },
							{ key: "overdue", label: "Overdue", align: "right", render: (row) => (
								<span className={readCustomerAmount(row, ["overdue", "overdueAmount"]) > 0 ? "font-semibold text-[#a33a32]" : ""}>
									{formatRupees(readCustomerAmount(row, ["overdue", "overdueAmount"]))}
								</span>
							) },
							{ key: "available", label: "Available", align: "right", render: (row) => formatRupees(readCustomerAmount(row, ["available", "availableCredit"])) },
							{ key: "limit", label: "Limit", align: "right", render: (row) => formatRupees(readCustomerAmount(row, ["creditLimit", "limit"])) },
							{ key: "creditDays", label: "Credit days", render: (row) => `${readCustomerAmount(row, ["creditDays", "days"]) || 0} days` },
							{ key: "oldestDue", label: "Oldest due", render: (row) => formatOldestDue(row.oldestDue ?? row.oldestDueDate ?? (row.creditAccount ?? row.khata)?.oldestDueDate) },
						]}
					/>
					<Pagination page={page} totalPages={totalPages} onChange={setPage} />
					<p className="mt-2 text-[9px] leading-4 text-[#82909a]">Each credit sale is due its account’s credit days after it was made; changing the credit days later applies to new sales only. Customer dues and ageing are in Reports.</p>
				</>
			)}
			{adding && <AddCustomerModal onClose={() => setAdding(false)} onSaved={(message) => { setAdding(false); notify(message); customers.reload(); }} />}
			{profileFor && <CustomerProfileDrawer customer={profileFor} onClose={() => setProfileFor(null)} />}
		</>
	);
}

function readCustomerAmount(row, keys) {
	const account = row.creditAccount ?? row.khata ?? {};
	for (const source of [row, account]) {
		for (const key of keys) {
			const value = Number(source?.[key]);
			if (source?.[key] !== undefined && source?.[key] !== null && Number.isFinite(value)) return value;
		}
	}
	return 0;
}

function readSummaryAmount(summary, keys, fallback) {
	for (const key of keys) {
		const value = Number(summary?.[key]);
		if (summary?.[key] !== undefined && summary?.[key] !== null && Number.isFinite(value)) return value;
	}
	return fallback();
}

function formatRupees(value) {
	const amount = Number(value);
	return `₹${(Number.isFinite(amount) ? amount : 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

function maskedPhone(value) {
	if (!value) return "—";
	const digits = String(value).replace(/\D/g, "");
	if (digits.length < 6) return String(value);
	return `${digits.slice(0, 2)}•••${digits.slice(-3)}`;
}

function formatOldestDue(value) {
	if (!value) return "—";
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return String(value);
	return date.toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short", year: "numeric" });
}

function AddCustomerModal({ onClose, onSaved }) {
	const [form, setForm] = useState({ name: "", phone: "", email: "", address: "", notes: "", creditLimit: "", creditDays: "" });
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	const submit = async (event) => {
		event.preventDefault();
		setError("");
		setBusy(true);
		try {
			await supermarketApi.createCustomer({
				...form,
				creditLimit: Number(form.creditLimit),
				creditDays: Number(form.creditDays),
			});
			onSaved("Customer added.");
		} catch (submitError) { setError(apiErrorMessage(submitError, "Could not add the customer.")); }
		finally { setBusy(false); }
	};
	return (
		<Modal title="Open credit account" onClose={onClose} footer={
			<button type="submit" form="customer-form" disabled={busy} className={buttonPrimary}>{busy ? "Saving…" : "Save"}</button>
		}>
			<form id="customer-form" onSubmit={submit} className="space-y-3">
				{error && <p role="alert" className="rounded-[7px] bg-[#fff1ef] px-3 py-2 text-[10px] text-[#a33a32]">{error}</p>}
				<FormField label="Name" required><input required className={inputClass} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></FormField>
				<FormField label="Phone" required><input required type="tel" className={inputClass} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></FormField>
				<FormField label="Email"><input type="email" className={inputClass} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></FormField>
				<FormField label="Address"><textarea rows={2} className={inputClass} value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} /></FormField>
				<FormField label="Notes"><textarea rows={2} className={inputClass} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></FormField>
				<div className="grid grid-cols-2 gap-3">
					<FormField label="Credit limit (₹)" required><input required type="number" min="0" step="0.01" className={inputClass} value={form.creditLimit} onChange={(event) => setForm({ ...form, creditLimit: event.target.value })} /></FormField>
					<FormField label="Credit days" required><input required type="number" min="0" step="1" className={inputClass} value={form.creditDays} onChange={(event) => setForm({ ...form, creditDays: event.target.value })} /></FormField>
				</div>
			</form>
		</Modal>
	);
}
function CustomerProfileDrawer({ customer, onClose }) {
	const id = customer.id ?? customer._id;
	const profile = useResource(() => supermarketApi.customer(id), [id]);
	const data = unwrapObject(profile.data, ["customer", "profile"]);
	return (
		<Drawer title={data?.name ?? customer.name ?? "Customer"} onClose={onClose}>
			{profile.isLoading ? <LoadingState /> : profile.error ? <ErrorState message={profile.error} onRetry={profile.reload} /> : (
				<div className="space-y-4 text-[11px]">
					<div className="rounded-[10px] border border-[#dce4e9] p-3">
						<p><span className="font-semibold">Phone:</span> {data?.phone ?? customer.phone ?? "—"}</p>
						<p><span className="font-semibold">Email:</span> {data?.email ?? customer.email ?? "—"}</p>
						{(data?.address ?? customer.address) && <p><span className="font-semibold">Address:</span> {data?.address ?? customer.address}</p>}
					</div>
				</div>
			)}
		</Drawer>
	);
}
