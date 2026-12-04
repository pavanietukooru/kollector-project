import { useEffect, useMemo, useState } from "react";
import { organizationApi, setOrganizationId } from "../api.js";

const getBusinessList = (payload) => {
  const data = payload?.data ?? payload?.result ?? payload;
  if (Array.isArray(data)) return data;
  return data?.organizations ?? data?.businesses ?? data?.items ?? [];
};

const normalizeBusiness = (business, index) => {
  const name = business.display_name || business.displayName || business.businessName || business.organizationName || business.name || "Business";
  const initials = name.split(/\s+/).filter(Boolean).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  const branches = business.branches ?? business.outlets ?? business.locations;
  const rawType = business.organization_type_code || business.organizationTypeCode || business.businessType || business.organizationType || business.type || "Business";
  const type = String(rawType).toUpperCase() === "SUPERMARKET" ? "Supermarket" : String(rawType).toUpperCase() === "RESTAURANT" ? "Restaurant" : String(rawType);

  return {
    ...business,
    id: business.id ?? business._id ?? business.organizationId ?? business.businessId ?? name,
    name,
    type,
    city: business.city || business.address?.city || "",
    role: business.role || "Owner",
    branches: Array.isArray(branches) ? branches.length : Number(branches) || 1,
    initials,
    accent: ["#e9d7c9", "#dfeaf6", "#d9ebdd", "#f0e7ba"][index % 4],
  };
};

function ChooseBusiness({ user, onContinue, onCreateNewBusiness, onStaffSignIn }) {
  const [selectedId, setSelectedId] = useState(null);
  const [search, setSearch] = useState("");
  const [loadError, setLoadError] = useState(false);
  const [businessOptions, setBusinessOptions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [requestKey, setRequestKey] = useState(0);

  useEffect(() => {
    let active = true;
    organizationApi.list()
      .then((payload) => {
        if (active) {
          const options = getBusinessList(payload)
            .filter((business) => {
              const employment = String(business.employment_status || business.employmentStatus || "ACTIVE").toUpperCase();
              const status = String(business.status || "ACTIVE").toUpperCase();
              return employment === "ACTIVE" && status !== "INACTIVE";
            })
            .map(normalizeBusiness);
          setBusinessOptions(options);
          if (options.length === 1) setSelectedId(options[0].id);
        }
      })
      .catch(() => {
        if (active) setLoadError(true);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, [requestKey]);

  const displayName = user?.name || user?.email?.split("@")[0] || "Kavya";
  const initials = useMemo(
    () =>
      displayName
        .split(/\s+/)
        .filter(Boolean)
        .map((part) => part[0])
        .join("")
        .slice(0, 2)
        .toUpperCase() || "KR",
    [displayName]
  );

  const filteredBusinesses = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return businessOptions;

    return businessOptions.filter((business) => {
      const haystack = [business.name, business.type, business.city, business.role].join(" ").toLowerCase();
      return haystack.includes(term);
    });
  }, [businessOptions, search]);

  const selectedBusiness = businessOptions.find((item) => item.id === selectedId) || null;
  const hasBusinesses = businessOptions.length > 0;

  return (
    <main className="min-h-screen bg-[#dfe1d8] px-4 py-4 antialiased text-[#1a1b1c]">
      <div className="mx-auto max-w-[1200px] overflow-hidden rounded-[10px] border border-[#d5d0c8] bg-[#f3efe9] shadow-[0_0_0_1px_rgba(44,43,41,0.02)]">
        <header className="flex min-h-[73px] items-center justify-between gap-4 border-b border-[#e1d9d1] bg-[#f5f2ee] px-6 py-3 sm:px-8">
          <div className="flex items-center gap-3">
            <img src="/paydiya-mark.svg" alt="" className="h-9 w-9 rounded-lg" />
            <div className="text-[19px] font-bold tracking-[-0.04em] text-[#1f1d1a]">Kollector</div>
          </div>

          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-full bg-[#1d1d20] text-[12px] font-bold text-white">{initials}</div>
            <span className="text-[15px] font-medium text-[#1f1d1a]">{displayName}</span>

          </div>
        </header>

        <section className="flex min-h-[calc(100vh-120px)] items-start justify-center bg-[#f1eee8] px-4 py-10 sm:px-6">
          <div className="w-full max-w-[616px]">
            {isLoading ? (
              <div className="mx-auto w-full max-w-[600px]" aria-busy="true" aria-live="polite">
                <h1 className="text-[30px] font-black leading-tight tracking-[-0.04em] text-[#1b1d20] sm:text-[32px]">Choose your business</h1>
                <p className="mt-2 text-[14px] text-[#615a54]">Select the business you want to manage.</p>
                <p className="mt-4 text-[12px] text-[#766e67]" role="status">Loading your businesses...</p>

                <div className="mt-4 space-y-2.5" aria-hidden="true">
                  {[0, 1, 2].map((item) => (
                    <div key={item} className="flex h-[75px] items-center justify-between rounded-[14px] border border-[#e9e3dc] bg-white px-4">
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span className="h-[46px] w-[46px] shrink-0 animate-pulse rounded-[13px] bg-[#eee9e1]" />
                        <div className="flex flex-col gap-2">
                          <span className={`h-[12px] animate-pulse rounded-full bg-[#eee9e1] ${item === 0 ? "w-[138px]" : "w-[112px]"}`} />
                          <span className={`h-[10px] animate-pulse rounded-full bg-[#f1ede7] ${item === 1 ? "w-[106px]" : "w-[89px]"}`} />
                        </div>
                      </div>
                      <span className="h-[25px] w-[84px] shrink-0 animate-pulse rounded-full bg-[#eee9e1]" />
                    </div>
                  ))}
                </div>

                <div className="mt-[18px] flex justify-end">
                  <button type="button" disabled className="h-[46px] w-[194px] cursor-wait rounded-[10px] bg-[#c7470b] text-[14px] font-semibold text-white">
                    Continue
                  </button>
                </div>
              </div>
            ) : <>
            <h1 className="text-[30px] font-black tracking-[-0.04em] text-[#1b1d20] sm:text-[32px]">Choose your business</h1>
            <p className="mt-2 text-[14px] text-[#615a54]">Select the business you want to manage.</p>

            {loadError ? (
              <div className="mt-4 flex min-h-[512px] items-center justify-center rounded-[12px] border border-[#e8e1d9] bg-white px-5 py-8 sm:px-10">
                <div className="w-full max-w-[440px] text-center">
                  <div className="mx-auto mb-3 grid h-[58px] w-[58px] place-items-center rounded-[17px] bg-[#fde4e2] text-[#a92b24]">
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-7 w-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="8.5" />
                      <path d="M12 8v5M12 16.5h.01" />
                    </svg>
                  </div>
                  <h2 className="text-[22px] font-bold leading-tight text-[#1d1f20]">Couldn&apos;t load your businesses</h2>
                  <p className="mx-auto mt-3 text-[14px] leading-[22px] text-[#5f5954]">
                    Something went wrong on our side. You&apos;re still signed in.
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setIsLoading(true);
                        setLoadError(false);
                        setRequestKey((key) => key + 1);
                      }}
                      className="h-[44px] rounded-[10px] bg-[#c7470b] px-4 text-[14px] font-semibold text-white hover:bg-[#b94309]"
                    >
                      Retry
                    </button>

                  </div>
                </div>
              </div>
            ) : !hasBusinesses ? (
              <div className="mt-4 flex min-h-[512px] items-center justify-center rounded-[12px] border border-[#e8e1d9] bg-white px-5 py-8 sm:px-10">
                <div className="w-full max-w-[420px] text-center">
                  <div className="mx-auto mb-3 grid h-[58px] w-[58px] place-items-center rounded-[17px] bg-[#f0ece6] text-[#504b46]">
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-7 w-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4 10h16v10H4zM3 10l1.5-6h15L21 10M9 20v-6h6v6M8 10V7h8v3" />
                    </svg>
                  </div>
                  <h2 className="text-[22px] font-bold leading-tight text-[#1d1f20]">You don&apos;t have a business yet</h2>
                  <p className="mx-auto mt-3 text-[14px] leading-[22px] text-[#5f5954]">
                    You&apos;re signed in as {user?.email || displayName}. Create your first business to start using Kollector. If you work for someone else&apos;s business, use staff sign-in instead.
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={onCreateNewBusiness}
                      className="h-[44px] rounded-[10px] bg-[#c7470b] px-4 text-[14px] font-semibold text-white hover:bg-[#b94309]"
                    >
                      Create business
                    </button>
                    <button
                      type="button"
                      onClick={onStaffSignIn}
                      className="h-[44px] rounded-[10px] border border-[#e1d9d1] bg-white px-4 text-[14px] font-semibold text-[#1f1f1f] hover:bg-[#f8f6f3]"
                    >
                      Staff sign-in
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="mt-8">
                  <div className="relative">
                    <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[18px] text-[#665f59]">⌕</span>
                    <input
                      type="text"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Search businesses"
                      className="h-[46px] w-full rounded-[10px] border border-[#d4cdc5] bg-[#f6f4f1] pl-11 pr-3 text-[16px] text-[#1d1d1d] outline-none placeholder:text-[#6a615a] focus:border-[#cf7d53] focus:ring-2 focus:ring-[#f4d6c2]"
                    />
                  </div>

                  <div className="mt-3 text-[14px] text-[#6f665f]">{filteredBusinesses.length} businesses</div>

                  {filteredBusinesses.length > 0 ? (
                    <div className="mt-4 max-h-[360px] overflow-y-auto pr-1">
                      <div className="space-y-3">
                        {filteredBusinesses.map((business) => {
                          const isSelected = selectedId === business.id;

                          return (
                            <button
                              key={business.id}
                              type="button"
                              onClick={() => setSelectedId(business.id)}
                              className={`flex w-full items-center justify-between rounded-[12px] border px-4 py-3 text-left transition ${
                                isSelected
                                  ? "border-[#d9d0c8] bg-[#f7f4f1] shadow-[inset_0_0_0_1px_rgba(146,90,48,0.16)]"
                                  : "border-[#d9d0c8] bg-[#f7f4f1] hover:bg-[#f2eee8]"
                              }`}
                            >
                              <div className="flex items-center gap-4">
                                <div
                                  className="grid h-[42px] w-[42px] place-items-center rounded-[10px] text-[18px] font-bold text-[#2d2d2d]"
                                  style={{ backgroundColor: business.accent }}
                                >
                                  {business.initials}
                                </div>

                                <div>
                                  <div className="text-[17px] font-bold tracking-[-0.04em] text-[#1b1d20]">{business.name}</div>
                                  <div className="text-[14px] text-[#655f59]">
                                    {business.type} · {business.city}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-3 text-[13px] text-[#534e49]">
                                <span>
                                  {business.role} · {business.branches} branch{business.branches > 1 ? "es" : ""}
                                </span>
                                <span
                                  className={`inline-flex h-5 w-5 items-center justify-center rounded-full border ${
                                    isSelected ? "border-[#1d1d20] bg-[#1d1d20]" : "border-[#7d736c] bg-transparent"
                                  }`}
                                >
                                  {isSelected && <span className="h-2.5 w-2.5 rounded-full bg-white" />}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 flex min-h-[320px] items-center justify-center rounded-[12px] border border-[#d9d0c8] bg-[#f7f4f1] px-6 py-8">
                      <div className="text-center">
                        <div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-full bg-[#ece4dc] text-[34px] text-[#5f5853]">⌕</div>
                        <h2 className="text-[22px] font-bold tracking-[-0.05em] text-[#1d1f20]">No businesses match your search</h2>
                        <p className="mt-2 text-[14px] text-[#5f5954]">
                          Nothing matches &ldquo;{search}&rdquo;. Check the spelling, or search by another name.
                        </p>
                        <button
                          type="button"
                          onClick={() => setSearch("")}
                          className="mt-5 rounded-[10px] border border-[#d4cdc5] bg-[#f3efe9] px-4 py-2.5 text-[14px] font-semibold text-[#1e1f1f] hover:bg-white"
                        >
                          Clear search
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-7 flex items-center justify-center gap-2 text-[14px] font-semibold text-[#b14a10]">
                  <span className="text-[18px] leading-none">+</span>
                  <button type="button" onClick={onCreateNewBusiness} className="hover:text-[#8d3b0a]">
                    Create a new business
                  </button>
                </div>

                <div className="mt-8 flex items-center justify-end gap-4">
                  <span className="text-[14px] text-[#5b554f]">
                    {selectedBusiness ? "Selected one business to continue" : "Select one business to continue"}
                  </span>
                  <button
                    type="button"
                    disabled={!selectedBusiness}
                    onClick={async () => {
                      if (!selectedBusiness) return;
                      // Store the active organization centrally (client.js sends it as
                      // x-organization-id on every authenticated request).
                      const organizationId = selectedBusiness.id ?? selectedBusiness._id ?? selectedBusiness.organizationId;
                      setOrganizationId(organizationId);
                      // Handoff: selecting an organization issues an org-scoped access token.
                      try {
                        await organizationApi.select(organizationId);
                      } catch {
                        // Non-fatal: proceed with the previously stored token if the
                        // single-org backend resolves context automatically.
                      }
                      onContinue(selectedBusiness);
                    }}
                    className={`h-[52px] min-w-[170px] rounded-[12px] px-5 text-[18px] font-semibold text-white transition ${
                      selectedBusiness ? "bg-[#d05a1b] hover:bg-[#bf4f17]" : "cursor-not-allowed bg-[#d0a98d]"
                    }`}
                  >
                    Continue
                  </button>
                </div>
              </>
            )}
            </>}
          </div>
        </section>
      </div>
    </main>
  );
}

export default ChooseBusiness;
