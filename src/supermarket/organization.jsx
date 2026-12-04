import { useState } from "react";
import { supermarketApi, apiErrorMessage } from "../API/supermarket.js";
import {
	PageHeader, LoadingState, ErrorState, EmptyState, DataTable, Pagination, Modal, Drawer, FormField, inputClass, StatusBadge, SearchInput, buttonPrimary, buttonSecondary, compact, formatDate, formatDateTime, useResource, unwrap, unwrapObject,
} from "./ui.jsx";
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
					<option value="">All status</option>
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
	const [role, setRole] = useState("");
	const [adding, setAdding] = useState(false);
	// Handoff §3 GET /staff envelope: { summary: {...}, staff: [...], total, page, limit }
	// Filters: search, branchId, role, status (ON_SHIFT, OFF_SHIFT, DEACTIVATED).
	const staff = useResource(() => supermarketApi.staff({ page, limit: 20, search: search || undefined, branchId: branchId || undefined, status: status || undefined, role: role || undefined }), [page, search, status, role, branchId]);
	const attendance = useResource(() => supermarketApi.attendanceSummary({ branchId: branchId || undefined, date: new Date().toISOString().slice(0, 10) }).catch(() => null), [branchId]);
	const rows = unwrap(staff.data, ["staff"]);
	const pageInfo = unwrapObject(staff.data, ["pagination"]) || {};
	const totalPages = pageInfo.totalPages ?? Math.max(1, Math.ceil((pageInfo.total ?? staff.data?.total ?? rows.length) / 20));
	const summary = staff.data?.summary || {};
	const summaryChips = [
		["all", "All"], ["active", "Active"], ["inactive", "Inactive"], ["owner", "Owner"],
		["storeManager", "Store manager"], ["inventoryManager", "Inventory manager"],
		["cashier", "Cashier"], ["stockClerk", "Stock clerk"], ["unassigned", "Unassigned"],
	];
	return (
		<>
			<PageHeader title="Staff" subtitle="Team directory and attendance summary." actions={<button type="button" className={buttonPrimary} onClick={() => setAdding(true)}>+ Add staff</button>} />
			<div className="mb-3 flex flex-wrap gap-2">
				<SearchInput value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search staff" className="w-52" />
				<select aria-label="Role filter" className={`${inputClass} w-44`} value={role} onChange={(event) => { setRole(event.target.value); setPage(1); }}>
					<option value="">All roles</option>
					<option value="OWNER">Owner</option>
					<option value="STORE_MANAGER">Store manager</option>
					<option value="INVENTORY_MANAGER">Inventory manager</option>
					<option value="CASHIER">Cashier</option>
					<option value="STOCK_CLERK">Stock clerk</option>
					<option value="UNASSIGNED">Unassigned</option>
				</select>
				<select aria-label="Status filter" className={`${inputClass} w-40`} value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
					<option value="">All status</option>
					<option value="ON_SHIFT">On shift</option>
					<option value="OFF_SHIFT">Off shift</option>
					<option value="DEACTIVATED">Deactivated</option>
				</select>
			</div>
			<div className="mb-3 flex flex-wrap gap-2">
				{summaryChips.map(([key, label]) => (
					<span key={key} className="rounded-full border border-[#dce4e9] bg-white px-2.5 py-1 text-[9px] font-semibold text-[#425362]">
						{label} {compact(summary[key])}
					</span>
				))}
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
