import { useEffect, useState } from "react";
import { kotsApi, ordersApi } from "../api.js";

const unwrapList = (payload, keys) => {
	const data = payload?.data ?? payload?.result ?? payload;
	if (Array.isArray(data)) return data;
	for (const key of keys) {
		if (Array.isArray(data?.[key])) return data[key];
	}
	return [];
};

const unwrapObject = (payload, keys) => {
	const data = payload?.data ?? payload?.result ?? payload;
	for (const key of keys) {
		if (data?.[key] && typeof data[key] === "object") return data[key];
	}
	return data || {};
};

const getId = (record) => record?.id ?? record?._id ?? record?.orderId ?? record?.kotId;
const getStatus = (record) => String(record?.status ?? record?.orderStatus ?? record?.kotStatus ?? "PENDING").toUpperCase();
const getAmount = (record) => Number(record?.totalAmount ?? record?.grandTotal ?? record?.total ?? record?.amount ?? 0);
const money = (value) => `₹${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function StaffOperations({ mode = "Orders", branchName = "Selected branch" }) {
	const [activeTab, setActiveTab] = useState(mode === "Billing" ? "Billing" : "Orders");
	const [orders, setOrders] = useState([]);
	const [kots, setKots] = useState([]);
	const [kdsOverview, setKdsOverview] = useState(null);
	const [selectedOrder, setSelectedOrder] = useState(null);
	const [bill, setBill] = useState(null);
	const [paymentMethods, setPaymentMethods] = useState([]);
	const [selectedPaymentMethodId, setSelectedPaymentMethodId] = useState("");
	const [paymentAmount, setPaymentAmount] = useState("");
	const [tipAmount, setTipAmount] = useState("0");
	const [ordersError, setOrdersError] = useState("");
	const [kotsError, setKotsError] = useState("");
	const [detailError, setDetailError] = useState("");
	const [isLoading, setIsLoading] = useState(true);
	const [isLoadingOrder, setIsLoadingOrder] = useState(false);
	const [isSettling, setIsSettling] = useState(false);
	const [busyKotId, setBusyKotId] = useState("");
	const [notice, setNotice] = useState("");

	const loadOrders = async () => {
		try {
			const payload = await ordersApi.list();
			setOrders(unwrapList(payload, ["orders", "items", "results"]));
			setOrdersError("");
		} catch (error) {
			setOrdersError(error?.message || "Could not load orders.");
		}
	};

	const loadKots = async () => {
		const [listResult, overviewResult] = await Promise.allSettled([
			kotsApi.list(),
			kotsApi.kdsOverview(),
		]);
		if (listResult.status === "fulfilled") {
			setKots(unwrapList(listResult.value, ["kots", "tickets", "items", "results"]));
			setKotsError("");
		} else {
			setKotsError(listResult.reason?.message || "Could not load kitchen tickets.");
		}
		if (overviewResult.status === "fulfilled") {
			setKdsOverview(unwrapObject(overviewResult.value, ["overview", "kds"]));
		} else if (listResult.status === "rejected") {
			setKdsOverview(null);
		}
	};

	const refresh = async () => {
		setIsLoading(true);
		await Promise.all([loadOrders(), loadKots()]);
		setIsLoading(false);
	};

	useEffect(() => {
		let active = true;
		const initialLoad = async () => {
			await Promise.all([loadOrders(), loadKots()]);
			if (active) setIsLoading(false);
		};
		initialLoad();
		const timer = window.setInterval(() => {
			if (active) {
				loadOrders();
				loadKots();
			}
		}, 20000);
		return () => {
			active = false;
			window.clearInterval(timer);
		};
	}, []);

	const openOrder = async (order) => {
		const orderId = getId(order);
		if (!orderId) {
			setDetailError("This order does not include an ID.");
			return;
		}
		setSelectedOrder(order);
		setBill(null);
		setPaymentMethods([]);
		setSelectedPaymentMethodId("");
		setDetailError("");
		setIsLoadingOrder(true);
		const [orderResult, billResult, methodsResult] = await Promise.allSettled([
			ordersApi.get(orderId),
			ordersApi.getBill(orderId),
			ordersApi.getPaymentMethods(),
		]);
		if (orderResult.status === "fulfilled") {
			setSelectedOrder(unwrapObject(orderResult.value, ["order"]));
		} else {
			setDetailError(orderResult.reason?.message || "Could not load order details.");
		}
		if (billResult.status === "fulfilled") {
			const nextBill = unwrapObject(billResult.value, ["bill", "billPreview"]);
			setBill(nextBill);
			const balance = nextBill?.financials?.remainingBalance ?? nextBill?.remainingBalance ?? nextBill?.totalAmount ?? nextBill?.grandTotal ?? nextBill?.total ?? "";
			setPaymentAmount(balance === "" ? "" : String(balance));
		} else {
			setDetailError((current) => current || billResult.reason?.message || "Could not load the bill preview.");
		}
		if (methodsResult.status === "fulfilled") {
			const methods = unwrapList(methodsResult.value, ["paymentMethods", "methods", "items"]);
			setPaymentMethods(methods);
			setSelectedPaymentMethodId(String(methods[0]?.id ?? methods[0]?._id ?? methods[0]?.paymentMethodId ?? ""));
		} else {
			setDetailError((current) => current || methodsResult.reason?.message || "Could not load payment methods.");
		}
		setIsLoadingOrder(false);
	};

	const actOnKot = async (kot, action) => {
		const kotId = getId(kot);
		if (!kotId) return;
		setBusyKotId(String(kotId));
		setKotsError("");
		try {
			await kotsApi[action](kotId);
			setNotice(`Ticket ${kot.ticketNumber || kot.kotNumber || kotId} updated.`);
			await loadKots();
		} catch (error) {
			setKotsError(error?.message || "Could not update this kitchen ticket.");
		} finally {
			setBusyKotId("");
		}
	};

	const settleOrder = async (event) => {
		event.preventDefault();
		const orderId = getId(selectedOrder);
		const amount = Number(paymentAmount);
		if (!orderId || !selectedPaymentMethodId || !Number.isFinite(amount) || amount <= 0) {
			setDetailError("Choose a payment method and enter a valid payment amount.");
			return;
		}
		setIsSettling(true);
		setDetailError("");
		try {
			const idempotencyKey = globalThis.crypto?.randomUUID?.() || `settle-${orderId}-${Date.now()}`;
			const payload = await ordersApi.settle(orderId, {
				idempotencyKey,
				tipAmount: Number(tipAmount) || 0,
				releaseTable: true,
				payments: [{ paymentMethodId: selectedPaymentMethodId, amount }],
			});
			const result = unwrapObject(payload, ["settlement", "result"]);
			setNotice(`Order ${result.orderNumber || orderId} settled.`);
			setSelectedOrder((current) => ({ ...current, status: result.orderStatus || "COMPLETED", ...result }));
			await loadOrders();
		} catch (error) {
			setDetailError(error?.message || "Could not settle this order.");
		} finally {
			setIsSettling(false);
		}
	};

	const overviewRows = Object.entries(kdsOverview || {}).filter(([, value]) => typeof value === "number" || typeof value === "string");
	const heading = activeTab === "Kitchen" ? "Kitchen display" : activeTab === "Billing" ? "Billing" : "Orders";

	return (
		<section className="min-h-full px-3 py-4 sm:px-5" aria-label={`${heading} operations`}>
			<header className="mb-4 flex flex-wrap items-end justify-between gap-3">
				<div><p className="text-[10px] font-semibold uppercase text-[#079b78]">{branchName}</p><h1 className="mt-1 text-[20px] font-bold text-[#17212b]">{heading}</h1><p className="mt-1 text-[11px] text-[#62717c]">Orders and kitchen tickets refresh every 20 seconds.</p></div>
				<button type="button" onClick={refresh} disabled={isLoading} className="h-9 rounded-[7px] border border-[#dce4e9] bg-white px-3 text-[10px] font-semibold text-[#17212b] hover:bg-[#f4f7f9] disabled:opacity-60">{isLoading ? "Refreshing…" : "Refresh"}</button>
			</header>
			<div className="mb-4 flex gap-1 border-b border-[#dce4e9]" role="tablist" aria-label="Staff operations">
				{["Orders", "Kitchen", "Billing"].map((tab) => <button key={tab} type="button" role="tab" aria-selected={activeTab === tab} onClick={() => setActiveTab(tab)} className={`h-9 border-b-2 px-3 text-[11px] font-semibold ${activeTab === tab ? "border-[#079b78] text-[#067f64]" : "border-transparent text-[#62717c] hover:text-[#17212b]"}`}>{tab}</button>)}
			</div>
			{notice && <p role="status" className="mb-3 rounded-[7px] bg-[#e3f3ef] px-3 py-2 text-[10px] text-[#067f64]">{notice}</p>}
			{activeTab === "Kitchen" ? (
				<>
					{overviewRows.length > 0 && <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">{overviewRows.slice(0, 8).map(([label, value]) => <div key={label} className="rounded-[8px] border border-[#dce4e9] bg-white px-3 py-2"><p className="text-[9px] text-[#62717c]">{label.replace(/([A-Z])/g, " $1")}</p><p className="mt-0.5 text-[16px] font-bold text-[#17212b]">{value}</p></div>)}</div>}
					{kotsError && <p role="alert" className="mb-3 text-[10px] text-[#a33a32]">{kotsError}</p>}
					<div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
						{kots.map((kot, index) => {
							const kotId = getId(kot);
							const status = getStatus(kot);
							const nextAction = status === "PENDING" || status === "PRINTED" || status === "ACCEPTED" ? ["start", "Start preparing"] : status === "PREPARING" ? ["markReady", "Mark ready"] : status === "READY" ? ["complete", "Complete"] : null;
							const items = kot.items || kot.kotItems || [];
							return <article key={kotId || index} className="rounded-[8px] border border-[#dce4e9] bg-white p-3">
								<div className="flex items-start justify-between gap-2"><div><h2 className="text-[12px] font-bold text-[#17212b]">KOT {kot.ticketNumber || kot.kotNumber || kot.number || kotId || index + 1}</h2><p className="mt-0.5 text-[9px] text-[#62717c]">{kot.station?.name || kot.stationName || kot.kitchenStation || "Kitchen"} · {kot.table?.name || kot.tableNumber || kot.orderNumber || "Order"}</p></div><span className="rounded-full bg-[#f4f7f9] px-2 py-1 text-[8px] font-semibold text-[#425362]">{status}</span></div>
								<ul className="mt-3 space-y-1 border-t border-[#edf1f3] pt-2 text-[10px]">{items.map((item, itemIndex) => <li key={item.id || itemIndex} className="flex justify-between gap-2"><span>{item.quantity ?? item.qty ?? 1} × {item.name || item.itemName || "Item"}</span><span className="text-[#62717c]">{String(item.status || "PENDING").toUpperCase()}</span></li>)}</ul>
								{nextAction && <button type="button" disabled={busyKotId === String(kotId)} onClick={() => actOnKot(kot, nextAction[0])} className="mt-3 h-8 rounded-[6px] bg-[#079b78] px-3 text-[10px] font-semibold text-white hover:bg-[#067f64] disabled:opacity-60">{busyKotId === String(kotId) ? "Updating…" : nextAction[1]}</button>}
							</article>;
						})}
						{!isLoading && !kots.length && !kotsError && <p className="col-span-full rounded-[8px] border border-dashed border-[#dce4e9] px-4 py-10 text-center text-[11px] text-[#62717c]">No kitchen tickets are available for this branch.</p>}
					</div>
				</>
			) : (
				<>
					{ordersError && <p role="alert" className="mb-3 text-[10px] text-[#a33a32]">{ordersError}</p>}
					<div className="overflow-x-auto rounded-[8px] border border-[#dce4e9] bg-white">
						<table className="w-full min-w-[620px] border-collapse text-left">
							<thead className="border-b border-[#edf1f3] bg-[#f4f7f9] text-[9px] font-semibold uppercase text-[#62717c]"><tr><th className="px-3 py-2.5">Order</th><th className="px-3 py-2.5">Type</th><th className="px-3 py-2.5">Status</th><th className="px-3 py-2.5 text-right">Total</th><th className="px-3 py-2.5 text-right">Action</th></tr></thead>
							<tbody className="divide-y divide-[#edf1f3]">{orders.map((order, index) => {
								const orderId = getId(order);
								return <tr key={orderId || index} className="text-[10px] hover:bg-[#f8fafb]"><td className="px-3 py-2.5 font-semibold">{order.orderNumber || order.orderNo || order.number || orderId || `Order ${index + 1}`}</td><td className="px-3 py-2.5">{order.orderType || order.type || order.serviceType || "—"}</td><td className="px-3 py-2.5">{getStatus(order)}</td><td className="px-3 py-2.5 text-right">{money(getAmount(order))}</td><td className="px-3 py-2.5 text-right"><button type="button" onClick={() => openOrder(order)} className="h-7 rounded-[6px] border border-[#dce4e9] px-2.5 font-semibold text-[#17212b] hover:bg-[#f4f7f9]">Bill / details</button></td></tr>;
							})}{!isLoading && !orders.length && !ordersError && <tr><td colSpan="5" className="px-3 py-10 text-center text-[11px] text-[#62717c]">No orders are available for this branch.</td></tr>}</tbody>
						</table>
					</div>
				</>
			)}
			{selectedOrder && activeTab !== "Kitchen" && <div className="fixed inset-0 z-[80] bg-[#102a43]/35" onMouseDown={(event) => event.target === event.currentTarget && setSelectedOrder(null)}>
				<section role="dialog" aria-modal="true" aria-labelledby="staff-order-title" className="absolute inset-y-0 right-0 flex w-full max-w-[440px] flex-col bg-white shadow-[-12px_0_32px_rgba(16,42,67,0.2)]">
					<header className="flex min-h-[64px] items-center justify-between border-b border-[#dce4e9] px-5"><div><h2 id="staff-order-title" className="text-[16px] font-bold">Order {selectedOrder.orderNumber || selectedOrder.orderNo || getId(selectedOrder)}</h2><p className="text-[10px] text-[#62717c]">{getStatus(selectedOrder)}</p></div><button type="button" aria-label="Close order details" onClick={() => setSelectedOrder(null)} className="h-8 w-8 rounded-[6px] border border-[#dce4e9]">×</button></header>
					<div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
						{isLoadingOrder ? <p role="status" className="text-[11px] text-[#62717c]">Loading order, bill, and payment methods…</p> : <>
							{detailError && <p role="alert" className="rounded-[7px] bg-[#fff1ef] px-3 py-2 text-[10px] text-[#a33a32]">{detailError}</p>}
							<section><h3 className="text-[11px] font-bold">Bill preview</h3><div className="mt-2 space-y-1 rounded-[7px] bg-[#f4f7f9] p-3 text-[10px]">{(bill?.items || bill?.orderItems || selectedOrder.items || []).map((item, index) => <div key={item.id || index} className="flex justify-between gap-3"><span>{item.quantity ?? item.qty ?? 1} × {item.name || item.itemName || "Item"}</span><span>{money(item.total ?? item.amount ?? item.lineTotal ?? item.price)}</span></div>)}<div className="flex justify-between border-t border-[#dce4e9] pt-2 font-bold"><span>Total due</span><span>{money(bill?.financials?.remainingBalance ?? bill?.remainingBalance ?? bill?.totalAmount ?? bill?.grandTotal ?? bill?.total ?? getAmount(selectedOrder))}</span></div></div></section>
							<form onSubmit={settleOrder} className="space-y-3 rounded-[8px] border border-[#dce4e9] p-3"><h3 className="text-[11px] font-bold">Settle payment</h3>{paymentMethods.length ? <><label className="block text-[10px] font-semibold">Payment method<select value={selectedPaymentMethodId} onChange={(event) => setSelectedPaymentMethodId(event.target.value)} className="mt-1 h-9 w-full rounded-[6px] border border-[#dce4e9] bg-white px-2 text-[10px]">{paymentMethods.map((method, index) => <option key={method.id || method.paymentMethodId || index} value={method.id || method.paymentMethodId}>{method.name || method.label || method.type || method.code || "Payment method"}</option>)}</select></label><div className="grid grid-cols-2 gap-2"><label className="block text-[10px] font-semibold">Amount<input required min="0.01" step="0.01" type="number" value={paymentAmount} onChange={(event) => setPaymentAmount(event.target.value)} className="mt-1 h-9 w-full rounded-[6px] border border-[#dce4e9] px-2 text-[10px]" /></label><label className="block text-[10px] font-semibold">Tip<input min="0" step="0.01" type="number" value={tipAmount} onChange={(event) => setTipAmount(event.target.value)} className="mt-1 h-9 w-full rounded-[6px] border border-[#dce4e9] px-2 text-[10px]" /></label></div><button type="submit" disabled={isSettling} className="h-9 rounded-[6px] bg-[#079b78] px-3 text-[10px] font-semibold text-white hover:bg-[#067f64] disabled:opacity-60">{isSettling ? "Settling…" : "Settle order"}</button></> : <p className="text-[10px] text-[#8b5e16]">No active payment methods are configured for this organization.</p>}</form>
						</>}
					</div>
				</section>
			</div>}
		</section>
	);
}

export default StaffOperations;