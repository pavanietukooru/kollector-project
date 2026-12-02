import { useState } from "react";
import { supermarketApi, apiErrorMessage, downloadBase64Export } from "../API/supermarket.js";
import {
	PageHeader, LoadingState, ErrorState, EmptyState, DataTable, Pagination,
	Modal, Drawer, ConfirmDialog, FormField, inputClass, StatusBadge, SearchInput,
	buttonPrimary, buttonSecondary, buttonDanger, money, compact, formatDate, formatDateTime,
	useResource, unwrap, unwrapObject,
} from "./ui.jsx";
// ---------------------------------------------------------------- Customers & Khata
export function CustomersScreen({ notify }) {
	const [search, setSearch] = useState("");
	const [page, setPage] = useState(1);
	const [adding, setAdding] = useState(false);
	const [profileFor, setProfileFor] = useState(null);
	const customers = useResource(() => supermarketApi.customers({ page, limit: 20, search: search || undefined }), [page, search]);
	const rows = unwrap(customers.data, ["customers", "items"]);
	const pageInfo = unwrapObject(customers.data, ["pagination", "pageInfo"]) || {};
	const totalPages = pageInfo.totalPages ?? Math.max(1, Math.ceil((pageInfo.total ?? rows.length) / 20));
	return (
		<>
			<PageHeader title="Customers" subtitle="Customer directory and credit (khata) accounts." actions={<button type="button" className={buttonPrimary} onClick={() => setAdding(true)}>+ Add customer</button>} />
			<div className="mb-3"><SearchInput value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search by name, phone or email" className="w-64" /></div>
			{customers.isLoading ? <LoadingState /> : customers.error ? <ErrorState message={customers.error} onRetry={customers.reload} /> : (
				<>
					<DataTable
						rows={rows}
						keyOf={(row) => row.id ?? row._id}
						columns={[
							{ key: "name", label: "Customer", render: (row) => <span className="font-semibold">{row.name ?? row.fullName}</span> },
							{ key: "phone", label: "Phone" },
							{ key: "email", label: "Email" },
							{ key: "credit", label: "Credit account", render: (row) => row.creditAccount?.enabled ? <StatusBadge value="ACTIVE" /> : <StatusBadge value="NONE" /> },
							{ key: "balance", label: "Khata balance", align: "right", render: (row) => money(row.creditAccount?.currentBalance ?? row.creditBalance ?? 0) },
							{ key: "actions", label: "", align: "right", render: (row) => <button type="button" className={buttonSecondary} onClick={() => setProfileFor(row)}>Profile</button> },
						]}
					/>
					<Pagination page={page} totalPages={totalPages} onChange={setPage} />
				</>
			)}
			{adding && <AddCustomerModal onClose={() => setAdding(false)} onSaved={(message) => { setAdding(false); notify(message); customers.reload(); }} />}
			{profileFor && <CustomerProfileDrawer customer={profileFor} onClose={() => setProfileFor(null)} notify={notify} onChanged={customers.reload} />}
		</>
	);
}
function AddCustomerModal({ onClose, onSaved }) {
	// Handoff Module 15: { name, phone, email, address, notes }.
	const [form, setForm] = useState({ name: "", phone: "", email: "", address: "", notes: "" });
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	const submit = async (event) => {
		event.preventDefault();
		setError("");
		setBusy(true);
		try {
			await supermarketApi.createCustomer({
				...form,
				creditLimit: form.creditLimit === "" ? 0 : Number(form.creditLimit || 0),
				creditDays: form.creditDays === "" ? 0 : Math.round(Number(form.creditDays || 0)),
			});
			onSaved("Customer added.");
		} catch (submitError) { setError(apiErrorMessage(submitError, "Could not add the customer.")); }
		finally { setBusy(false); }
	};
	return (
		<Modal title="Add customer" onClose={onClose} footer={
			<button type="submit" form="customer-form" disabled={busy} className={buttonPrimary}>{busy ? "Saving…" : "Save"}</button>
		}>
			<form id="customer-form" onSubmit={submit} className="space-y-3">
				{error && <p role="alert" className="rounded-[7px] bg-[#fff1ef] px-3 py-2 text-[10px] text-[#a33a32]">{error}</p>}
				<FormField label="Name" required><input required className={inputClass} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></FormField>
				<FormField label="Phone" required><input required type="tel" className={inputClass} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></FormField>
				<FormField label="Email"><input type="email" className={inputClass} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></FormField>
				<FormField label="Address"><textarea rows={2} className={inputClass} value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} /></FormField>
				<FormField label="Notes"><textarea rows={2} className={inputClass} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></FormField>
			</form>
		</Modal>
	);
}
function CustomerProfileDrawer({ customer, onClose, notify, onChanged }) {
	const id = customer.id ?? customer._id;
	const profile = useResource(() => supermarketApi.customer(id), [id]);
	const data = unwrapObject(profile.data, ["customer", "profile"]);
	const credit = data?.creditAccount ?? {};
	const [modal, setModal] = useState(null); // "limit" | "settle" | "close" | "toggle"
	const [ledgerOpen, setLedgerOpen] = useState(false);
	const creditStatus = String(credit?.status ?? (credit?.enabled ? "ACTIVE" : "INACTIVE")).toUpperCase();
	const actions = [
		creditStatus === "ACTIVE"
			? { key: "toggle", label: "Suspend credit", danger: true }
			: { key: "toggle", label: "Activate credit", danger: false },
		creditStatus === "ACTIVE" && { key: "limit", label: "Adjust credit limit" },
		creditStatus === "ACTIVE" && { key: "settle", label: "Settle khata balance" },
		creditStatus === "ACTIVE" && { key: "ledger", label: "Transaction statement" },
		creditStatus !== "CLOSED" && { key: "close", label: "Close khata account", danger: true },
	].filter(Boolean);
	const runCreditAction = async (key, body) => {
		try {
			// Updated handoff Module 16 routes:
			// PATCH /customers/:id/limit { creditLimit, creditDays, reason }
			// POST /customers/:id/payments { amount, paymentMethod, reference, notes } (idempotency)
			// POST /customers/:id/suspend | /reactivate | /close { reason }
			if (key === "toggle") {
				if (creditStatus === "ACTIVE") await supermarketApi.suspendCreditAccount(id, "Suspended from owner web");
				else await supermarketApi.reactivateCreditAccount(id, "Reactivated from owner web");
			}
			else if (key === "limit") await supermarketApi.setCreditLimit(id, body);
			else if (key === "settle") await supermarketApi.recordCustomerPayment(id, body);
			else if (key === "close") await supermarketApi.closeCreditAccount(id, "Closed from owner web");
			setModal(null);
			notify("Credit account updated.");
			profile.reload();
			onChanged?.();
		} catch (error) {
			setModal(null);
			notify(apiErrorMessage(error, "Could not update the credit account."), true);
		}
	};
	return (
		<Drawer title={data?.name ?? customer.name ?? "Customer"} onClose={onClose}>
			{profile.isLoading ? <LoadingState /> : profile.error ? <ErrorState message={profile.error} onRetry={profile.reload} /> : (
				<div className="space-y-4 text-[11px]">
					<div className="rounded-[10px] border border-[#dce4e9] p-3">
						<p><span className="font-semibold">Phone:</span> {data?.phone ?? customer.phone ?? "—"}</p>
						<p><span className="font-semibold">Email:</span> {data?.email ?? customer.email ?? "—"}</p>
						<p className="mt-2 flex items-center gap-2">
							<span className="font-semibold">Khata:</span>
							<StatusBadge value={creditStatus} />
							<span className="font-bold">{money(credit?.currentBalance ?? data?.currentBalance ?? 0)}</span>
							<span className="text-[#82909a]">limit {money(credit?.creditLimit ?? data?.creditLimit ?? 0)}</span>
							<span className="text-[#82909a]">available {money(credit?.availableCredit ?? data?.availableCredit ?? 0)}</span>
						</p>
					</div>
					<div className="flex flex-wrap gap-2">
						{actions.map((action) => (
							<button key={action.key} type="button" className={action.danger ? buttonDanger : buttonSecondary} onClick={() => (action.key === "ledger" ? setLedgerOpen(true) : setModal(action.key))}>{action.label}</button>
						))}
					</div>
					{modal === "limit" && <CreditLimitModal credit={credit} onClose={() => setModal(null)} onSave={(body) => runCreditAction("limit", body)} />}
					{modal === "settle" && <SettleKhataModal credit={credit} onClose={() => setModal(null)} onSave={(body) => runCreditAction("settle", body)} />}
					{modal === "toggle" && (
						<ConfirmDialog
							title={creditStatus === "ACTIVE" ? "Suspend credit account" : "Reactivate credit account"}
							message={creditStatus === "ACTIVE" ? "Suspend credit purchases for this customer?" : "Reactivate the khata (credit) account for this customer?"}
							confirmLabel={creditStatus === "ACTIVE" ? "Suspend" : "Reactivate"}
							danger={creditStatus === "ACTIVE"}
							onConfirm={() => runCreditAction("toggle")}
							onCancel={() => setModal(null)}
						/>
					)}
					{modal === "close" && (
						<ConfirmDialog
							title="Close khata account"
							message={Number(credit?.currentBalance ?? credit?.owes ?? 0) !== 0
								? `Balance is ${money(credit?.currentBalance ?? credit?.owes)} — the account must be settled before it can be closed.`
								: "Permanently close this credit account? This cannot be undone."}
							confirmLabel="Close account"
							danger
							onConfirm={() => runCreditAction("close", { reason: "Closed from owner web" })}
							onCancel={() => setModal(null)}
						/>
					)}
					{ledgerOpen && <KhataLedgerDrawer customerId={id} onClose={() => setLedgerOpen(false)} />}
				</div>
			)}
		</Drawer>
	);
}
function CreditLimitModal({ credit, onClose, onSave }) {
	const [limit, setLimit] = useState(String(credit?.creditLimit ?? ""));
	const [reason, setReason] = useState("");
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	return (
		<Modal title="Adjust credit limit" onClose={onClose} footer={<button type="submit" form="limit-form" disabled={busy} className={buttonPrimary}>{busy ? "Saving…" : "Save"}</button>}>
			<form id="limit-form" onSubmit={(event) => { event.preventDefault(); setError(""); setBusy(true); onSave({ creditLimit: Number(limit), reason: reason || undefined }).catch(() => setBusy(false)); }} className="space-y-3">
				{error && <p role="alert" className="text-[10px] text-[#a33a32]">{error}</p>}
				<FormField label="New credit limit ₹" required><input required type="number" min="0" step="0.01" className={inputClass} value={limit} onChange={(event) => setLimit(event.target.value)} /></FormField>
				<FormField label="Reason" hint="Recorded in the credit audit trail."><input className={inputClass} value={reason} onChange={(event) => setReason(event.target.value)} /></FormField>
			</form>
		</Modal>
	);
}
function SettleKhataModal({ credit, onClose, onSave }) {
	const balance = Number(credit?.currentBalance ?? 0);
	const [amount, setAmount] = useState(String(Math.abs(balance)));
	const [paymentMethod, setPaymentMethod] = useState("CASH");
	const [reference, setReference] = useState("");
	const [notes, setNotes] = useState("");
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	return (
		<Modal title="Settle khata balance" onClose={onClose} footer={<button type="submit" form="settle-form" disabled={busy} className={buttonPrimary}>{busy ? "Recording…" : "Settle"}</button>}>
			<form id="settle-form" onSubmit={(event) => { event.preventDefault(); setError(""); setBusy(true); onSave({ amount: Number(amount), paymentMethod, reference: reference || undefined, notes: notes || undefined }).catch(() => setBusy(false)); }} className="space-y-3">
				{error && <p role="alert" className="text-[10px] text-[#a33a32]">{error}</p>}
				<p className="rounded-[7px] bg-[#f4f7f9] px-3 py-2">Current balance: <strong>{money(balance)}</strong></p>
				<FormField label="Settlement amount ₹" required><input required type="number" min="0.01" step="0.01" className={inputClass} value={amount} onChange={(event) => setAmount(event.target.value)} /></FormField>
				<FormField label="Payment method" required>
					<select required className={inputClass} value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)}>
						{["CASH", "UPI", "BANK_TRANSFER", "CARD"].map((entry) => <option key={entry} value={entry}>{entry}</option>)}
					</select>
				</FormField>
				<FormField label="Reference"><input className={inputClass} value={reference} onChange={(event) => setReference(event.target.value)} /></FormField>
				<FormField label="Notes"><textarea rows={2} className={inputClass} value={notes} onChange={(event) => setNotes(event.target.value)} /></FormField>
			</form>
		</Modal>
	);
}
function KhataLedgerDrawer({ customerId, onClose }) {
	// Handoff: GET /supermarket/customers/credit/ledger?customerId=...&page&limit
	const ledger = useResource(() => supermarketApi.creditLedger({ customerId, page: 1, limit: 50 }), [customerId]);
	const rows = unwrap(ledger.data, ["ledger", "entries", "transactions", "items"]);
	return (
		<Drawer title="Khata statement" onClose={onClose}>
			{ledger.isLoading ? <LoadingState /> : ledger.error ? <ErrorState message={ledger.error} onRetry={ledger.reload} /> : rows.length === 0 ? <EmptyState title="No credit transactions." /> : (
				<ul className="space-y-2 text-[11px]">
					{rows.map((entry, index) => (
						<li key={entry.id ?? index} className="flex items-start justify-between gap-3 rounded-[7px] border border-[#eef1f3] px-3 py-2">
							<div>
								<p className="font-semibold">{entry.description ?? entry.type ?? "Transaction"}</p>
								<p className="text-[9px] text-[#82909a]">{formatDateTime(entry.createdAt ?? entry.at)}</p>
							</div>
							<span className={Number(entry.amount ?? 0) < 0 ? "font-bold text-[#067f64]" : "font-bold text-[#a33a32]"}>{money(Math.abs(entry.amount ?? 0))}</span>
						</li>
					))}
				</ul>
			)}
		</Drawer>
	);
}
// ---------------------------------------------------------------- Branches
export function BranchesScreen({ notify }) {
	const [search, setSearch] = useState("");
	const [status, setStatus] = useState("");
	const [dialog, setDialog] = useState(null); // null | "new" | branch
	const [hoursFor, setHoursFor] = useState(null);
	const branches = useResource(() => supermarketApi.branches({ page: 1, limit: 100, search: search || undefined, status: status || undefined }), [search, status]);
	const rows = unwrap(branches.data, ["branches", "items"]);
	const emptyHint = search || status
		? "No branches match the current filters. Clear the search or status filter to see all branches."
		: "No branches yet. Add your first store location to start tracking stock, sales and staff per branch.";
	return (
		<>
			<PageHeader
				title="Branches"
				subtitle="Store locations, operating hours, holidays and status."
				actions={<button type="button" className={buttonPrimary} onClick={() => setDialog("new")}>+ Add branch</button>}
			/>
			<div className="mb-3 flex flex-wrap gap-2">
				<SearchInput value={search} onChange={setSearch} placeholder="Search by name, code or city" className="w-60" />
				<select aria-label="Status filter" className={`${inputClass} w-40`} value={status} onChange={(event) => setStatus(event.target.value)}>
					<option value="">All statuses</option>
					<option value="ACTIVE">Active</option>
					<option value="INACTIVE">Inactive</option>
					<option value="PAUSED">Paused</option>
				</select>
			</div>
			{branches.isLoading ? <LoadingState /> : branches.error ? <ErrorState message={branches.error} onRetry={branches.reload} /> : rows.length === 0 ? (
				<EmptyState title="No branches found" hint={emptyHint} />
			) : (
				<DataTable
					rows={rows}
					keyOf={(row) => row.id ?? row._id}
					columns={[
						{ key: "name", label: "Branch", render: (row) => (
							<span className="flex items-center gap-1.5 font-semibold">{row.name ?? row.branchName}
								{(row.isMain ?? row.isPrimary ?? row.isHeadOffice) && <span className="rounded-full bg-[#e6f5f0] px-1.5 py-0.5 text-[7px] font-bold text-[#067f64]">MAIN</span>}
							</span>
						) },
						{ key: "code", label: "Code", render: (row) => row.code ?? row.branchCode ?? "—" },
						{ key: "location", label: "Location", render: (row) => [row.city, row.state, row.address].filter(Boolean).join(", ") || "—" },
						{ key: "phone", label: "Contact", render: (row) => row.phone ?? row.contactNumber ?? "—" },
						{ key: "hours", label: "Hours", render: (row) => `${row.opensAt ?? "—"} – ${row.closesAt ?? "—"}` },
						{ key: "status", label: "Status", render: (row) => <StatusBadge value={row.status} /> },
						{ key: "actions", label: "Actions", align: "right", render: (row) => (
							<span className="flex justify-end gap-1.5">
								<button type="button" className={buttonSecondary} onClick={() => setHoursFor(row)}>Hours</button>
								<button type="button" className={buttonSecondary} onClick={() => setDialog(row)}>Edit</button>
							</span>
						) },
					]}
				/>
			)}

			{dialog && <BranchForm branch={dialog === "new" ? null : dialog} onClose={() => setDialog(null)} onSaved={(message) => { setDialog(null); notify(message); branches.reload(); }} />}
			{hoursFor && <BranchHoursDrawer branch={hoursFor} onClose={() => setHoursFor(null)} notify={notify} onChanged={branches.reload} />}
		</>
	);
}
function BranchForm({ branch, onClose, onSaved }) {
	const [form, setForm] = useState({
		name: branch?.name ?? branch?.branchName ?? "",
		code: branch?.code ?? branch?.branchCode ?? "",
		address: branch?.address ?? "",
		city: branch?.city ?? "",
		state: branch?.state ?? "",
		phone: branch?.phone ?? branch?.contactNumber ?? "",
		opensAt: branch?.opensAt ?? "09:00",
		closesAt: branch?.closesAt ?? "21:00",
		status: branch?.status ?? "ACTIVE",
		isMain: Boolean(branch?.isMain ?? branch?.isPrimary ?? branch?.isHeadOffice),
	});
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	const submit = async (event) => {
		event.preventDefault();
		setError("");
		setBusy(true);
		try {
			if (branch) await supermarketApi.updateBranch(branch.id ?? branch._id, form);
			else await supermarketApi.createBranch(form);
			onSaved(branch ? "Branch updated." : "Branch created.");
		} catch (submitError) { setError(apiErrorMessage(submitError, "Could not save the branch.")); }
		finally { setBusy(false); }
	};
	return (
		<Modal title={branch ? `Edit branch — ${branch.name ?? branch.branchName}` : "Add branch"} onClose={onClose} footer={
			<>
				<button type="button" className={buttonSecondary} onClick={onClose}>Cancel</button>
				<button type="submit" form="branch-form" disabled={busy} className={buttonPrimary}>{busy ? "Saving…" : "Save"}</button>
			</>
		}>
			<form id="branch-form" onSubmit={submit} className="space-y-3">
				{error && <p role="alert" className="rounded-[7px] bg-[#fff1ef] px-3 py-2 text-[10px] text-[#a33a32]">{error}</p>}
				<div className="grid grid-cols-[1fr_auto] gap-3">
					<FormField label="Branch name" required><input required className={inputClass} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></FormField>
					<FormField label="Code"><input className={inputClass} value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} /></FormField>
				</div>
				<FormField label="Address" required><input required className={inputClass} value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} /></FormField>
				<div className="grid grid-cols-2 gap-3">
					<FormField label="City"><input className={inputClass} value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} /></FormField>
					<FormField label="State"><input className={inputClass} value={form.state} onChange={(event) => setForm({ ...form, state: event.target.value })} /></FormField>
				</div>
				<FormField label="Contact number"><input type="tel" className={inputClass} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></FormField>
				<div className="grid grid-cols-2 gap-3">
					<FormField label="Opens at" required><input required type="time" className={inputClass} value={form.opensAt} onChange={(event) => setForm({ ...form, opensAt: event.target.value })} /></FormField>
					<FormField label="Closes at" required><input required type="time" className={inputClass} value={form.closesAt} onChange={(event) => setForm({ ...form, closesAt: event.target.value })} /></FormField>
				</div>
				<div className="grid grid-cols-2 gap-3">
					<FormField label="Status">
						<select className={inputClass} value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
							<option value="ACTIVE">Active</option>
							<option value="INACTIVE">Inactive</option>
							<option value="PAUSED">Paused</option>
						</select>
					</FormField>
					<label className="flex items-end gap-2 pb-2 text-[10px] font-medium"><input type="checkbox" checked={form.isMain} onChange={(event) => setForm({ ...form, isMain: event.target.checked })} className="h-4 w-4 accent-[#079b78]" />Main branch / head office</label>
				</div>
			</form>
		</Modal>
	);
}
function BranchHoursDrawer({ branch, onClose, notify, onChanged }) {
	const id = branch.id ?? branch._id;
	const WEEK_DAYS = [
		{ dayOfWeek: 1, label: "Monday" },
		{ dayOfWeek: 2, label: "Tuesday" },
		{ dayOfWeek: 3, label: "Wednesday" },
		{ dayOfWeek: 4, label: "Thursday" },
		{ dayOfWeek: 5, label: "Friday" },
		{ dayOfWeek: 6, label: "Saturday" },
		{ dayOfWeek: 7, label: "Sunday" },
	];
	// Dedicated handoff routes: GET/PUT /branches/:id/operating-hours, GET/PUT /branches/:id/holidays
	const hours = useResource(() => supermarketApi.branchOperatingHours(id), [id]);
	const holidays = useResource(() => supermarketApi.branchHolidays(id).catch(() => null), [id]);
	const buildInitial = (list) => {
		const rows = Array.isArray(list) ? list : [];
		return WEEK_DAYS.map(({ dayOfWeek, label }) => {
			const found = rows.find((row) => Number(row.dayOfWeek) === dayOfWeek);
			return { dayOfWeek, label, openTime: found?.openTime ?? "09:00", closeTime: found?.closeTime ?? "21:00", isClosed: Boolean(found?.isClosed ?? false) };
		});
	};
	const [schedule, setSchedule] = useState(null); // hydrated once GET returns
	const [holidayList, setHolidayList] = useState(null);
	const [newHoliday, setNewHoliday] = useState("");
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	useEffect(() => {
		if (schedule === null && !hours.isLoading) setSchedule(buildInitial(unwrap(hours.data, ["operatingHours", "schedule", "items"])));
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [hours.isLoading, hours.data]);
	useEffect(() => {
		if (holidayList === null && !holidays.isLoading) setHolidayList(unwrap(holidays.data, ["holidays", "items"]));
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [holidays.isLoading, holidays.data]);
	const patchDay = (dayOfWeek, changes) =>
		setSchedule((current) => current.map((day) => (day.dayOfWeek === dayOfWeek ? { ...day, ...changes } : day)));
	const save = async () => {
		setError("");
		setBusy(true);
		try {
			await supermarketApi.saveBranchOperatingHours(id, { operatingHours: schedule.map(({ label, ...rest }) => rest) });
			if (holidayList) await supermarketApi.saveBranchHolidays(id, { holidays: holidayList });
			notify("Operating schedule updated.");
			onChanged?.();
			onClose();
		} catch (submitError) { setError(apiErrorMessage(submitError, "Could not update the operating schedule.")); }
		finally { setBusy(false); }
	};
	const togglePause = async () => {
		const isPausedNow = String(branch.status ?? "").toUpperCase() === "PAUSED" || String(branch.status ?? "").toUpperCase() === "TEMPORARILY_UNAVAILABLE";
		try {
			if (isPausedNow) await supermarketApi.resumeBranch(id);
			else await supermarketApi.pauseBranch(id);
			notify(isPausedNow ? "Branch operations resumed." : "Branch operations paused.");
			onChanged?.();
		} catch (submitError) { notify(apiErrorMessage(submitError, "Could not change branch status."), true); }
	};
	const isPaused = String(branch.status ?? "").toUpperCase() === "PAUSED" || String(branch.status ?? "").toUpperCase() === "TEMPORARILY_UNAVAILABLE";
	return (
		<Drawer title={`Operating schedule — ${branch.name ?? branch.branchName ?? ""}`} onClose={onClose}>
			<div className="space-y-4 text-[11px]">
				{error && <p role="alert" className="rounded-[7px] bg-[#fff1ef] px-3 py-2 text-[10px] text-[#a33a32]">{error}</p>}
				{hours.isLoading || schedule === null ? <LoadingState label="Loading schedule…" /> : (
					<table className="w-full border-collapse">
						<thead className="text-[9px] uppercase text-[#62717c]"><tr><th className="py-1 text-left">Day</th><th className="py-1">Open</th><th className="py-1">Close</th><th className="py-1">Closed</th></tr></thead>
						<tbody className="divide-y divide-[#eef1f3]">
							{schedule.map((day) => (
								<tr key={day.dayOfWeek}>
									<td className="py-1.5 font-semibold">{day.label}</td>
									<td className="py-1.5"><input aria-label={`${day.label} open time`} type="time" disabled={day.isClosed} value={day.openTime} onChange={(event) => patchDay(day.dayOfWeek, { openTime: event.target.value })} className={`${inputClass} h-8`} /></td>
									<td className="py-1.5"><input aria-label={`${day.label} close time`} type="time" disabled={day.isClosed} value={day.closeTime} onChange={(event) => patchDay(day.dayOfWeek, { closeTime: event.target.value })} className={`${inputClass} h-8`} /></td>
									<td className="py-1.5 text-center"><input aria-label={`${day.label} closed`} type="checkbox" checked={day.isClosed} onChange={(event) => patchDay(day.dayOfWeek, { isClosed: event.target.checked })} className="h-4 w-4 accent-[#a33a32]" /></td>
								</tr>
							))}
						</tbody>
					</table>
				)}
				<fieldset><legend className="text-[10px] font-semibold">Holidays & emergency closures</legend>
					<div className="mt-1.5 flex gap-2">
						<input aria-label="Holiday date" type="date" className={inputClass} value={newHoliday} onChange={(event) => setNewHoliday(event.target.value)} />
						<button type="button" className={buttonSecondary} disabled={!newHoliday} onClick={() => { setHolidayList((current) => [...new Set([...(current || []), newHoliday])]); setNewHoliday(""); }}>Add</button>
					</div>
					{(holidayList || []).length > 0 && (
						<ul className="mt-2 space-y-1">
							{holidayList.map((holiday) => (
								<li key={String(holiday.date ?? holiday)} className="flex items-center justify-between rounded-[7px] bg-[#f8fafb] px-3 py-1.5">
									<span>{formatDate(typeof holiday === "string" ? holiday : (holiday.date ?? holiday.holidayDate))}{typeof holiday === "object" && holiday.name ? ` · ${holiday.name}` : ""}</span>
									<button type="button" aria-label="Remove holiday" className="text-[#a33a32]" onClick={() => setHolidayList((current) => current.filter((entry) => entry !== holiday))}>×</button>
								</li>
							))}
						</ul>
					)}
				</fieldset>
				<div className="flex items-center justify-between gap-2">
					<button type="button" className={buttonSecondary} onClick={togglePause}>{isPaused ? "Resume operations" : "Pause operations"}</button>
					<span className="flex gap-2">
						<button type="button" className={buttonSecondary} onClick={onClose}>Cancel</button>
						<button type="button" className={buttonPrimary} disabled={busy} onClick={save}>{busy ? "Saving…" : "Save schedule"}</button>
					</span>
				</div>
			</div>
		</Drawer>
	);
}
// ---------------------------------------------------------------- Staff
export function StaffScreen({ notify, branchId }) {
	const [search, setSearch] = useState("");
	const [page, setPage] = useState(1);
	const [status, setStatus] = useState("");
	const [adding, setAdding] = useState(false);
	// Handoff §3 GET /staff envelope: { summary: {...}, staff: [...], total, page, limit }
	// Filters: search, branchId, role, status (ON_SHIFT, OFF_SHIFT, DEACTIVATED).
	const staff = useResource(() => supermarketApi.staff({ page, limit: 20, search: search || undefined, branchId: branchId || undefined, status: status || undefined }), [page, search, status, branchId]);
	const attendance = useResource(() => supermarketApi.attendanceSummary({ branchId: branchId || undefined, date: new Date().toISOString().slice(0, 10) }).catch(() => null), [branchId]);
	const rows = unwrap(staff.data, ["staff"]);
	const pageInfo = unwrapObject(staff.data, ["pagination"]) || {};
	const totalPages = pageInfo.totalPages ?? Math.max(1, Math.ceil((pageInfo.total ?? staff.data?.total ?? rows.length) / 20));
	return (
		<>
			<PageHeader title="Staff" subtitle="Team directory and attendance summary." actions={<button type="button" className={buttonPrimary} onClick={() => setAdding(true)}>+ Add staff</button>} />
			<div className="mb-3 flex flex-wrap gap-2">
				<SearchInput value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search staff" className="w-52" />
				<select aria-label="Status filter" className={`${inputClass} w-40`} value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
					<option value="">All statuses</option>
					<option value="ON_SHIFT">On shift</option>
					<option value="OFF_SHIFT">Off shift</option>
					<option value="DEACTIVATED">Deactivated</option>
				</select>
			</div>
			{staff.isLoading ? <LoadingState /> : staff.error ? <ErrorState message={staff.error} onRetry={staff.reload} /> : (
				<>
					<DataTable
						rows={rows}
						keyOf={(row) => row.id ?? row._id}
						columns={[
							{ key: "name", label: "Staff", render: (row) => <span className="font-semibold">{row.fullName ?? row.name}</span> },
							{ key: "mobile", label: "Mobile", render: (row) => row.mobile ?? row.phone ?? "—" },
							{ key: "role", label: "Role", render: (row) => row.role?.name ?? row.roleName ?? row.designation ?? "—" },
							{ key: "branch", label: "Branch", render: (row) => row.branch?.name ?? row.branchName ?? "All branches" },
							{ key: "status", label: "Status", render: (row) => <StatusBadge value={row.status} /> },
							{ key: "lastActive", label: "Last active", render: (row) => formatDateTime(row.lastActive ?? row.clockIn) },
						]}
					/>
					<Pagination page={page} totalPages={totalPages} onChange={setPage} />
				</>
			)}
			<section className="mt-5">
				<h2 className="mb-2 text-[12px] font-bold text-[#17212b]">Attendance summary</h2>
				{attendance.isLoading ? <LoadingState /> : (
					<DataTable
						empty="No attendance data available."
						rows={unwrap(attendance.data, ["summary", "attendance", "items"])}
						keyOf={(row, index) => row.staffId ?? row.id ?? index}
						columns={[
							{ key: "name", label: "Staff", render: (row) => row.staffName ?? row.name ?? row.staff?.name ?? "—" },
							{ key: "present", label: "Present days", align: "right", render: (row) => compact(row.presentDays ?? row.present) },
							{ key: "absent", label: "Absent days", align: "right", render: (row) => compact(row.absentDays ?? row.absent) },
							{ key: "late", label: "Late arrivals", align: "right", render: (row) => compact(row.lateCount ?? row.late) },
						]}
					/>
				)}
			</section>
			{adding && <AddStaffModal defaultBranchId={branchId} onClose={() => setAdding(false)} onSaved={(message) => { setAdding(false); notify(message); staff.reload(); }} />}
		</>
	);
}
function AddStaffModal({ onClose, onSaved, defaultBranchId }) {
	// Updated handoff §3: GET /staff/roles returns the RBAC role catalog
	// (Authorization required — sent automatically by the central client).
	// POST /staff body: { fullName, mobileNumber, email, role (code), branchIds: [uuid] }.
	const roles = useResource(() => supermarketApi.staffRoles().catch(() => null), []);
	const branches = useResource(() => supermarketApi.branches().catch(() => null), []);
	const roleRows = unwrap(roles.data, ["roles", "items"]);
	const branchRows = unwrap(branches.data, ["branches", "items"]);
	const [form, setForm] = useState({ fullName: "", email: "", mobile: "", roleId: "", branchIds: defaultBranchId ? [defaultBranchId] : [] });
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	const submit = async (event) => {
		event.preventDefault();
		setError("");
		setBusy(true);
		try {
			// Runtime-verified DTO (the earlier 400 listed the exact field names):
			// { fullName, email, mobile (string), roleId (UUID), branchIds (UUID[]) }
			// — NOT the updated handoff's { mobileNumber, role } shape.
			await supermarketApi.createStaff({
				fullName: form.fullName,
				email: form.email,
				mobile: form.mobile,
				roleId: form.roleId,
				branchIds: form.branchIds,
			});
			onSaved("Staff member added — an invitation will be sent.");
		} catch (submitError) { setError(apiErrorMessage(submitError, "Could not add the staff member.")); }
		finally { setBusy(false); }
	};
	const toggleBranch = (branchIdValue) =>
		setForm((current) => ({
			...current,
			branchIds: current.branchIds.includes(branchIdValue)
				? current.branchIds.filter((entry) => entry !== branchIdValue)
				: [...current.branchIds, branchIdValue],
		}));
	const roleLabel = (role) => role?.name ?? role?.code ?? role?.label ?? "Role";
	return (
		<Modal title="Add staff" onClose={onClose} footer={<button type="submit" form="staff-form" disabled={busy} className={buttonPrimary}>{busy ? "Saving…" : "Save"}</button>}>
			<form id="staff-form" onSubmit={submit} className="space-y-3">
				{error && <p role="alert" className="rounded-[7px] bg-[#fff1ef] px-3 py-2 text-[10px] text-[#a33a32]">{error}</p>}
				<FormField label="Full name" required><input required className={inputClass} value={form.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })} /></FormField>
				<FormField label="Mobile number" required><input required type="tel" className={inputClass} value={form.mobile} onChange={(event) => setForm({ ...form, mobile: event.target.value })} /></FormField>
				<FormField label="Email" required><input required type="email" className={inputClass} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></FormField>
				<FormField label="Role" required>
					<select required className={inputClass} value={form.roleId} onChange={(event) => setForm({ ...form, roleId: event.target.value })}>
						<option value="">{roles.isLoading ? "Loading roles…" : "Select role"}</option>
						{roleRows.map((role) => (
							// Submit the role's UUID — the backend validates roleId as a UUID.
							<option key={role.id ?? role._id ?? role.code} value={role.id ?? role._id ?? ""}>{roleLabel(role)}</option>
						))}
					</select>
				</FormField>
				{!roles.isLoading && roleRows.length === 0 && <p className="text-[9px] text-[#8a5c14]">No roles are available. Verify you are signed in and have selected a store.</p>}
				<fieldset><legend className="text-[10px] font-semibold">Branch access</legend>
					{branches.isLoading ? <LoadingState label="Loading branches…" /> : branchRows.length === 0 ? (
						<p className="text-[9px] text-[#8a5c14]">No branches found — create a branch before adding staff (handoff: an organization needs at least one active branch).</p>
					) : (
						<div className="max-h-28 space-y-1 overflow-y-auto rounded-[7px] border border-[#eef1f3] p-2">
							{branchRows.map((branch) => {
								const branchIdValue = branch.id ?? branch._id;
								return (
									<label key={branchIdValue} className="flex items-center gap-2 text-[10px]">
										<input type="checkbox" checked={form.branchIds.includes(branchIdValue)} onChange={() => toggleBranch(branchIdValue)} className="h-4 w-4 accent-[#079b78]" />
										{branch.name ?? branch.branchName}
									</label>
								);
							})}
						</div>
					)}
				</fieldset>
				<p className="text-[9px] text-[#82909a]">An invitation link will be generated; the staff member completes signup via the emailed/linked invite.</p>
			</form>
		</Modal>
	);
}
// ---------------------------------------------------------------- Settings
export function BusinessSettingsScreen({ notify }) {
	const settings = useResource(() => supermarketApi.businessSettings(), []);
	const data = unwrapObject(settings.data, ["settings", "business"]);
	const [form, setForm] = useState(null);
	const [busy, setBusy] = useState(false);
	const value = form ?? {
		name: data?.name ?? "", legalName: data?.legalName ?? "", gstin: data?.gstin ?? "", phone: data?.phone ?? "", email: data?.email ?? "", address: data?.address ?? "",
	};
	const set = (key) => (event) => setForm({ ...value, [key]: event.target.value });
	const save = async (event) => {
		event.preventDefault();
		setBusy(true);
		try { await supermarketApi.updateBusinessSettings(value); notify("Business settings saved."); setForm(null); settings.reload(); }
		catch (error) { notify(apiErrorMessage(error, "Could not save settings."), true); }
		finally { setBusy(false); }
	};
	return (
		<>
			<PageHeader title="Business settings" subtitle="Legal and contact details for your organization." />
			{settings.isLoading ? <LoadingState /> : settings.error ? <ErrorState message={settings.error} onRetry={settings.reload} /> : (
				<form onSubmit={save} className="max-w-[520px] space-y-3 rounded-[10px] border border-[#dce4e9] bg-white p-4">
					<FormField label="Business name" required><input required className={inputClass} value={value.name} onChange={set("name")} /></FormField>
					<FormField label="Legal name"><input className={inputClass} value={value.legalName} onChange={set("legalName")} /></FormField>
					<FormField label="GSTIN"><input className={inputClass} value={value.gstin} onChange={set("gstin")} /></FormField>
					<FormField label="Phone"><input type="tel" className={inputClass} value={value.phone} onChange={set("phone")} /></FormField>
					<FormField label="Email"><input type="email" className={inputClass} value={value.email} onChange={set("email")} /></FormField>
					<FormField label="Address"><textarea rows={2} className={inputClass} value={value.address} onChange={set("address")} /></FormField>
					<button type="submit" disabled={busy} className={buttonPrimary}>{busy ? "Saving…" : "Save changes"}</button>
				</form>
			)}
		</>
	);
}
export function PaymentSettingsScreen({ notify }) {
	const settings = useResource(() => supermarketApi.paymentSettings(), []);
	const data = unwrapObject(settings.data, ["settings", "payments"]);
	const methods = unwrap(settings.data, ["methods", "paymentMethods"]);
	const [form, setForm] = useState(null);
	const value = form ?? {
		acceptCash: data?.acceptCash ?? true, acceptCard: data?.acceptCard ?? true, acceptUpi: data?.acceptUpi ?? true, acceptCredit: data?.acceptCredit ?? false, minCardAmount: data?.minCardAmount ?? 0,
	};
	const set = (key) => (event) => setForm({ ...value, [key]: event.target.type === "checkbox" ? event.target.checked : event.target.value });
	const save = async (event) => {
		event.preventDefault();
		try { await supermarketApi.updatePaymentSettings(value); notify("Payment settings saved."); setForm(null); settings.reload(); }
		catch (error) { notify(apiErrorMessage(error, "Could not save payment settings."), true); }
	};
	return (
		<>
			<PageHeader title="Payment settings" subtitle="Payment methods accepted at your counters." />
			{settings.isLoading ? <LoadingState /> : settings.error ? <ErrorState message={settings.error} onRetry={settings.reload} /> : (
				<>
					<form onSubmit={save} className="max-w-[520px] space-y-3 rounded-[10px] border border-[#dce4e9] bg-white p-4">
						{[["acceptCash", "Accept cash"], ["acceptCard", "Accept card"], ["acceptUpi", "Accept UPI"], ["acceptCredit", "Accept khata credit"]].map(([key, label]) => (
							<label key={key} className="flex items-center gap-2 text-[11px]"><input type="checkbox" checked={Boolean(value[key])} onChange={set(key)} className="h-4 w-4 accent-[#079b78]" />{label}</label>
						))}
						<FormField label="Minimum card amount ₹"><input type="number" min="0" step="0.01" className={inputClass} value={value.minCardAmount} onChange={set("minCardAmount")} /></FormField>
						<button type="submit" className={buttonPrimary}>Save changes</button>
					</form>
					{methods.length > 0 && (
						<section className="mt-4 max-w-[520px]">
							<h2 className="mb-2 text-[12px] font-bold">Configured methods</h2>
							<DataTable rows={methods} keyOf={(row, index) => row.id ?? index} columns={[
								{ key: "name", label: "Method" }, { key: "code", label: "Code" }, { key: "status", label: "Status", render: (row) => <StatusBadge value={row.status ?? row.enabled ? "ACTIVE" : "DISABLED"} /> },
							]} />
						</section>
					)}
				</>
			)}
		</>
	);
}
export function TaxSettingsScreen({ notify }) {
	const settings = useResource(() => supermarketApi.taxSettings(), []);
	const classes = useResource(() => supermarketApi.taxClasses().catch(() => null), []);
	const policy = useResource(() => supermarketApi.taxPolicy().catch(() => null), []);
	const data = unwrapObject(settings.data, ["settings", "taxes"]);
	const [adding, setAdding] = useState(false);
	const classRows = unwrap(classes.data, ["classes", "taxClasses", "items"]);
	return (
		<>
			<PageHeader title="Tax & GST" subtitle="Tax policy and slabs applied to products." actions={<button type="button" className={buttonPrimary} onClick={() => setAdding(true)}>+ Add tax slab</button>} />
			{settings.isLoading ? <LoadingState /> : settings.error ? <ErrorState message={settings.error} onRetry={settings.reload} /> : (
				<>
					<div className="max-w-[520px] rounded-[10px] border border-[#dce4e9] bg-white p-4 text-[11px]">
						<p><span className="font-semibold">GST registered:</span> {data?.isGstRegistered ? "Yes" : "No"}</p>
						<p><span className="font-semibold">Default policy:</span> {unwrapObject(policy.data, ["policy"])?.inclusivePricing ? "Prices include tax" : "Prices exclude tax"}</p>
					</div>
					<section className="mt-4">
						<h2 className="mb-2 text-[12px] font-bold">Tax classes</h2>
						<DataTable
							empty="No tax classes configured."
							rows={classRows}
							keyOf={(row, index) => row.id ?? index}
							columns={[
								{ key: "name", label: "Class" },
								{ key: "rate", label: "Rate %", align: "right", render: (row) => `${Number(row.ratePct ?? row.rate ?? 0)}%` },
								{ key: "status", label: "Status", render: (row) => <StatusBadge value={row.status ?? "ACTIVE"} /> },
							]}
						/>
					</section>
				</>
			)}
			{adding && <AddTaxClassModal onClose={() => setAdding(false)} onSaved={(message) => { setAdding(false); notify(message); classes.reload(); }} />}
		</>
	);
}
function AddTaxClassModal({ onClose, onSaved }) {
	const [form, setForm] = useState({ name: "", ratePct: "" });
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	return (
		<Modal title="Add tax slab" onClose={onClose} footer={<button type="submit" form="tax-form" disabled={busy} className={buttonPrimary}>{busy ? "Saving…" : "Save"}</button>}>
			<form id="tax-form" onSubmit={async (event) => {
				event.preventDefault();
				setError("");
				setBusy(true);
				try { await supermarketApi.createTaxClass({ name: form.name, rate: Number(form.ratePct) }); onSaved("Tax slab added."); }
				catch (submitError) { setError(apiErrorMessage(submitError, "Could not add the tax slab.")); }
				finally { setBusy(false); }
			}} className="space-y-3">
				{error && <p role="alert" className="text-[10px] text-[#a33a32]">{error}</p>}
				<FormField label="Class name" required><input required className={inputClass} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></FormField>
				<FormField label="Rate %" required><input required type="number" min="0" max="100" step="0.01" className={inputClass} value={form.ratePct} onChange={(event) => setForm({ ...form, ratePct: event.target.value })} /></FormField>
			</form>
		</Modal>
	);
}
export function NotificationSettingsScreen({ notify }) {
	const settings = useResource(() => supermarketApi.notificationSettings(), []);
	const data = unwrapObject(settings.data, ["settings", "notifications"]);
	const [form, setForm] = useState(null);
	const value = form ?? {
		lowStockAlerts: data?.lowStockAlerts ?? true, expiryAlerts: data?.expiryAlerts ?? true, dailySalesSummary: data?.dailySalesSummary ?? true, refundRequests: data?.refundRequests ?? true, emailEnabled: data?.emailEnabled ?? true,
	};
	const set = (key) => (event) => setForm({ ...value, [key]: event.target.checked });
	const save = async (event) => {
		event.preventDefault();
		try { await supermarketApi.updateNotificationSettings(value); notify("Notification settings saved."); setForm(null); settings.reload(); }
		catch (error) { notify(apiErrorMessage(error, "Could not save notification settings."), true); }
	};
	return (
		<>
			<PageHeader title="Notification settings" subtitle="Choose which alerts you receive." />
			{settings.isLoading ? <LoadingState /> : settings.error ? <ErrorState message={settings.error} onRetry={settings.reload} /> : (
				<form onSubmit={save} className="max-w-[520px] space-y-3 rounded-[10px] border border-[#dce4e9] bg-white p-4">
					{[["lowStockAlerts", "Low stock alerts"], ["expiryAlerts", "Expiry alerts"], ["dailySalesSummary", "Daily sales summary"], ["refundRequests", "Refund requests"], ["emailEnabled", "Email notifications"]].map(([key, label]) => (
						<label key={key} className="flex items-center gap-2 text-[11px]"><input type="checkbox" checked={Boolean(value[key])} onChange={set(key)} className="h-4 w-4 accent-[#079b78]" />{label}</label>
					))}
					<button type="submit" className={buttonPrimary}>Save changes</button>
				</form>
			)}
		</>
	);
}
// Reports — identifiers match the handoff's individual report routes (Module 17).
const REPORT_TYPES = [
	{ id: "sales", label: "Sales" },
	{ id: "payments", label: "Payments" },
	{ id: "products", label: "Products" },
	{ id: "cogs", label: "COGS" },
	{ id: "margin", label: "Margin" },
	{ id: "inventory", label: "Inventory" },
	{ id: "inventory-valuation", label: "Inventory valuation" },
	{ id: "shrinkage", label: "Shrinkage" },
	{ id: "low-stock", label: "Low stock" },
	{ id: "expiry", label: "Expiry" },
	{ id: "tax-gst", label: "Tax / GST" },
];
export function ReportsScreen({ notify, branchId }) {
	const catalog = useResource(() => supermarketApi.reportsOverview().catch(() => null), []);
	const [selected, setSelected] = useState(REPORT_TYPES[0].id);
	const [from, setFrom] = useState("");
	const [to, setTo] = useState("");
	const [busy, setBusy] = useState(false);
	const catalogRows = unwrap(catalog.data, ["reports", "items"]);
	// Multi-export body per handoff Module 17:
	// { reports: [...], format, branchId, from, to } — dates as YYYY-MM-DD.
	const exportReport = async (reportId) => {
		setBusy(true);
		try {
			const payload = await supermarketApi.exportReports({
				reports: [reportId],
				format: "XLSX",
				branchId: branchId || undefined,
				from: from || undefined,
				to: to || undefined,
			});
			const ok = downloadBase64Export(payload);
			notify(ok ? "Report downloaded." : "The export response did not include file data.", !ok);
		} catch (error) { notify(apiErrorMessage(error, "Could not export the report."), true); }
		finally { setBusy(false); }
	};
	return (
		<>
			<PageHeader title="Reports" subtitle="Generate and download operational and financial reports." />
			<div className="mb-4 flex flex-wrap items-end gap-2 rounded-[10px] border border-[#dce4e9] bg-white p-3">
				<FormField label="Report"><select className={inputClass} value={selected} onChange={(event) => setSelected(event.target.value)}>{REPORT_TYPES.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}</select></FormField>
				<FormField label="From"><input type="date" className={inputClass} value={from} onChange={(event) => setFrom(event.target.value)} /></FormField>
				<FormField label="To"><input type="date" className={inputClass} value={to} onChange={(event) => setTo(event.target.value)} /></FormField>
				<button type="button" className={buttonPrimary} disabled={busy} onClick={() => exportReport(selected)}>{busy ? "Preparing…" : "Export"}</button>
			</div>
			{catalog.isLoading ? <LoadingState /> : catalogRows.length === 0 ? <EmptyState title="Report catalog unavailable." hint="Use the controls above to export a report directly." /> : (
				<DataTable
					rows={catalogRows}
					keyOf={(row, index) => row.id ?? row.type ?? index}
					columns={[
						{ key: "name", label: "Report", render: (row) => <span className="font-semibold">{row.name ?? row.title ?? row.type}</span> },
						{ key: "description", label: "Description", render: (row) => row.description ?? "—" },
						{ key: "actions", label: "", align: "right", render: (row) => <button type="button" className={buttonSecondary} disabled={busy} onClick={() => exportReport(row.type ?? row.id)}>Export</button> },
					]}
				/>
			)}
		</>
	);
}
// ---------------------------------------------------------------- Audit log
// Audit — handoff Module 2: filters are action, resource, userId, startDate, endDate, branchId.
// Envelope: { logs: [...], pagination: { total, page, limit, totalPages } }.
export function AuditScreen({ notify, branchId }) {
	const [page, setPage] = useState(1);
	const [action, setAction] = useState("");
	const [resource, setResource] = useState("");
	const [startDate, setStartDate] = useState("");
	const [endDate, setEndDate] = useState("");
	const [exporting, setExporting] = useState(false);
	const filters = useResource(() => supermarketApi.auditFilters().catch(() => null), []);
	const audit = useResource(() => supermarketApi.audit({
		page, limit: 25,
		action: action || undefined,
		resource: resource || undefined,
		startDate: startDate || undefined,
		endDate: endDate || undefined,
		branchId: branchId || undefined,
	}), [page, action, resource, startDate, endDate, branchId]);
	const rows = unwrap(audit.data, ["logs"]);
	const pageInfo = unwrapObject(audit.data, ["pagination"]) || {};
	const totalPages = pageInfo.totalPages ?? Math.max(1, Math.ceil((pageInfo.total ?? rows.length) / 25));
	const filterData = unwrapObject(filters.data, ["filters"]);
	const actionOptions = filterData?.actions ?? filterData?.actionTypes ?? [];
	const resourceOptions = filterData?.resources ?? filterData?.entityTypes ?? [];

	return (
		<>
			<PageHeader
				title="Audit log"
				subtitle="Every privileged action recorded for your organization."
				actions={<button type="button" className={buttonSecondary} disabled={exporting} onClick={async () => {
					setExporting(true);
					try {
						const payload = await supermarketApi.exportAudit({ action: action || undefined, resource: resource || undefined, startDate: startDate || undefined, endDate: endDate || undefined, branchId: branchId || undefined });
						const ok = downloadBase64Export(payload);
						notify(ok ? "Audit log downloaded." : "The export response did not include file data.", !ok);
					} catch (error) { notify(apiErrorMessage(error, "Could not export the audit log."), true); }
					finally { setExporting(false); }
				}}>{exporting ? "Preparing…" : "Export"}</button>}
			/>
			<div className="mb-3 flex flex-wrap gap-2">
				<select aria-label="Action filter" className={`${inputClass} w-44`} value={action} onChange={(event) => { setAction(event.target.value); setPage(1); }}>
					<option value="">All actions</option>
					{(Array.isArray(actionOptions) ? actionOptions : []).map((entry) => <option key={entry} value={entry}>{String(entry).replace(/_/g, " ")}</option>)}
				</select>
				<select aria-label="Resource filter" className={`${inputClass} w-44`} value={resource} onChange={(event) => { setResource(event.target.value); setPage(1); }}>
					<option value="">All resources</option>
					{(Array.isArray(resourceOptions) ? resourceOptions : []).map((entry) => <option key={entry} value={entry}>{String(entry).replace(/_/g, " ")}</option>)}
				</select>
				<input aria-label="From date" type="date" className={`${inputClass} w-36`} value={startDate} onChange={(event) => { setStartDate(event.target.value); setPage(1); }} />
				<input aria-label="To date" type="date" className={`${inputClass} w-36`} value={endDate} onChange={(event) => { setEndDate(event.target.value); setPage(1); }} />
			</div>
			{audit.isLoading ? <LoadingState /> : audit.error ? <ErrorState message={audit.error} onRetry={audit.reload} /> : (
				<>
					<DataTable
						rows={rows}
						keyOf={(row, index) => row.id ?? row.logId ?? index}
						columns={[
							{ key: "at", label: "Time", render: (row) => formatDateTime(row.createdAt ?? row.timestamp) },
							{ key: "actor", label: "Actor", render: (row) => row.userName ?? row.actor?.name ?? row.user?.fullName ?? "—" },
							{ key: "action", label: "Action", render: (row) => <StatusBadge value={row.action ?? row.actionType} /> },
							{ key: "resource", label: "Resource", render: (row) => `${row.resource ?? row.entityType ?? "—"}${row.resourceId ?? row.entityId ? ` · ${row.resourceId ?? row.entityId}` : ""}` },
							{ key: "detail", label: "Detail", render: (row) => (row.details ?? row.summary ?? row.description ?? "—").toString().slice(0, 80) },
						]}
					/>
					<Pagination page={page} totalPages={totalPages} onChange={setPage} />
				</>
			)}
		</>
	);
}
// ---------------------------------------------------------------- Support
export function SupportScreen({ notify }) {
	const topics = useResource(() => supermarketApi.supportTopics().catch(() => null), []);
	const status = useResource(() => supermarketApi.supportStatus().catch(() => null), []);
	const contact = useResource(() => supermarketApi.supportContact().catch(() => null), []);
	const tickets = useResource(() => supermarketApi.supportTickets().catch(() => null), []);
	const [creating, setCreating] = useState(false);
	const contactData = unwrapObject(contact.data, ["contact"]);
	const statusData = unwrapObject(status.data, ["status"]);
	const ticketRows = unwrap(tickets.data, ["tickets", "items"]);
	// Handoff §3: topics response is { categories: [{ id, title, description, articles }] }.
	// Display the dynamic backend titles — do not assume a UI-label mapping.
	const categoryRows = unwrapObject(topics.data, ["categories"])?.length !== undefined
		? (unwrap(topics.data, ["categories"]))
		: [];

	return (
		<>
			<PageHeader title="Help & support" subtitle="Guides, service status and your support tickets." actions={<button type="button" className={buttonPrimary} onClick={() => setCreating(true)}>+ New ticket</button>} />
			<div className="grid gap-3 lg:grid-cols-3">
				<section className="rounded-[10px] border border-[#dce4e9] bg-white p-4">
					<h2 className="text-[12px] font-bold">Help topics</h2>
					{topics.isLoading ? <LoadingState /> : categoryRows.length === 0 ? <p className="mt-2 text-[10px] text-[#82909a]">No topics available.</p> : (
						<ul className="mt-2 space-y-2 text-[11px]">
							{categoryRows.map((category, index) => (
								<li key={category.id ?? index} className="rounded-[7px] bg-[#f8fafb] px-3 py-2">
									<p className="font-semibold">{category.title ?? category.name}</p>
									{category.description && <p className="mt-0.5 text-[9px] text-[#62717c]">{category.description}</p>}
									{Array.isArray(category.articles) && category.articles.length > 0 && (
										<ul className="mt-1 space-y-0.5 text-[9px] text-[#425362]">
											{category.articles.map((article) => <li key={article.id ?? article.title}>• {article.title}{article.readTime ? ` (${article.readTime})` : ""}</li>)}
										</ul>
									)}
								</li>
							))}
						</ul>
					)}
				</section>
				<section className="rounded-[10px] border border-[#dce4e9] bg-white p-4 text-[11px]">
					<h2 className="text-[12px] font-bold">Service status</h2>
					{status.isLoading ? <LoadingState /> : (
						<div className="mt-2 space-y-1">
							<p><StatusBadge value={statusData?.status ?? statusData?.state ?? "UNKNOWN"} /></p>
							{statusData?.message && <p className="text-[#62717c]">{statusData.message}</p>}
						</div>
					)}
					<h2 className="mt-4 text-[12px] font-bold">Contact</h2>
					<div className="mt-2 space-y-1">
						{contactData?.email && <p>✉ {contactData.email}</p>}
						{(contactData?.helpline ?? contactData?.phone) && <p>☎ {contactData.helpline ?? contactData.phone}</p>}
						{contactData?.whatsapp && <p>💬 {contactData.whatsapp}</p>}
						{contactData?.hours && <p className="text-[#62717c]">{contactData.hours}</p>}
						{contactData?.emergencyOnCall && <p className="text-[#a33a32]">Emergency: {contactData.emergencyOnCall}</p>}
					</div>
				</section>
				<section className="rounded-[10px] border border-[#dce4e9] bg-white p-4">
					<h2 className="text-[12px] font-bold">Your tickets</h2>
					{tickets.isLoading ? <LoadingState /> : ticketRows.length === 0 ? <p className="mt-2 text-[10px] text-[#82909a]">No tickets raised.</p> : (
						<ul className="mt-2 space-y-1.5 text-[11px]">
							{ticketRows.map((ticket, index) => (
								<li key={ticket.id ?? index} className="flex items-center justify-between gap-2 rounded-[7px] bg-[#f8fafb] px-3 py-1.5">
									<span className="truncate">{ticket.subject ?? ticket.title}</span>
									<StatusBadge value={ticket.status} />
								</li>
							))}
						</ul>
					)}
				</section>
			</div>
			{creating && <NewTicketModal onClose={() => setCreating(false)} onSaved={(message) => { setCreating(false); notify(message); tickets.reload(); }} />}
		</>
	);
}
function NewTicketModal({ onClose, onSaved }) {
	// Handoff §3 support tickets body: { subject, category, description, priority }
	const [form, setForm] = useState({ subject: "", category: "", description: "", priority: "NORMAL" });
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	return (
		<Modal title="New support ticket" onClose={onClose} footer={<button type="submit" form="ticket-form" disabled={busy} className={buttonPrimary}>{busy ? "Sending…" : "Submit"}</button>}>
			<form id="ticket-form" onSubmit={async (event) => {
				event.preventDefault();
				setError("");
				setBusy(true);
				try { await supermarketApi.createSupportTicket(form); onSaved("Ticket submitted."); }
				catch (submitError) { setError(apiErrorMessage(submitError, "Could not submit the ticket.")); }
				finally { setBusy(false); }
			}} className="space-y-3">
				{error && <p role="alert" className="text-[10px] text-[#a33a32]">{error}</p>}
				<FormField label="Subject" required><input required className={inputClass} value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} /></FormField>
				<FormField label="Category"><input className={inputClass} value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} /></FormField>
				<FormField label="Priority">
					<select className={inputClass} value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value })}>
						{["LOW", "NORMAL", "HIGH", "URGENT"].map((entry) => <option key={entry} value={entry}>{entry}</option>)}
					</select>
				</FormField>
				<FormField label="Description" required><textarea required rows={4} className={inputClass} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></FormField>
			</form>
		</Modal>
	);
}
