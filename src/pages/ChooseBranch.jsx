import { useEffect, useMemo, useState } from "react";
import { branchApi } from "../api.js";

const getBranchList = (payload) => {
  const data = payload?.data ?? payload?.result ?? payload;
  if (Array.isArray(data)) return data;
  return data?.branches ?? data?.items ?? data?.results ?? [];
};

const normalizeBranch = (branch) => {
  const statusValue = String(branch.status || "").toLowerCase();
  const isOpen = branch.isOpen ?? branch.isCurrentlyOpen ?? statusValue === "open";
  const rawAddress = branch.address;
  const address = typeof rawAddress === "string"
    ? rawAddress
    : [rawAddress?.line1, rawAddress?.city, rawAddress?.state].filter(Boolean).join(", ");
  const openingHours = branch.hours || branch.openingHours || "Hours not available";

  return {
    ...branch,
    id: branch.id ?? branch._id ?? branch.branchId,
    name: branch.name || branch.branchName || "Branch",
    address,
    hours: openingHours,
    status: isOpen ? "Open" : "Closed",
  };
};

function ChooseBranch({ user, business, onContinue, onBack, onSignOut }) {
  const [selectedId, setSelectedId] = useState(null);
  const [branchOptions, setBranchOptions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [requestKey, setRequestKey] = useState(0);

  useEffect(() => {
    let active = true;
    branchApi.list({ organizationId: business?.id ?? business?._id ?? business?.organizationId })
      .then((payload) => {
        if (!active) return;
        const branches = getBranchList(payload).map(normalizeBranch);
        setBranchOptions(branches);
        setSelectedId(branches[0]?.id ?? null);
      })
      .catch(() => {
        if (active) setLoadError(true);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, [business?.id, business?._id, business?.organizationId, requestKey]);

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

  const selectedBranch = branchOptions.find((branch) => branch.id === selectedId) || null;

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
            <button
              type="button"
              onClick={() => onSignOut("login")}
              className="rounded-lg border border-[#d8d1ca] bg-[#f8f6f3] px-3.5 py-2 text-[14px] font-medium text-[#1e1d1d] hover:bg-white"
            >
              Sign out
            </button>
          </div>
        </header>

        <section className="flex min-h-[calc(100vh-120px)] items-start justify-center bg-[#f1eee8] px-4 py-10 sm:px-6">
          <div className="w-full max-w-[612px]">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 text-[14px] font-medium text-[#1d1d1d] hover:text-[#783b05]"
            >
              <span aria-hidden="true" className="text-[18px] leading-none">←</span>
              <span>{business?.name || "Spice Route"} · Change business</span>
            </button>

            <div className="mt-4">
              <h1 className="text-[30px] font-black leading-tight tracking-[-0.04em] text-[#1b1d20] sm:text-[32px]">Choose your branch</h1>
              <p className="mt-1 text-[14px] text-[#615a54]">Select the branch you want to work with.</p>
            </div>

            {isLoading ? (
              <div className="mt-3" aria-busy="true" aria-live="polite">
                <p className="text-[12px] text-[#766e67]" role="status">Loading branches for {business?.name || "Spice Route"}...</p>
                <div className="mt-3 space-y-2.5" aria-hidden="true">
                  {[0, 1].map((item) => (
                    <div key={item} className="flex h-[79px] items-center justify-between rounded-[15px] border border-[#e9e3dc] bg-white px-4">
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span className="h-[48px] w-[48px] shrink-0 animate-pulse rounded-[14px] bg-[#eee9e1]" />
                        <div className="flex flex-col gap-2">
                          <span className={`h-[13px] animate-pulse rounded-full bg-[#eee9e1] ${item === 0 ? "w-[128px]" : "w-[110px]"}`} />
                          <span className={`h-[11px] animate-pulse rounded-full bg-[#f1ede7] ${item === 0 ? "w-[188px]" : "w-[172px]"}`} />
                        </div>
                      </div>
                      <span className="h-[27px] w-[90px] shrink-0 animate-pulse rounded-full bg-[#eee9e1]" />
                    </div>
                  ))}
                </div>
                <div className="mt-5 flex justify-end">
                  <button type="button" disabled className="h-[48px] w-[204px] cursor-wait rounded-[11px] bg-[#c7470b] text-[14px] font-semibold text-white">
                    Continue
                  </button>
                </div>
              </div>
            ) : loadError ? (
              <div className="mt-4 flex min-h-[470px] items-center justify-center rounded-[13px] border border-[#e8e1d9] bg-white px-5 py-8 sm:px-10">
                <div className="w-full max-w-[420px] text-center">
                  <div className="mx-auto mb-3 grid h-[58px] w-[58px] place-items-center rounded-[17px] bg-[#fde4e2] text-[#a92b24]">
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-7 w-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="8.5" />
                      <path d="M12 8v5M12 16.5h.01" />
                    </svg>
                  </div>
                  <h2 className="text-[22px] font-bold leading-tight text-[#1d1f20]">Couldn&apos;t load branches</h2>
                  <p className="mx-auto mt-3 text-[14px] leading-[22px] text-[#615a54]">Something went wrong on our side. Your business choice is kept.</p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                    <button type="button" onClick={() => {
                      setIsLoading(true);
                      setLoadError(false);
                      setRequestKey((key) => key + 1);
                    }} className="h-[44px] rounded-[10px] bg-[#c7470b] px-4 text-[14px] font-semibold text-white hover:bg-[#b94309]">Retry</button>
                    <button type="button" onClick={onBack} className="h-[44px] rounded-[10px] border border-[#e1d9d1] bg-white px-4 text-[14px] font-semibold text-[#1f1f1f] hover:bg-[#f8f6f3]">Back to business selection</button>
                  </div>
                </div>
              </div>
            ) : branchOptions.length === 0 ? (
              <div className="mt-4 flex min-h-[480px] items-center justify-center rounded-[13px] border border-[#e8e1d9] bg-white px-5 py-8 sm:px-10">
                <div className="w-full max-w-[440px] text-center">
                  <div className="mx-auto mb-3 grid h-[60px] w-[60px] place-items-center rounded-[17px] bg-[#f0ece6] text-[#57534e]">
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-7 w-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" />
                      <circle cx="12" cy="10" r="2.2" />
                    </svg>
                  </div>
                  <h2 className="text-[22px] font-bold leading-tight text-[#1d1f20]">No branches available</h2>
                  <p className="mx-auto mt-3 text-[14px] leading-[22px] text-[#5f5954]">
                    You haven&apos;t been added to a branch at {business?.name || "this business"} yet. Ask the owner or a manager to add you.
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                    <button type="button" onClick={onBack} className="h-[44px] rounded-[10px] bg-[#c7470b] px-4 text-[14px] font-semibold text-white hover:bg-[#b94309]">Back to business selection</button>
                    <button type="button" onClick={() => onSignOut("login")} className="h-[44px] rounded-[10px] border border-[#e1d9d1] bg-white px-4 text-[14px] font-semibold text-[#1f1f1f] hover:bg-[#f8f6f3]">Sign out</button>
                  </div>
                </div>
              </div>
            ) : <>
            <div className="mt-5 space-y-3">
              {branchOptions.map((branch) => {
                const isSelected = selectedId === branch.id;

                return (
                  <button
                    key={branch.id}
                    type="button"
                    onClick={() => setSelectedId(branch.id)}
                    aria-pressed={isSelected}
                    className={`flex min-h-[86px] w-full items-center justify-between gap-3 rounded-[14px] border bg-white px-4 py-3 text-left transition ${
                      isSelected
                        ? "border-[#df5b22] bg-[#fff8f3] shadow-[0_0_0_1px_rgba(207,77,12,0.12)]"
                        : "border-[#e9e3dc] hover:border-[#d9d0c8]"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div
                        className="grid h-[48px] w-[48px] shrink-0 place-items-center rounded-[14px] bg-[#f0ece6] text-[#625d57]"
                      >
                        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" />
                          <circle cx="12" cy="10" r="2.2" />
                        </svg>
                      </div>

                      <div className="min-w-0">
                        <div className="text-[16px] font-bold leading-5 text-[#1b1d20]">{branch.name}</div>
                        <div className="mt-0.5 text-[12px] leading-[17px] text-[#655f59]">{branch.address}</div>
                        <div className="text-[12px] leading-[17px] text-[#655f59]">{branch.hours}</div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                      <span
                        className={`inline-flex h-[25px] items-center gap-1.5 rounded-full px-2.5 text-[12px] font-medium ${branch.status === "Open" ? "bg-[#e0f3e8] text-[#285f43]" : "bg-[#f0ede7] text-[#514d47]"}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${branch.status === "Open" ? "bg-[#33845b]" : "bg-[#8b8478]"}`} />
                        {branch.status === "Open" ? "Open" : "Closed"}
                      </span>

                      <span
                        className={`inline-flex h-[24px] w-[24px] items-center justify-center rounded-full border transition ${isSelected ? "border-[#c7470b] bg-[#c7470b] text-white" : "border-[#d8d1c8] bg-white"}`}
                      >
                        {isSelected && (
                          <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="m4 8 2.5 2.5L12 5" />
                          </svg>
                        )}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {selectedBranch?.status === "Closed" && (
              <div className="mt-4 flex items-start gap-3 rounded-[10px] border border-[#c6d8ef] bg-[#e4efff] px-4 py-3 text-left text-[13px] leading-5 text-[#285483]" role="status">
                <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="mt-0.5 h-4 w-4 shrink-0" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="10" cy="10" r="7.5" />
                  <path d="M10 5.8v4.5l2.8 1.7" />
                </svg>
                <div>
                  <p className="font-semibold">{selectedBranch.name} is closed right now.</p>
                  <p>You can still continue. Its usual hours are 11:00–23:00.</p>
                </div>
              </div>
            )}

            <div className="mt-5 flex items-center justify-between gap-4">
              <span className="text-[12px] text-[#5b554f]">
                {selectedBranch ? `${selectedBranch.name} selected · ${selectedBranch.status.toLowerCase()} now` : "Select one branch to continue"}
              </span>
              <button
                type="button"
                disabled={!selectedBranch}
                onClick={() => selectedBranch && onContinue(selectedBranch, branchOptions.length)}
                className={`inline-flex h-[48px] min-w-[198px] items-center justify-center gap-2 rounded-[11px] px-5 text-[14px] font-semibold text-white transition ${
                  selectedBranch ? "bg-[#c7470b] hover:bg-[#b94309]" : "cursor-not-allowed bg-[#d0a98d]"
                }`}
              >
                <span>Continue</span>
                <span aria-hidden="true">→</span>
              </button>
            </div>
            </>}
          </div>
        </section>
      </div>
    </main>
  );
}

export default ChooseBranch;
