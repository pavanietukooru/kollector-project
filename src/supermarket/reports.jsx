import { useState } from "react";
import { supermarketApi, apiErrorMessage, downloadBase64Export } from "../API/supermarket.js";
import {
	PageHeader, KpiCard, LoadingState, ErrorState, EmptyState, DataTable, Pagination, FormField, inputClass, StatusBadge, buttonPrimary, buttonSecondary, formatDateTime, useResource, unwrap, unwrapObject,
} from "./ui.jsx";
// Reports — identifiers match the handoff's individual report routes (Module 17).
const REPORT_TYPES = [
	{ id: "sales", label: "Sales" },
	{ id: "payments", label: "Payments" },
	{ id: "products", label: "Products" },
	{ id: "margin", label: "COGS and margin" },
	{ id: "inventory", label: "Inventory" },
	{ id: "purchasing", label: "Purchasing" },
	{ id: "payables", label: "Payables ageing" },
	{ id: "cash", label: "Cash movements" },
	{ id: "overrides", label: "Price overrides" },
	{ id: "gst", label: "GST and HSN" },
	{ id: "dues", label: "Customer dues" },
];
export function ReportsScreen({ notify, branchId, reportType }) {
	const catalog = useResource(() => supermarketApi.reportsOverview(), []);
	const [selected, setSelected] = useState(reportType || REPORT_TYPES[0].id);
	const [from, setFrom] = useState("");
	const [to, setTo] = useState("");
	const [busy, setBusy] = useState(false);
	const report = useResource(
		() => reportType
			? supermarketApi.report(reportType, { branchId: branchId || undefined, from: from || undefined, to: to || undefined })
			: Promise.resolve(null),
		[reportType, branchId, from, to],
	);
	const catalogRows = unwrap(catalog.data, ["reports", "items"]);
	const reportRows = unwrap(report.data, ["rows", "items", "records", "transactions", "products", "sales", "payments"]);
	const reportObject = unwrapObject(report.data, ["report", "result"]);
	const reportSummary = unwrapObject(reportObject, ["summary", "totals", "kpis"]);
	const summaryEntries = Object.entries(reportSummary || {}).filter(([key, value]) =>
		!(reportType === "cash" && /khata/i.test(key))
		&& (value == null || ["string", "number", "boolean"].includes(typeof value)),
	);
	const reportColumns = reportRows.length > 0
		? Object.keys(reportRows[0]).filter((key) => reportRows[0][key] == null || ["string", "number", "boolean"].includes(typeof reportRows[0][key])).map((key) => ({
			key,
			label: key.replace(/([A-Z])/g, " $1").replace(/^./, (letter) => letter.toUpperCase()),
			render: (row) => row[key] == null ? "—" : String(row[key]),
		}))
		: [];
	const selectedReport = REPORT_TYPES.find((entry) => entry.id === (reportType || selected));
	// Multi-export body per handoff Module 17:
	// { reports: [...], format, branchId, from, to } — dates as YYYY-MM-DD.
	const exportReport = async (reportId) => {
		setBusy(true);
		try {
			const payload = await supermarketApi.exportReports({
				reports: [reportId],
				format: "EXCEL",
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
			<PageHeader title={selectedReport?.label ? `${selectedReport.label} report` : "Reports"} subtitle={reportType ? "Review report data and export it for the selected period." : "Generate and download operational and financial reports."} />
			<div className="mb-4 flex flex-wrap items-end gap-2 rounded-[10px] border border-[#dce4e9] bg-white p-3">
				{!reportType && <FormField label="Report"><select className={inputClass} value={selected} onChange={(event) => setSelected(event.target.value)}>{REPORT_TYPES.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}</select></FormField>}
				<FormField label="From"><input type="date" className={inputClass} value={from} onChange={(event) => setFrom(event.target.value)} /></FormField>
				<FormField label="To"><input type="date" className={inputClass} value={to} onChange={(event) => setTo(event.target.value)} /></FormField>
				<button type="button" className={buttonPrimary} disabled={busy} onClick={() => exportReport(reportType || selected)}>{busy ? "Preparing…" : "Export"}</button>
			</div>
			{reportType ? (
				report.isLoading ? <LoadingState label={`Loading ${selectedReport?.label ?? "report"}…`} />
					: report.error ? <ErrorState message={report.error} onRetry={report.reload} />
						: (
							<div className="space-y-3">
								{summaryEntries.length > 0 && (
									<div className="grid grid-cols-2 gap-3 md:grid-cols-4">
										{summaryEntries.map(([key, value]) => <KpiCard key={key} label={key.replace(/([A-Z])/g, " $1")} value={value == null ? "—" : String(value)} />)}
									</div>
								)}
								{reportRows.length > 0 && <DataTable rows={reportRows} columns={reportColumns} empty="No report rows for this period." />}
								{reportRows.length === 0 && summaryEntries.length === 0 && <EmptyState title="No data for this period" hint="Change the date range or branch and try again." />}
							</div>
						)
			) : catalog.isLoading ? <LoadingState /> : catalog.error ? <ErrorState message={catalog.error} onRetry={catalog.reload} /> : catalogRows.length === 0 ? <EmptyState title="No reports are available." /> : (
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
