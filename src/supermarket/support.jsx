import { useState } from "react";
import { supermarketApi, apiErrorMessage } from "../API/supermarket.js";
import {
	PageHeader, LoadingState, Modal, FormField, inputClass, StatusBadge, buttonPrimary, useResource, unwrap, unwrapObject,
} from "./ui.jsx";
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
