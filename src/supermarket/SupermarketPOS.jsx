import { useEffect, useMemo, useState } from "react";
import { supermarketApi, apiErrorMessage } from "../API/supermarket.js";
import { money, formatDateTime, unwrap, unwrapObject, useResource } from "./ui.jsx";

const POS_NAV = [
	{ path: "/pos/sell", label: "Sell", icon: "▣" },
	{ path: "/pos/payments", label: "Payments", icon: "▤" },
	{ path: "/pos/receipts", label: "Receipts", icon: "▧" },
	{ path: "/pos/shift", label: "Shift", icon: "◷" },
	{ path: "/pos/returns", label: "Returns", icon: "↶" },
];

const POS_PATHS = new Set([...POS_NAV.map((item) => item.path), "/pos/unpaid", "/pos/shift/close"]);

const readPosRoute = () => {
	const route = window.location.hash.replace(/^#/, "").split("?")[0].replace(/\/+$/, "");
	return POS_PATHS.has(route) ? route : "/pos/shift";
};

const getBranchId = (business) => {
	const branch = business?.branch;
	return branch?.id ?? branch?._id ?? business?.branchId ?? "";
};

function DisabledAction({ title, message }) {
	return (
		<section className="sm-pos-panel sm-pos-unavailable">
			<div className="sm-pos-unavailable-icon" aria-hidden="true">⌁</div>
			<p className="sm-pos-eyebrow">BACKEND API REQUIRED</p>
			<h2>{title}</h2>
			<p>{message}</p>
			<button type="button" disabled className="sm-pos-button" title="Unavailable until the backend API is implemented">Unavailable</button>
		</section>
	);
}

function SellScreen({ branchId, navigate }) {
	const [search, setSearch] = useState("");
	const [cart, setCart] = useState([]);
	const products = useResource(
		() => supermarketApi.products({ search: search || undefined, status: "ACTIVE", branchId: branchId || undefined, limit: 20 }),
		[search, branchId],
	);
	const rows = unwrap(products.data, ["products", "items"]);
	const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

	return (
		<div className="sm-pos-sell-layout">
			<section className="sm-pos-panel">
				<div className="sm-pos-page-heading">
					<div><p className="sm-pos-eyebrow">COUNTER</p><h1>New sale</h1><p>Search your catalogue to prepare a cart.</p></div>
					<button type="button" className="sm-pos-quiet-button" onClick={() => navigate("/pos/unpaid")}>Unpaid sales</button>
				</div>
				<label className="sm-pos-search"><span aria-hidden="true">⌕</span><input aria-label="Search products" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name, SKU or barcode" /></label>
				{products.isLoading ? <p className="sm-pos-muted">Loading products…</p> : products.error ? <p role="alert" className="sm-pos-error">{products.error}</p> : rows.length === 0 ? (
					<div className="sm-pos-empty">No products found. Try another search.</div>
				) : (
					<div className="sm-pos-products">
						{rows.map((product) => {
							const productId = product.id ?? product._id;
							const price = Number(product.sellingPrice ?? product.price ?? product.mrp ?? 0);
							return (
								<button type="button" className="sm-pos-product" key={productId} onClick={() => setCart((items) => {
									const existing = items.find((item) => item.id === productId);
									return existing
										? items.map((item) => item.id === productId ? { ...item, quantity: item.quantity + 1 } : item)
										: [...items, { id: productId, name: product.name ?? product.productName, price, quantity: 1 }];
								})}>
									<span><strong>{product.name ?? product.productName}</strong><small>{product.sku ?? product.barcode ?? "Product"}</small></span>
									<span>{money(price)} <b aria-hidden="true">＋</b></span>
								</button>
							);
						})}
					</div>
				)}
			</section>
			<aside className="sm-pos-panel sm-pos-cart">
				<div className="sm-pos-cart-heading"><h2>Cart</h2><span>{cart.length} {cart.length === 1 ? "item" : "items"}</span></div>
				{cart.length === 0 ? <div className="sm-pos-empty">Select products to prepare a draft cart.</div> : (
					<ul className="sm-pos-cart-items">
						{cart.map((item) => (
							<li key={item.id}>
								<div><strong>{item.name}</strong><small>{item.quantity} × {money(item.price)}</small></div>
								<span>{money(item.quantity * item.price)}</span>
							</li>
						))}
					</ul>
				)}
				<div className="sm-pos-total"><span>Indicative total</span><strong>{money(total)}</strong></div>
				<p className="sm-pos-note">Cart is only a local draft. Checkout and payment are unavailable until the backend APIs are ready.</p>
				<button type="button" className="sm-pos-button" disabled title="Checkout is unavailable until the backend API is implemented">Checkout · {money(total)}</button>
				{cart.length > 0 && <button type="button" className="sm-pos-quiet-button sm-pos-clear" onClick={() => setCart([])}>Clear draft</button>}
			</aside>
		</div>
	);
}

function ReceiptsScreen({ branchId, businessName }) {
	const [selectedSale, setSelectedSale] = useState(null);
	const sales = useResource(
		() => supermarketApi.sales({ branchId: branchId || undefined, status: "COMPLETED", page: 1, limit: 30 }),
		[branchId],
	);
	const rows = unwrap(sales.data, ["sales", "items"]);

	return (
		<>
			<section className="sm-pos-panel">
				<div className="sm-pos-page-heading"><div><p className="sm-pos-eyebrow">COUNTER</p><h1>Receipts</h1><p>View and print bills for completed sales.</p></div></div>
				{sales.isLoading ? <p className="sm-pos-muted">Loading receipts…</p> : sales.error ? <p role="alert" className="sm-pos-error">{sales.error}</p> : rows.length === 0 ? (
					<div className="sm-pos-empty">No completed sales found for this branch.</div>
				) : (
					<div className="sm-pos-receipts">
						{rows.map((sale, index) => {
							const saleId = sale.id ?? sale._id;
							return (
								<article key={saleId ?? index} className="sm-pos-receipt">
									<div><strong>{sale.receiptNumber ?? sale.saleNumber ?? sale.orderNumber ?? sale.invoiceNumber ?? saleId ?? "Sale"}</strong><small>{formatDateTime(sale.createdAt ?? sale.saleDate ?? sale.created_at)}</small></div>
									<div><strong>{money(sale.totalAmount ?? sale.total ?? sale.grandTotal ?? 0)}</strong><small>{sale.paymentMethod ?? sale.status ?? "Sale"}</small></div>
									<button type="button" className="sm-pos-receipt-button" disabled={!saleId} onClick={() => setSelectedSale(sale)}>View receipt</button>
								</article>
							);
						})}
					</div>
				)}
			</section>
			{selectedSale && <ReceiptPreview sale={selectedSale} businessName={businessName} onClose={() => setSelectedSale(null)} />}
		</>
	);
}

function ReceiptPreview({ sale, businessName, onClose }) {
	const saleId = sale.id ?? sale._id;
	const detail = useResource(() => supermarketApi.sale(saleId), [saleId]);
	const receipt = Object.keys(unwrapObject(detail.data, ["sale", "order", "receipt"])).length
		? unwrapObject(detail.data, ["sale", "order", "receipt"])
		: sale;
	const items = unwrap(detail.data, ["items", "saleItems", "lines"]);
	const receiptItems = items.length ? items : unwrap(receipt, ["items", "saleItems", "lines"]);
	const payments = unwrap(detail.data, ["payments"]);
	const receiptPayments = payments.length ? payments : unwrap(receipt, ["payments"]);
	const receiptNumber = receipt.receiptNumber ?? receipt.billNumber ?? receipt.invoiceNumber ?? receipt.saleNumber ?? receipt.orderNumber ?? saleId;
	const total = receipt.totalAmount ?? receipt.grandTotal ?? receipt.total ?? receipt.amount;
	const amountSubtotal = receipt.subtotal ?? receipt.subTotal ?? receipt.itemsSubtotal;
	const taxAmount = receipt.taxAmount ?? receipt.totalTax ?? receipt.gstAmount;
	const discountAmount = receipt.discountAmount ?? receipt.discount;
	const paymentMethod = receipt.paymentMethod ?? sale.paymentMethod;

	return (
		<div className="sm-pos-receipt-backdrop">
			<section className="sm-pos-receipt-dialog" role="dialog" aria-modal="true" aria-labelledby="receipt-title">
				<div className="sm-pos-receipt-actions">
					<strong id="receipt-title">Receipt preview</strong>
					<div>
						<button type="button" className="sm-pos-quiet-button" onClick={onClose}>Close</button>
						<button type="button" className="sm-pos-button" disabled={detail.isLoading || Boolean(detail.error)} onClick={() => window.print()}>Print receipt</button>
					</div>
				</div>
				{detail.isLoading ? <p className="sm-pos-muted">Loading sale details…</p> : detail.error ? (
					<p role="alert" className="sm-pos-error">{detail.error}</p>
				) : (
					<div className="sm-pos-receipt-printable">
						<header className="sm-pos-receipt-header">
							<strong>{businessName || "Kollector"}</strong>
							{(receipt.branchName ?? receipt.branch?.name) && <span>{receipt.branchName ?? receipt.branch?.name}</span>}
							<span>Customer receipt</span>
						</header>
						<div className="sm-pos-receipt-meta">
							<div><span>Receipt</span><strong>{receiptNumber}</strong></div>
							<div><span>Date</span><strong>{formatDateTime(receipt.createdAt ?? receipt.saleDate ?? sale.createdAt ?? sale.saleDate)}</strong></div>
							{(receipt.customerName ?? receipt.customer?.name) && <div><span>Customer</span><strong>{receipt.customerName ?? receipt.customer?.name}</strong></div>}
							{(receipt.cashierName ?? receipt.cashier?.name) && <div><span>Cashier</span><strong>{receipt.cashierName ?? receipt.cashier?.name}</strong></div>}
						</div>
						<table className="sm-pos-receipt-items">
							<thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Amount</th></tr></thead>
							<tbody>
								{receiptItems.map((item, index) => {
									const quantity = Number(item.quantity ?? item.qty ?? 0);
									const unitPrice = Number(item.unitPrice ?? item.sellingPrice ?? item.price ?? 0);
									const lineTotal = item.lineTotal ?? item.total ?? item.amount ?? quantity * unitPrice;
									return (
										<tr key={item.id ?? item.productId ?? index}>
											<td>{item.productName ?? item.name ?? item.product?.name ?? "Item"}</td>
											<td>{quantity}</td>
											<td>{money(unitPrice)}</td>
											<td>{money(lineTotal)}</td>
										</tr>
									);
								})}
							</tbody>
						</table>
						<div className="sm-pos-receipt-totals">
							{amountSubtotal != null && <div><span>Subtotal</span><strong>{money(amountSubtotal)}</strong></div>}
							{discountAmount != null && <div><span>Discount</span><strong>-{money(discountAmount)}</strong></div>}
							{taxAmount != null && <div><span>Tax</span><strong>{money(taxAmount)}</strong></div>}
							<div className="sm-pos-receipt-grand-total"><span>Total</span><strong>{money(total)}</strong></div>
						</div>
						<div className="sm-pos-receipt-payment">
							<strong>Payment</strong>
							{receiptPayments.length > 0
								? receiptPayments.map((payment, index) => <div key={payment.id ?? index}><span>{payment.methodName ?? payment.method ?? payment.paymentMethod ?? "Payment"}</span><strong>{money(payment.amount)}</strong></div>)
								: <div><span>{paymentMethod ?? "—"}</span><strong>{total == null ? "—" : money(total)}</strong></div>}
						</div>
						<footer className="sm-pos-receipt-footer">Thank you for your purchase.</footer>
					</div>
				)}
			</section>
		</div>
	);
}

function ReturnsScreen({ branchId }) {
	const [form, setForm] = useState({ orderId: "", orderItemId: "", quantity: "1", reason: "", refundMethod: "CASH" });
	const [busy, setBusy] = useState(false);
	const [feedback, setFeedback] = useState(null);
	const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
	const submit = async (event) => {
		event.preventDefault();
		setFeedback(null);
		if (!branchId) {
			setFeedback({ error: "Select a branch before submitting a return." });
			return;
		}
		setBusy(true);
		try {
			await supermarketApi.createReturn({
				orderId: form.orderId.trim(),
				branchId,
				reason: form.reason.trim(),
				refundMethod: form.refundMethod,
				items: [{ orderItemId: form.orderItemId.trim(), quantity: Number(form.quantity), reason: form.reason.trim(), restock: false }],
			});
			setFeedback({ message: "Return submitted for manager review." });
			setForm({ orderId: "", orderItemId: "", quantity: "1", reason: "", refundMethod: "CASH" });
		} catch (error) {
			setFeedback({ error: apiErrorMessage(error, "Could not submit the return.") });
		} finally {
			setBusy(false);
		}
	};

	return (
		<section className="sm-pos-panel sm-pos-return">
			<div className="sm-pos-page-heading"><div><p className="sm-pos-eyebrow">COUNTER</p><h1>Start a return</h1><p>Submitted returns go to the manager review queue.</p></div></div>
			{feedback && <p role={feedback.error ? "alert" : "status"} className={feedback.error ? "sm-pos-error" : "sm-pos-success"}>{feedback.error ?? feedback.message}</p>}
			<form onSubmit={submit} className="sm-pos-form">
				<label>Receipt / sale ID<input required value={form.orderId} onChange={set("orderId")} placeholder="Enter the original sale ID" /></label>
				<label>Sale item ID<input required value={form.orderItemId} onChange={set("orderItemId")} placeholder="Enter the item ID from the receipt" /></label>
				<label>Quantity<input required type="number" min="1" step="1" value={form.quantity} onChange={set("quantity")} /></label>
				<label>Refund method<select value={form.refundMethod} onChange={set("refundMethod")}><option value="CASH">Cash</option><option value="UPI">UPI</option><option value="CARD">Card</option><option value="STORE_CREDIT">Store credit</option></select></label>
				<label className="sm-pos-form-wide">Reason<input required value={form.reason} onChange={set("reason")} placeholder="Reason for return" /></label>
				<div className="sm-pos-form-wide"><button type="submit" className="sm-pos-button" disabled={busy}>{busy ? "Submitting…" : "Submit return for review"}</button></div>
			</form>
		</section>
	);
}

function PosContent({ route, branchId, navigate, businessName }) {
	if (route === "/pos/sell") return <SellScreen branchId={branchId} navigate={navigate} />;
	if (route === "/pos/receipts") return <ReceiptsScreen branchId={branchId} businessName={businessName} />;
	if (route === "/pos/returns") return <ReturnsScreen branchId={branchId} />;
	if (route === "/pos/payments") return <DisabledAction title="Payments" message="Payment collection and payment history require the cashier payment APIs. No payment can be recorded from this screen." />;
	if (route === "/pos/unpaid") return <DisabledAction title="Unpaid sales" message="The backend does not currently provide cashier unpaid-sale lookup or settlement APIs." />;
	if (route === "/pos/shift/close") return <DisabledAction title="Close shift" message="Shift close, cash reconciliation and shift reports remain unavailable until the backend shift APIs are implemented." />;
	return (
		<div className="sm-pos-shift-layout">
			<section className="sm-pos-panel">
				<p className="sm-pos-eyebrow">BEFORE YOU START</p>
				<h1>Open your shift</h1>
				<p>Orders, bills and payments unlock once a shift is open.</p>
				<div className="sm-pos-detail-list">
					<div><span>Cashier</span><strong>{branchId ? "Assigned cashier" : "Cashier"}</strong></div>
					<div><span>Branch</span><strong>{branchId ? "Selected branch" : "No branch selected"}</strong></div>
					<div><span>Date</span><strong>{new Date().toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</strong></div>
					<div><span>Previous shift</span><strong>Not available</strong></div>
				</div>
			</section>
			<DisabledAction title="Opening cash in drawer" message="Opening cash and shift lifecycle APIs are not available. Sales and payment actions stay locked until they are added." />
		</div>
	);
}

export function SupermarketPOS({ business, user }) {
	const [route, setRoute] = useState(readPosRoute);
	const branchId = getBranchId(business);
	const branchName = business?.branch?.name ?? business?.branchName ?? "Selected branch";
	const userName = user?.name ?? user?.fullName ?? user?.email?.split("@")[0] ?? "Cashier";
	const initials = useMemo(() => userName.split(/\s+/).filter(Boolean).map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "CA", [userName]);

	useEffect(() => {
		const updateRoute = () => setRoute(readPosRoute());
		window.addEventListener("hashchange", updateRoute);
		return () => window.removeEventListener("hashchange", updateRoute);
	}, []);

	const navigate = (path) => {
		window.location.hash = path;
		setRoute(path);
	};
	const activeTab = route === "/pos/unpaid" ? "/pos/sell" : route.startsWith("/pos/shift") ? "/pos/shift" : route;
	const activeLabel = POS_NAV.find((item) => item.path === activeTab)?.label ?? "Shift";

	return (
		<div className="sm-pos-root">
			<header className="sm-pos-topbar">
				<a href="#/pos/shift" className="sm-pos-brand" onClick={(event) => { event.preventDefault(); navigate("/pos/shift"); }}><span>K</span> Kollector</a>
				<div className="sm-pos-topbar-right">
					<span className="sm-pos-api-limited">API actions limited</span>
					<span>{new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false })}</span>
					<span className="sm-pos-topbar-branch">{branchName}</span>
					<span className="sm-pos-avatar" title={userName}>{initials}</span>
				</div>
			</header>
			<aside className="sm-pos-sidebar" aria-label="Cashier navigation">
				<nav>
					{POS_NAV.map((item) => (
						<button key={item.path} type="button" className={activeTab === item.path ? "is-active" : ""} aria-current={activeTab === item.path ? "page" : undefined} onClick={() => navigate(item.path)}>
							<span aria-hidden="true">{item.icon}</span><small>{item.label}</small>
						</button>
					))}
				</nav>
				<div className="sm-pos-sidebar-bottom"><span aria-hidden="true">▦</span><small>Keys</small></div>
			</aside>
			<main className="sm-pos-main">
				<div className="sm-pos-context"><span>{business?.name ?? business?.businessName ?? "Kollector Supermarket"} · {branchName}</span><strong>{activeLabel}</strong></div>
				<PosContent route={route} branchId={branchId} navigate={navigate} businessName={business?.name ?? business?.businessName} />
			</main>
		</div>
	);
}
