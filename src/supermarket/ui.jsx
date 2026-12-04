import { useEffect, useId, useState } from "react";

// ---------- formatting ----------
export const money = (value) =>
	`₹${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const compact = (value) =>
	Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 });

export const formatDate = (value) => {
	if (!value) return "—";
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return String(value);
	return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

export const formatDateTime = (value) => {
	if (!value) return "—";
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return String(value);
	return `${date.toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}, ${date.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`;
};

export const toIsoDate = (value) => (value ? new Date(`${value}T00:00:00`).toISOString() : "");

// ---------- states ----------
export function LoadingState({ label = "Loading…" }) {
	return (
		<div role="status" className="flex items-center justify-center gap-2 py-10 text-[12px] text-[#62717c]">
			<span className="h-4 w-4 animate-spin rounded-full border-2 border-[#dce4e9] border-t-[#079b78]" />
			{label}
		</div>
	);
}

export function EmptyState({ title, hint }) {
	return (
		<div className="rounded-[10px] border border-dashed border-[#dce4e9] px-6 py-12 text-center">
			<p className="text-[13px] font-semibold text-[#17212b]">{title || "Nothing here yet"}</p>
			{hint && <p className="mt-1 text-[11px] text-[#62717c]">{hint}</p>}
		</div>
	);
}

export function ErrorState({ message, onRetry }) {
	return (
		<div role="alert" className="rounded-[10px] border border-[#f2d7d3] bg-[#fff5f4] px-4 py-6 text-center">
			<p className="text-[12px] font-semibold text-[#a33a32]">{message || "Could not load data."}</p>
			{onRetry && (
				<button type="button" onClick={onRetry} className="mt-3 h-8 rounded-[7px] border border-[#d8d2cd] px-3 text-[11px] font-semibold hover:bg-white">
					Retry
				</button>
			)}
		</div>
	);
}

// ---------- controls ----------
export function FormField({ label, required, hint, error, children }) {
	return (
		<label className="block">
			<span className="text-[10px] font-semibold text-[#3d4750]">
				{label}
				{required && <span aria-hidden="true" className="ml-0.5 text-[#a33a32]">*</span>}
			</span>
			<div className="mt-1">{children}</div>
			{hint && !error && <span className="mt-0.5 block text-[9px] text-[#82909a]">{hint}</span>}
			{error && <span role="alert" className="mt-0.5 block text-[9px] font-medium text-[#a33a32]">{error}</span>}
		</label>
	);
}

export const inputClass = "h-9 w-full rounded-[7px] border border-[#dce4e9] bg-white px-2.5 text-[11px] text-[#17212b] outline-none focus:border-[#079b78]";

export function SearchInput({ value, onChange, placeholder = "Search…", className = "" }) {
	return (
		<label className={`flex h-9 items-center gap-2 rounded-[7px] border border-[#dce4e9] bg-white px-2.5 ${className}`}>
			<span aria-hidden="true" className="text-[#82909a]">⌕</span>
			<input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="min-w-0 flex-1 bg-transparent text-[11px] outline-none placeholder:text-[#82909a]" />
		</label>
	);
}

export function StatusBadge({ value }) {
	const status = String(value || "UNKNOWN").toUpperCase();
	const tone = status.includes("PENDING") || status.includes("DRAFT") || status.includes("REQUESTED")
		? "bg-[#fdf3e0] text-[#8a5c14]"
		: status.includes("APPROVED") || status.includes("COMPLETED") || status.includes("ACTIVE") || status.includes("RECEIVED") || status.includes("PAID")
			? "bg-[#e3f3ef] text-[#067f64]"
			: status.includes("REJECT") || status.includes("CANCEL") || status.includes("INACTIVE") || status.includes("FAILED") || status.includes("OVERDUE")
				? "bg-[#fdeceb] text-[#a33a32]"
				: "bg-[#eef2f4] text-[#425362]";
	return <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-[9px] font-semibold ${tone}`}>{status}</span>;
}

export function Pagination({ page, totalPages, onChange }) {
	if (!totalPages || totalPages <= 1) return null;
	return (
		<nav aria-label="Pagination" className="flex items-center justify-end gap-1.5 py-2 text-[10px]">
			<button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)} className="h-7 rounded-[6px] border border-[#dce4e9] px-2 disabled:opacity-40">‹ Prev</button>
			<span className="px-1 text-[#62717c]">Page {page} of {totalPages}</span>
			<button type="button" disabled={page >= totalPages} onClick={() => onChange(page + 1)} className="h-7 rounded-[6px] border border-[#dce4e9] px-2 disabled:opacity-40">Next ›</button>
		</nav>
	);
}

// ---------- overlays ----------
export function Modal({ title, onClose, children, footer, wide = false }) {
	useEffect(() => {
		const onKey = (event) => event.key === "Escape" && onClose?.();
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [onClose]);
	return (
		<div className="fixed inset-0 z-[90] grid place-items-center bg-[#102a43]/45 p-4" onMouseDown={(event) => event.target === event.currentTarget && onClose?.()}>
			<section role="dialog" aria-modal="true" aria-label={title} className={`flex max-h-[90vh] w-full flex-col rounded-[12px] bg-white shadow-[0_24px_60px_rgba(16,42,67,0.25)] ${wide ? "max-w-[640px]" : "max-w-[440px]"}`}>
				<header className="flex min-h-[56px] items-center justify-between border-b border-[#eef1f3] px-5">
					<h2 className="text-[14px] font-bold text-[#17212b]">{title}</h2>
					<button type="button" aria-label="Close" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-[6px] border border-[#dce4e9] text-[15px] text-[#425362] hover:bg-[#f4f7f9]">×</button>
				</header>
				<div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">{children}</div>
				{footer && <footer className="flex min-h-[56px] items-center justify-end gap-2 border-t border-[#eef1f3] px-5">{footer}</footer>}
			</section>
		</div>
	);
}

export function Drawer({ title, onClose, children }) {
	useEffect(() => {
		const onKey = (event) => event.key === "Escape" && onClose?.();
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [onClose]);
	return (
		<div className="fixed inset-0 z-[90] bg-[#102a43]/40" onMouseDown={(event) => event.target === event.currentTarget && onClose?.()}>
			<section role="dialog" aria-modal="true" aria-label={title} className="absolute inset-y-0 right-0 flex w-full max-w-[520px] flex-col bg-white shadow-[-12px_0_32px_rgba(16,42,67,0.2)]">
				<header className="flex min-h-[60px] items-center justify-between border-b border-[#eef1f3] px-5">
					<h2 className="text-[15px] font-bold text-[#17212b]">{title}</h2>
					<button type="button" aria-label="Close" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-[6px] border border-[#dce4e9] text-[15px] text-[#425362] hover:bg-[#f4f7f9]">×</button>
				</header>
				<div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
			</section>
		</div>
	);
}

export function ConfirmDialog({ title, message, confirmLabel = "Confirm", danger = false, busy = false, onConfirm, onCancel }) {
	return (
		<Modal
			title={title}
			onClose={onCancel}
			footer={
				<>
					<button type="button" onClick={onCancel} className="h-9 rounded-[7px] border border-[#dce4e9] px-4 text-[11px] font-semibold hover:bg-[#f4f7f9]">Cancel</button>
					<button type="button" disabled={busy} onClick={onConfirm} className={`h-9 rounded-[7px] px-4 text-[11px] font-semibold text-white disabled:opacity-60 ${danger ? "bg-[#a33a32] hover:bg-[#8c2f28]" : "bg-[#079b78] hover:bg-[#067f64]"}`}>{busy ? "Working…" : confirmLabel}</button>
				</>
			}
		>
			<p className="text-[12px] leading-5 text-[#425362]">{message}</p>
		</Modal>
	);
}

// ---------- table ----------
export function DataTable({ columns, rows, keyOf = (row, index) => index, empty = "No records found." }) {
	if (!rows.length) return <EmptyState title={empty} />;
	return (
		<div className="overflow-x-auto rounded-[10px] border border-[#dce4e9] bg-white">
			<table className="w-full min-w-[640px] border-collapse text-left">
				<thead className="border-b border-[#eef1f3] bg-[#f4f7f9] text-[9px] font-semibold uppercase tracking-wide text-[#62717c]">
					<tr>{columns.map((column) => <th key={column.key} className={`px-3 py-2.5 ${column.align === "right" ? "text-right" : ""}`}>{column.label}</th>)}</tr>
				</thead>
				<tbody className="divide-y divide-[#eef1f3] text-[11px]">
					{rows.map((row, index) => (
						<tr key={keyOf(row, index)} className="hover:bg-[#f8fafb]">
							{columns.map((column) => (
								<td key={column.key} className={`px-3 py-2.5 ${column.align === "right" ? "text-right" : ""}`}>{column.render ? column.render(row, index) : String(row[column.key] ?? "—")}</td>
							))}
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}

// ---------- page scaffold ----------
export function PageHeader({ title, subtitle, actions }) {
	return (
		<header className="mb-4 flex flex-wrap items-end justify-between gap-3">
			<div>
				<h1 className="text-[18px] font-bold text-[#17212b]">{title}</h1>
				{subtitle && <p className="mt-0.5 text-[11px] text-[#62717c]">{subtitle}</p>}
			</div>
			{actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
		</header>
	);
}

export function KpiCard({ label, value, hint }) {
	return (
		<div className="rounded-[10px] border border-[#dce4e9] bg-white px-4 py-3">
			<p className="text-[9px] font-semibold uppercase tracking-wide text-[#62717c]">{label}</p>
			<p className="mt-1 text-[18px] font-bold text-[#17212b]">{value}</p>
			{hint && <p className="mt-0.5 text-[9px] text-[#82909a]">{hint}</p>}
		</div>
	);
}

export const buttonPrimary = "h-9 rounded-[7px] bg-[#079b78] px-4 text-[11px] font-semibold text-white hover:bg-[#067f64] disabled:opacity-60";
export const buttonSecondary = "h-9 rounded-[7px] border border-[#dce4e9] bg-white px-4 text-[11px] font-semibold text-[#17212b] hover:bg-[#f4f7f9] disabled:opacity-60";
export const buttonDanger = "h-9 rounded-[7px] bg-[#a33a32] px-4 text-[11px] font-semibold text-white hover:bg-[#8c2f28] disabled:opacity-60";

// Small fetch-state hook shared by every screen: loading / error / data / reload.
export function useResource(fetcher, deps = []) {
	const [state, setState] = useState({ data: null, isLoading: true, error: "" });
	const [attempt, setAttempt] = useState(0);
	useEffect(() => {
		let active = true;
		setState((current) => ({ ...current, isLoading: true, error: "" }));
		fetcher()
			.then((data) => active && setState({ data, isLoading: false, error: "" }))
			.catch((error) => active && setState({ data: null, isLoading: false, error: error?.message || "Request failed." }));
		return () => { active = false; };
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [...deps, attempt]);
	return { ...state, reload: () => setAttempt((value) => value + 1) };
}

// Unwraps the varied response envelopes used by the backend (brief §4).
export const unwrap = (payload, listKeys = []) => {
	const data = payload?.data ?? payload?.result ?? payload;
	if (Array.isArray(data)) return data;
	for (const key of [...listKeys, "items", "results", "rows", "organizations", "businesses", "branches"]) {
		if (Array.isArray(data?.[key])) return data[key];
	}
	return [];
};

export const unwrapObject = (payload, objectKeys = []) => {
	const data = payload?.data ?? payload?.result ?? payload;
	for (const key of objectKeys) {
		if (data?.[key] && typeof data[key] === "object") return data[key];
	}
	return data || {};
};
