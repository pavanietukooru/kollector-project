import { useState } from "react";
import { supermarketApi, apiErrorMessage } from "../API/supermarket.js";
import {
	PageHeader, LoadingState, ErrorState, DataTable, Modal, FormField, inputClass, StatusBadge, buttonPrimary, useResource, unwrap, unwrapObject,
} from "./ui.jsx";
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
						{[["acceptCash", "Accept cash"], ["acceptCard", "Accept card"], ["acceptUpi", "Accept UPI"]].map(([key, label]) => (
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
