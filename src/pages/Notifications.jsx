import { useEffect, useState } from "react";
import { notificationApi } from "../api";

const sampleNotifications = [
	{ id: "sample-1", type: "Warning", title: "KOT #0457 delayed · 22 min at Main kitchen", meta: "Banjara Hills · T9 · 18:08", unread: true, needsAction: true },
	{ id: "sample-2", type: "Needs review", title: "Cash short by ₹50 at shift close", meta: "Banjara Hills · Meena Iyer · 18:02", unread: true, needsAction: true },
	{ id: "sample-3", type: "Warning", title: "Paneer low · 1.2 kg left, minimum 3 kg", meta: "Banjara Hills · 17:40", unread: true, needsAction: false },
	{ id: "sample-4", type: "Action", title: "Refund awaiting approval · ₹280 on B-2036", meta: "Banjara Hills · Meena Iyer · 17:10", unread: true, needsAction: true },
	{ id: "sample-5", type: "Info", title: "Refund issued · ₹640 on S-1187", meta: "Secunderabad · approved by Anil Mehta · 16:45", unread: false, needsAction: false },
	{ id: "sample-6", type: "Resolved", title: "UPI payment failed · ₹890, paid in cash", meta: "Secunderabad · S-1179 · 15:20", unread: false, needsAction: false },
	{ id: "sample-7", type: "Info", title: "KOT #0212 voided · 1 × Chicken 65", meta: "Secunderabad · T3 · 14:05", unread: false, needsAction: false },
	{ id: "sample-8", type: "Resolved", title: "Card declined · ₹1,318, paid by UPI", meta: "Secunderabad · B-2041 · 12:59", unread: false, needsAction: false },
	{ id: "sample-9", type: "Info", title: "Fish Amritsari marked sold out", meta: "Banjara Hills · 11:30", unread: false, needsAction: false },
	{ id: "sample-10", type: "Critical", title: "Fish (basa) out of stock", meta: "Banjara Hills · 11:20", unread: false, needsAction: false },
];

const notificationTone = {
	Warning: "border-[#e5be67] bg-[#fff4d9] text-[#805b12]",
	"Needs review": "border-[#e5be67] bg-[#fff4d9] text-[#805b12]",
	Action: "border-[#cdb6ed] bg-[#f1eafa] text-[#6d4a9a]",
	Info: "border-[#a8c9ee] bg-[#eaf3fd] text-[#386caa]",
	Resolved: "border-[#9cccae] bg-[#e6f3eb] text-[#28734e]",
	Critical: "border-[#e5aaa5] bg-[#fce5e3] text-[#a33a32]",
};

function Notifications({ isOpen, onClose, branchName, onUnreadCountChange }) {
	const [filter, setFilter] = useState("All");
	const [items, setItems] = useState(sampleNotifications);
	const [showSettings, setShowSettings] = useState(false);
	const [preferences, setPreferences] = useState({ critical: true, operations: true, summaries: false });
	const unreadCount = items.filter((item) => item.unread).length;
	const actionCount = items.filter((item) => item.needsAction).length;
	const visibleItems = items.filter((item) => {
		if (filter === "Unread") return item.unread;
		if (filter === "Needs action") return item.needsAction;
		return true;
	});

	useEffect(() => {
		let active = true;
		notificationApi.list({})
			.then((payload) => {
				if (!active) return;
				const result = payload?.data?.notifications || payload?.notifications || payload?.data?.items || payload?.items || payload?.data || payload;
				if (!Array.isArray(result)) return;
				setItems(result.map((item, index) => ({
					...item,
					id: item.id ?? item._id ?? `notification-${index}`,
					type: item.type || item.category || "Info",
					title: item.title || item.message || item.description || "Notification",
					meta: item.meta || [item.branchName, item.reference, item.time].filter(Boolean).join(" · "),
					unread: item.unread ?? !item.read,
					needsAction: item.needsAction ?? item.actionRequired ?? item.status === "pending",
				})));
			})
			.catch(() => {});
		return () => { active = false; };
	}, []);

	useEffect(() => {
		onUnreadCountChange(unreadCount);
	}, [unreadCount, onUnreadCountChange]);
	useEffect(() => {
		if (!isOpen) return undefined;
		const closeOnEscape = (event) => {
			if (event.key === "Escape") onClose(false);
		};
		window.addEventListener("keydown", closeOnEscape);
		return () => window.removeEventListener("keydown", closeOnEscape);
	}, [isOpen, onClose]);

	const markRead = async (item) => {
		if (!item.unread) return;
		setItems((current) => current.map((notification) => notification.id === item.id ? { ...notification, unread: false, read: true } : notification));
		if (!String(item.id).startsWith("sample-")) {
			try {
				await notificationApi.markRead(item.id);
			} catch {
				setItems((current) => current.map((notification) => notification.id === item.id ? { ...notification, unread: true, read: false } : notification));
			}
		}
	};

	const markAllRead = async () => {
		const previousItems = items;
		setItems((current) => current.map((item) => ({ ...item, unread: false, read: true })));
		try {
			await notificationApi.markAllRead();
		} catch {
			setItems(previousItems);
		}
	};

	if (!isOpen) return null;

	return (
		<div className="fixed inset-0 z-50 flex justify-end bg-black/35" onMouseDown={(event) => event.target === event.currentTarget && onClose(false)}>
			<aside role="dialog" aria-modal="true" aria-labelledby="notifications-title" className="flex h-full w-full max-w-[380px] flex-col border-l border-[#e8e2da] bg-white shadow-[-12px_0_32px_rgba(25,22,18,0.16)]">
				<header className="flex min-h-[58px] items-center justify-between border-b border-[#eee9e2] px-4 py-2.5">
					<div>
						<h2 id="notifications-title" className="text-[15px] font-bold leading-5">Notifications</h2>
						<p className="text-[9px] leading-3 text-[#766e66]">{branchName || "All branches"} · today</p>
					</div>
					  <button type="button" aria-label="Close notifications" onClick={() => onClose(false)} className="grid h-8 w-8 place-items-center rounded-[7px] border border-[#e3ddd5] text-[#514c46] hover:bg-[#f6f3ee]">
						<svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="m5 5 10 10M15 5 5 15" /></svg>
					</button>
				</header>

				<div className="flex h-[36px] shrink-0 items-stretch gap-5 border-b border-[#eee9e2] px-4">
					{["All", "Unread", "Needs action"].map((tab) => (
						<button key={tab} type="button" onClick={() => setFilter(tab)} className={`relative inline-flex items-center gap-1.5 text-[10px] ${filter === tab ? "font-semibold text-[#201e1b]" : "text-[#766e66] hover:text-[#201e1b]"}`}>
							{tab}<span className="text-[9px] text-[#827b74]">{tab === "All" ? items.length : tab === "Unread" ? unreadCount : actionCount}</span>
							{filter === tab && <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#c7470a]" />}
						</button>
					))}
				</div>

				{showSettings ? (
					<section className="flex-1 overflow-y-auto px-4 py-4">
						<button type="button" onClick={() => setShowSettings(false)} className="mb-4 text-[10px] font-semibold text-[#a13d0b]">← Back to notifications</button>
						<h3 className="text-[13px] font-bold">Notification settings</h3>
						<p className="mt-1 text-[10px] text-[#766e66]">Choose which updates appear in your notifications.</p>
						<div className="mt-4 divide-y divide-[#eee9e2]">
							{[["critical", "Critical alerts", "Out-of-stock and payment issues"], ["operations", "Operations", "KOT delays and shift reviews"], ["summaries", "Daily summaries", "End-of-day sales and activity"]].map(([key, label, description]) => (
								<label key={key} className="flex cursor-pointer items-center justify-between gap-3 py-3">
									<span><span className="block text-[10px] font-semibold">{label}</span><span className="mt-0.5 block text-[9px] text-[#766e66]">{description}</span></span>
									<input type="checkbox" checked={preferences[key]} onChange={(event) => setPreferences((current) => ({ ...current, [key]: event.target.checked }))} className="h-4 w-4 accent-[#c7470a]" />
								</label>
							))}
						</div>
					</section>
				) : (
					<div className="flex-1 overflow-y-auto">
						{visibleItems.length > 0 ? visibleItems.map((item) => (
							<button key={item.id} type="button" onClick={() => markRead(item)} className="relative block min-h-[53px] w-full border-b border-[#f0ece7] px-4 py-2 text-left transition hover:bg-[#faf8f5]">
								{item.unread && <span aria-label="Unread" className="absolute left-2 top-3 h-1.5 w-1.5 rounded-full bg-[#c7470a]" />}
								<div className="flex items-center justify-between gap-2 pl-3">
									<span className={`rounded-full border px-1.5 py-0.5 text-[8px] font-semibold ${notificationTone[item.type] || notificationTone.Info}`}>{item.type}</span>
									<span className="truncate text-right text-[8px] text-[#827b74]">{item.meta || branchName || "All branches"}</span>
								</div>
								<p className={`mt-1 pl-3 text-[9px] leading-[14px] ${item.unread ? "font-semibold text-[#201e1b]" : "font-medium text-[#38332e]"}`}>{item.title}</p>
							</button>
						)) : <p className="px-4 py-8 text-center text-[10px] text-[#766e66]">No notifications in this view.</p>}
					</div>
				)}

				<footer className="flex min-h-[48px] shrink-0 items-center justify-between gap-2 border-t border-[#eee9e2] px-4 py-2">
					<button type="button" onClick={markAllRead} disabled={unreadCount === 0} className="text-[10px] font-medium text-[#a13d0b] hover:underline disabled:text-[#9a928a] disabled:no-underline">Mark all as read</button>
					<button type="button" onClick={() => setShowSettings((shown) => !shown)} className="h-7 rounded-[6px] border border-[#e3ddd5] px-2.5 text-[9px] font-medium hover:bg-[#f6f3ee]">Notification settings</button>
				</footer>
			</aside>
		</div>
	);
}

export default Notifications;
