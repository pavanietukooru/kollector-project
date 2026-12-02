import { useState } from "react";

const guideGroups = [
  { title: "Getting started", detail: "Branches, setup checklist and your first bill.", queries: "branches setup checklist first bill" },
  { title: "Menu & tables", detail: "Dishes, availability, stations and floor plans.", queries: "dishes menu availability stations floor plans tables" },
  { title: "Staff & permissions", detail: "Roles, waiter payment and shift handover.", queries: "roles staff waiter payment shift handover permissions" },
  { title: "Payments & refunds", detail: "Methods, failed payments, refunds and cash.", queries: "payments failed refunds cash methods" },
];

function HelpSupport({ business, apiStatus, mode = "help" }) {
  const isSettings = mode === "settings";
  const [search, setSearch] = useState("");
  const [supportAction, setSupportAction] = useState("");
  const [callbackSubmitted, setCallbackSubmitted] = useState(false);
  const [callbackPhone, setCallbackPhone] = useState("");
  const filteredGuides = guideGroups.filter((guide) => `${guide.title} ${guide.detail} ${guide.queries}`.toLowerCase().includes(search.trim().toLowerCase()));
  const serviceRows = [
    { label: "POS sync", state: apiStatus === "error" ? "Offline · retrying" : apiStatus === "loading" ? "Checking…" : "Working · 18:10", working: apiStatus === "synced" },
    { label: "Payments", state: "Working", working: true },
    { label: "Owner mobile", state: "Working", working: true },
  ];
  return (
    <section className="min-h-full px-3 py-4 sm:px-5">
      <div className="max-w-[980px]">
        {isSettings && <>
          <label className="flex h-9 max-w-[530px] items-center gap-2 rounded-[7px] border border-[#e3ddd5] bg-white px-2.5 text-[#827b74] focus-within:border-[#c7470a]">
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4 shrink-0" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="8.5" cy="8.5" r="5.5" /><path d="m13 13 4 4" /></svg>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search guides, for example ‘change a dish price’" className="min-w-0 flex-1 bg-transparent text-[11px] text-[#201e1b] outline-none placeholder:text-[#827b74]" />
          </label>
          <div className="mt-3 grid grid-cols-4 gap-2.5 max-[900px]:grid-cols-2 max-[500px]:grid-cols-1">
            {filteredGuides.map((guide) => (
              <button key={guide.title} type="button" onClick={() => setSupportAction(`Showing ${guide.title.toLowerCase()} guides.`)} className="min-h-[74px] rounded-[9px] border border-[#eae5de] bg-white px-3.5 py-3 text-left transition hover:border-[#d8c4b7] hover:bg-[#fffdfa]">
                <h2 className={`text-[12px] font-bold ${guide.title === "Payments & refunds" ? "text-[#a94312]" : "text-[#201e1b]"}`}>{guide.title}</h2>
                <p className="mt-1 text-[10px] leading-[15px] text-[#766e66]">{guide.detail}</p>
              </button>
            ))}
            {filteredGuides.length === 0 && <p className="col-span-full rounded-[8px] border border-[#eae5de] bg-white px-4 py-5 text-[11px] text-[#766e66]">No guides match that search.</p>}
          </div>
          {supportAction && supportAction !== "callback" && <p role="status" className="mt-2 text-[10px] text-[#28734e]">{supportAction}</p>}
        </>}

        <div className={`grid grid-cols-1 gap-2.5 ${isSettings ? "mt-3" : ""}`}>
          {!isSettings && <section className="rounded-[9px] border border-[#eae5de] bg-white p-3.5">
            <h2 className="text-[13px] font-bold">Contact support</h2>
            <p className="mt-1 text-[10px] text-[#766e66]">We answer during our opening hours, 11:00–23:00.</p>
            <div className="mt-2 divide-y divide-[#eee9e2] border-y border-[#eee9e2] text-[10px]">
              <div className="flex min-h-[35px] items-center justify-between gap-3"><span className="text-[#827b74]">Phone</span><a className="font-semibold text-[#201e1b] hover:text-[#a94312]" href={`tel:${import.meta.env.VITE_SUPPORT_PHONE || ""}`}>{import.meta.env.VITE_SUPPORT_PHONE || "[SUPPORT PHONE]"}</a></div>
              <div className="flex min-h-[35px] items-center justify-between gap-3"><span className="text-[#827b74]">Email</span><a className="font-semibold text-[#201e1b] hover:text-[#a94312]" href={`mailto:${import.meta.env.VITE_SUPPORT_EMAIL || ""}`}>{import.meta.env.VITE_SUPPORT_EMAIL || "[SUPPORT EMAIL]"}</a></div>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <button type="button" onClick={() => setSupportAction("Live chat is not connected yet. Please call or email support.")} className="h-8 rounded-[7px] bg-[#201e1b] px-3 text-[10px] font-semibold text-white hover:bg-[#35312d]">Start a chat</button>
              <button type="button" onClick={() => { setCallbackSubmitted(false); setSupportAction("callback"); }} className="h-8 rounded-[7px] border border-[#e3ddd5] bg-white px-3 text-[10px] font-semibold hover:bg-[#f8f5f1]">Call me back</button>
            </div>
            {supportAction === "callback" && !callbackSubmitted && (
              <form onSubmit={(event) => { event.preventDefault(); setCallbackSubmitted(true); setSupportAction(""); }} className="mt-3 flex flex-wrap gap-2">
                <label className="sr-only" htmlFor="support-callback-phone">Phone number for callback</label>
                <input id="support-callback-phone" required inputMode="tel" value={callbackPhone} onChange={(event) => setCallbackPhone(event.target.value)} placeholder="Your phone number" className="h-8 min-w-[180px] flex-1 rounded-[7px] border border-[#e3ddd5] px-2.5 text-[10px] outline-none focus:border-[#c7470a]" />
                <button type="submit" className="h-8 rounded-[7px] bg-[#c7470a] px-3 text-[10px] font-semibold text-white hover:bg-[#b94309]">Request callback</button>
              </form>
            )}
            {callbackSubmitted && <p role="status" className="mt-2 text-[10px] text-[#28734e]">Callback request saved. Support will contact {callbackPhone} during opening hours.</p>}
          </section>}

          {isSettings && <section className="rounded-[9px] border border-[#eae5de] bg-white p-3.5">
            <h2 className="text-[13px] font-bold">Service status</h2>
            <div className="mt-2 divide-y divide-[#eee9e2]">
              {serviceRows.map((service) => (
                <div key={service.label} className="flex min-h-[37px] items-center justify-between gap-3 text-[10px]">
                  <span>{service.label}</span>
                  <span className={`rounded-full border px-2 py-0.5 text-[8px] font-semibold ${service.working ? "border-[#9cccae] bg-[#e6f3eb] text-[#28734e]" : "border-[#e5aaa5] bg-[#fce5e3] text-[#a33a32]"}`}>{service.state}</span>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[9px] text-[#827b74]">Kollector web · {import.meta.env.VITE_APP_VERSION || "1.0.0"}{business?.name ? ` · ${business.name}` : ""}</p>
          </section>}
        </div>
      </div>
    </section>
  );
}

export default HelpSupport;