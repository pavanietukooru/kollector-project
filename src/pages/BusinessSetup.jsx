import { useState } from "react";
import { organizationApi } from "../api.js";

const steps = [
  { title: "Business type", detail: "Sets up the right tools for the way you sell." },
  { title: "Name", detail: "What customers and staff will see." },
  { title: "Details", detail: "Contact and tax details for bills." },
];

const topBusinessOptions = [
  { label: "Retail Shop", sub: "Products, sales & inventory", icon: "🏪" },
  { label: "Supermarket", sub: "POS, products & inventory", icon: "🛒" },
  { label: "Restaurant", sub: "Tables, orders & kitchen", icon: "🍽️" },
  { label: "Hotel", sub: "Rooms, guests & bookings", icon: "🏨" },
  { label: "Pharmacy", sub: "Products, sales & inventory", icon: "💊" },
];

const secondRowOptions = [
  { label: "Wholesale", icon: "📦" },
  { label: "Distributor", icon: "🚚" },
  { label: "Manufacturer", icon: "🏭" },
  { label: "Electronics Store", icon: "🖥️" },
  { label: "Clothing Store", icon: "👕" },
  { label: "Hardware Store", icon: "🛠️" },
];

const businessTypeValues = {
  "Retail Shop": "retail_shop",
  Supermarket: "supermarket",
  Restaurant: "restaurant",
  Hotel: "hotel",
  Pharmacy: "pharmacy",
  Wholesale: "wholesale",
  Distributor: "distributor",
  Manufacturer: "manufacturer",
  "Electronics Store": "electronics_store",
  "Clothing Store": "clothing_store",
  "Hardware Store": "hardware_store",
};

const normalizeBusinessPhone = (value) => {
  const trimmed = value.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (/^\d{10}$/.test(digits)) return `+91${digits}`;
  if (/^91\d{10}$/.test(digits)) return `+${digits}`;
  if (/^0\d{10}$/.test(digits)) return `+91${digits.slice(1)}`;
  return trimmed;
};

function BusinessSetup({ user, onComplete, onSignOut }) {
  const [step, setStep] = useState(0);
  const [message, setMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [form, setForm] = useState({
    type: "",
    name: "",
    phone: "",
    email: "",
    city: "",
    gstin: "",
    address: "",
    taxId: "",
  });
  const displayName = user?.name || user?.email?.split("@")[0] || "Your account";
  const initials = displayName.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setMessage("");
  };

  const handleBack = () => {
    if (step === 0) {
      setMessage("");
      return;
    }
    setStep((current) => current - 1);
    setMessage("");
  };

  const handleContinue = async (event) => {
    event.preventDefault();

    if (step === 0) {
      if (!form.type) {
        setMessage("Select the type that fits best.");
        return;
      }
      setStep(1);
      setMessage("");
      return;
    }

    if (step === 1) {
      if (!form.name.trim()) {
        setMessage("Enter the name customers and staff will see.");
        return;
      }
      setStep(2);
      setMessage("");
      return;
    }

    if (!form.phone.trim()) {
      setMessage("Enter a contact number for bills and follow-ups.");
      return;
    }

    if (!form.address.trim()) {
      setMessage("Enter your business address for bills.");
      return;
    }

    if (!form.city.trim()) {
      setMessage("Enter your business city.");
      return;
    }

    setIsSaving(true);
    try {
      const requestBody = {
        businessType: businessTypeValues[form.type] || form.type.toLowerCase().replace(/\s+/g, "_"),
        businessName: form.name.trim(),
        businessPhone: normalizeBusinessPhone(form.phone),
        registeredAddress: form.address.trim(),
        city: form.city.trim(),
      };
      if (form.email.trim()) requestBody.businessEmail = form.email.trim();
      if (form.gstin.trim()) requestBody.gstin = form.gstin.trim().toUpperCase();

      const payload = await organizationApi.create(requestBody);
      const created = payload?.data?.organization
        || payload?.organization
        || payload?.data?.business
        || payload?.business
        || payload?.data?.data
        || payload?.data
        || payload;
      const id = created?.id ?? created?._id ?? created?.organizationId ?? created?.businessId;
      if (!id) throw new Error("The business was created but the API did not return an organization ID.");

      const savedBusiness = {
        ...form,
        ...created,
        id,
        name: created.name || created.businessName || form.name.trim(),
        type: created.type || created.businessType || form.type,
        city: created.city || form.city.trim(),
        address: created.address || form.address.trim(),
        completedAt: new Date().toISOString(),
      };
      localStorage.setItem("kollector_business_setup", JSON.stringify(savedBusiness));
      onComplete(savedBusiness);
    } catch (error) {
      const errorMessage = Array.isArray(error?.message)
        ? error.message.join(" ")
        : error?.message;
      setMessage(errorMessage || "Could not create the business. Please check the details and try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const activeStep = Math.min(step, 2);

  return (
    <main className="min-h-screen bg-[#f3efe9] text-[#1c1e1f] antialiased">
      <header className="flex min-h-[66px] items-center justify-between gap-4 border-b border-[#e5e0d8] bg-[#f6f3ef] px-8 py-3 max-[900px]:px-6 max-[640px]:px-4">
        <div className="flex items-center gap-3">
          <img src="/paydiya-mark.svg" alt="" className="h-8 w-8 rounded-lg" />
          <div className="text-[18px] font-bold tracking-[-0.03em] text-[#1f1d1a]">Kollector</div>
        </div>

        <div className="flex items-center gap-3">
          <div className="grid h-8 w-8 place-items-center rounded-full bg-[#1d1d20] text-[11px] font-bold text-white">{initials}</div>
          <div className="hidden text-[14px] font-medium text-[#2b2b2b] sm:block">{displayName}</div>
          <button className="rounded-lg border border-[#d7d2cc] bg-[#f7f5f2] px-4 py-2 text-[14px] font-medium text-[#2b2b2b] hover:bg-white" type="button" onClick={() => onSignOut("login")}>Sign out</button>
        </div>
      </header>

      <section className="mx-auto max-w-[1120px] px-4 pb-14 pt-6 max-[640px]:px-3">
        <div className="mx-auto w-full max-w-[1000px] rounded-[12px] border border-[#d9d0c5] bg-[#f5f1ec] px-6 pb-6 pt-5 shadow-[0_0_0_1px_rgba(0,0,0,0.02)] max-[640px]:px-4">
          <div className="mx-auto max-w-[680px]">
            <div className="flex items-center gap-4 pb-3 text-[12px] font-medium text-[#6b625c]">
              {["Business type", "Name", "Details"].map((label, index) => (
                <div key={label} className="flex items-center gap-2">
                  <span className={`grid h-5 w-5 place-items-center rounded-full text-[10px] font-bold ${index === activeStep ? "bg-[#1d1d1d] text-white" : "bg-[#ece5df] text-[#5e5853]"}`}>
                    {index + 1}
                  </span>
                  <span className={index === activeStep ? "text-[#1c1e1f]" : ""}>{label}</span>
                  {index < 2 && <span className="text-[#9b948e]">—</span>}
                </div>
              ))}
            </div>

            {step === 0 && (
              <>
                <div className="pt-3">
                  <h1 className="text-[30px] font-black leading-tight tracking-[-0.05em] text-[#1d1e20] max-[640px]:text-[28px]">
                    What type of business do you run?
                  </h1>
                  <p className="mt-2 text-[15px] font-normal text-[#5f5b57]">
                    Choose a business type to set up the right tools and modules for your business.
                  </p>
                </div>

                <div className="mt-7 space-y-5">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
                    {topBusinessOptions.map((option) => {
                      const active = form.type === option.label;
                      return (
                        <button
                          key={option.label}
                          type="button"
                          onClick={() => {
                            updateField("type", option.label);
                            setStep(1);
                          }}
                          className={`flex min-h-[134px] flex-col items-center justify-center rounded-xl border px-3 py-4 text-center transition ${active ? "border-[#cf4a08] bg-[#fff9f4] shadow-[0_0_0_1px_rgba(207,74,8,0.12)]" : "border-[#d6d0c7] bg-[#f7f4f1] hover:bg-[#f3efe9]"}`}
                        >
                          <div className="mb-2 text-[30px] leading-none">{option.icon}</div>
                          <div className="text-[15px] font-bold text-[#1d1d1d]">{option.label}</div>
                          <div className="mt-1 text-[12px] leading-4 text-[#6a645d]">{option.sub}</div>
                          <div className="mt-3 h-4 w-4 rounded-full border border-[#7d726a] bg-transparent">
                            {active && <span className="block h-3 w-3 translate-x-[2px] translate-y-[2px] rounded-full bg-[#cf4a08]" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <div>
                    <div className="mb-3 text-[14px] font-medium text-[#5e5a56]">More business types</div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {secondRowOptions.map((option) => {
                        const active = form.type === option.label;
                        return (
                          <button
                            key={option.label}
                            type="button"
                            onClick={() => {
                              updateField("type", option.label);
                              setStep(1);
                            }}
                            className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition ${active ? "border-[#cf4a08] bg-[#fff9f4] text-[#1d1d1d]" : "border-[#d6d0c7] bg-[#f7f4f1] text-[#1c1d1d] hover:bg-[#f3efe9]"}`}
                          >
                            <span className="text-[18px] leading-none">{option.icon}</span>
                            <span className="text-[15px] font-medium">{option.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </>
            )}

            {step === 1 && (
              <div className="pt-4">
                <div className="flex items-center justify-center gap-3 pb-3 text-[12px] font-medium text-[#6b625c]">
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-[#1d1d1d] text-[10px] font-bold text-white">1</span>
                  <span className="text-[#1d1d1d]">Business type</span>
                  <span className="text-[#9b948e]">—</span>
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-[#1d1d1d] text-[10px] font-bold text-white">2</span>
                  <span className="text-[#1d1d1d]">Name</span>
                  <span className="text-[#9b948e]">—</span>
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-[#ece5df] text-[10px] font-bold text-[#5e5853]">3</span>
                  <span>Details</span>
                </div>

                <h2 className="mt-3 text-center text-[30px] font-black leading-tight tracking-[-0.05em] text-[#1d1e20] max-[640px]:text-[28px]">Name your business</h2>
                <p className="mt-2 text-center text-[15px] text-[#5f5b57]">Customers see this name on bills. Staff see it when they sign in.</p>

                <div className="mt-6 flex items-center justify-center gap-2">
                  <div className="inline-flex items-center gap-2 rounded-full border border-[#d9d0c7] bg-[#f7f4f1] px-3 py-2 text-[14px] font-medium text-[#1d1e20]">
                    <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#1d1d1d] text-[10px] text-white">✓</span>
                    <span>Business type</span>
                  </div>
                  <div className="inline-flex items-center gap-2 rounded-full border border-[#d9d0c7] bg-[#f7f4f1] px-3 py-2 text-[14px] font-medium text-[#1d1e20]">
                    <span className="text-base">☰</span>
                    <span>{form.type || "Restaurant"}</span>
                  </div>
                  <button type="button" onClick={() => setStep(0)} className="ml-1 text-[14px] font-medium text-[#cf4a08]">Change</button>
                </div>

                <div className="mt-6 text-left">
                  <label className="text-[14px] font-semibold text-[#1d1e20]">Business name</label>
                  <input
                    autoFocus
                    type="text"
                    value={form.name}
                    onChange={(event) => updateField("name", event.target.value)}
                    placeholder="Enter your business name"
                    className="mt-2 w-full rounded-xl border border-[#cf4a08] bg-white px-4 py-3 text-[15px] text-[#1d1e20] outline-none placeholder:text-[#807a72] focus:ring-2 focus:ring-[#f3c9ad]"
                  />
                  <p className="mt-2 text-[12px] text-[#6b625c]">You can change the name later in Settings.</p>
                </div>

              </div>
            )}

            {step === 2 && (
              <form onSubmit={handleContinue} className="pt-4">
                <div className="flex items-center justify-center gap-4 pb-4 text-[12px] font-medium text-[#6b625c]">
                  <div className="flex items-center gap-2">
                    <span className="grid h-5 w-5 place-items-center rounded-full bg-[#1d1d1d] text-[10px] font-bold text-white">✓</span>
                    <span className="text-[#1c1e1f]">Business type</span>
                  </div>
                  <span className="text-[#9b948e]">—</span>
                  <div className="flex items-center gap-2">
                    <span className="grid h-5 w-5 place-items-center rounded-full bg-[#1d1d1d] text-[10px] font-bold text-white">✓</span>
                    <span className="text-[#1c1e1f]">Name</span>
                  </div>
                  <span className="text-[#9b948e]">—</span>
                  <div className="flex items-center gap-2">
                    <span className="grid h-5 w-5 place-items-center rounded-full bg-[#1d1d1d] text-[10px] font-bold text-white">3</span>
                    <span className="text-[#1c1e1f]">Details</span>
                  </div>
                </div>

                <h2 className="text-center text-[30px] font-black leading-tight tracking-[-0.05em] text-[#1d1e20] max-[640px]:text-[28px]">Business details</h2>
                <p className="mt-2 text-center text-[15px] text-[#5f5b57]">Printed on bills and receipts for Spice Route. You can change these later.</p>

                <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
                  <label className="block text-[14px] font-semibold text-[#1d1e20]">
                    Business phone
                    <input
                      autoFocus
                      type="tel"
                      value={form.phone}
                      onChange={(event) => updateField("phone", event.target.value)}
                      placeholder="+91 98480 01234"
                      className="mt-2 w-full rounded-xl border border-[#d7d0c7] bg-white px-4 py-3 text-[15px] text-[#1d1e20] outline-none placeholder:text-[#807a72] focus:border-[#cf4a08] focus:ring-2 focus:ring-[#f3c9ad]"
                    />
                  </label>

                  <label className="block text-[14px] font-semibold text-[#1d1e20]">
                    Business email (optional)
                    <input
                      type="email"
                      value={form.email}
                      onChange={(event) => updateField("email", event.target.value)}
                      className="mt-2 w-full rounded-xl border border-[#d7d0c7] bg-white px-4 py-3 text-[15px] text-[#1d1e20] outline-none placeholder:text-[#807a72] focus:border-[#cf4a08] focus:ring-2 focus:ring-[#f3c9ad]"
                    />
                  </label>

                  <label className="block text-[14px] font-semibold text-[#1d1e20]">
                    City
                    <input
                      type="text"
                      value={form.city}
                      onChange={(event) => updateField("city", event.target.value)}
                      className="mt-2 w-full rounded-xl border border-[#d7d0c7] bg-white px-4 py-3 text-[15px] text-[#1d1e20] outline-none placeholder:text-[#807a72] focus:border-[#cf4a08] focus:ring-2 focus:ring-[#f3c9ad]"
                    />
                  </label>

                  <label className="block text-[14px] font-semibold text-[#1d1e20]">
                    GSTIN (optional)
                    <input
                      type="text"
                      value={form.gstin}
                      onChange={(event) => updateField("gstin", event.target.value)}
                      placeholder="[YOUR GSTIN]"
                      className="mt-2 w-full rounded-xl border border-[#d7d0c7] bg-white px-4 py-3 text-[15px] text-[#1d1e20] outline-none placeholder:text-[#807a72] focus:border-[#cf4a08] focus:ring-2 focus:ring-[#f3c9ad]"
                    />
                  </label>

                  <label className="block text-[14px] font-semibold text-[#1d1e20] md:col-span-2">
                    Registered address
                    <input
                      type="text"
                      value={form.address}
                      onChange={(event) => updateField("address", event.target.value)}
                      className="mt-2 w-full rounded-xl border border-[#d7d0c7] bg-white px-4 py-3 text-[15px] text-[#1d1e20] outline-none placeholder:text-[#807a72] focus:border-[#cf4a08] focus:ring-2 focus:ring-[#f3c9ad]"
                    />
                  </label>

                </div>
              </form>
            )}

            {message && (
              <p role="alert" className="mt-3 rounded-lg border border-[#e8dfd5] bg-[#faf7f3] px-3 py-2 text-[12px] text-[#655d55]">
                {message}
              </p>
            )}

            <div className="mt-10 flex items-center justify-between gap-4 border-t border-transparent pt-4">
              {step > 0 ? (
                <button type="button" onClick={handleBack} className="min-w-[160px] rounded-xl border border-[#d7d0c7] bg-[#f7f4f1] px-5 py-3 text-[16px] font-semibold text-[#1d1e20] hover:bg-white">
                  Back
                </button>
              ) : (
                <div className="text-[14px] text-[#625d59]">
                  {form.type ? `Selected: ${form.type}` : "Select the type that fits best"}
                </div>
              )}

              <button
                type="button"
                onClick={handleContinue}
                disabled={isSaving}
                className="min-w-[180px] rounded-xl bg-[#c94c0a] px-6 py-3 text-[16px] font-bold text-white shadow-sm transition hover:bg-[#b74309] disabled:cursor-not-allowed disabled:bg-[#d7b39b]"
              >
                {isSaving ? "Creating…" : step === 2 ? "Create business" : "Continue"}
              </button>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
export default BusinessSetup;