import { useEffect, useState } from "react";

function BusinessProvisioning({ user, business, onComplete, onSignOut }) {
  const [isRetrying, setIsRetrying] = useState(true);
  const displayName = user?.name || user?.email?.split("@")[0] || "Your account";
  const initials = displayName.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  const businessName = business?.name || business?.businessName || "Your business";
  const branchName = business?.branchName || business?.branch?.name || business?.branch?.branchName || "Your branch";

  useEffect(() => {
    if (!isRetrying) return undefined;
    const finishSetup = window.setTimeout(onComplete, 3200);
    return () => window.clearTimeout(finishSetup);
  }, [isRetrying, onComplete]);

  const steps = [
    `Signed in as ${user?.email || displayName}`,
    `Business · ${businessName}${business?.selectedFromAccount ? " (from your account)" : ""}`,
    `Branch · ${branchName}${business?.branchCount === 1 ? " (your only branch, so no choice needed)" : ""}`,
    "Role and permissions",
  ];

  return (
    <main className="min-h-screen bg-[#f3efe9] text-[#1c1e1f] antialiased">
      <header className="flex min-h-[66px] items-center justify-between gap-4 border-b border-[#e5e0d8] bg-[#faf8f5] px-8 py-3 max-[640px]:px-4">
        <div className="flex items-center gap-3">
          <img src="/paydiya-mark.svg" alt="" className="h-8 w-8 rounded-lg" />
          <div className="text-[18px] font-bold text-[#1f1d1a]">Kollector</div>
        </div>
        <div className="flex items-center gap-3">
          <div className="grid h-8 w-8 place-items-center rounded-full bg-[#1d1d20] text-[11px] font-bold text-white">{initials}</div>
          <div className="hidden text-[14px] font-medium sm:block">{displayName}</div>
          <button type="button" onClick={() => onSignOut("login")} className="rounded-lg border border-[#e2dcd4] bg-white px-4 py-2 text-[14px] font-semibold hover:bg-[#f8f5f1]">
            Sign out
          </button>
        </div>
      </header>

      <section className="flex min-h-[calc(100vh-66px)] items-center justify-center px-4 py-10">
        {!isRetrying ? (
          <div className="w-full max-w-[514px] rounded-[13px] border border-[#ebe5de] bg-white px-9 py-9 max-[640px]:px-5">
            <div className="mx-auto mb-3 grid h-[58px] w-[58px] place-items-center rounded-[17px] bg-[#fde4e2] text-[#a92b24]">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-7 w-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="8.5" />
                <path d="M12 8v5M12 16.5h.01" />
              </svg>
            </div>
            <h1 className="text-center text-[25px] font-extrabold leading-tight text-[#191919] max-[640px]:text-[22px]">Couldn&apos;t load your workspace</h1>
            <p className="mx-auto mt-3 max-w-[420px] text-center text-[14px] leading-[22px] text-[#726b65]">
              {businessName} · {branchName}. We couldn&apos;t load your role and permissions, so nothing has opened yet.
            </p>
            <div className="mt-5 space-y-2">
              <button type="button" onClick={() => setIsRetrying(true)} className="h-[48px] w-full rounded-[10px] bg-[#c7470a] text-[14px] font-semibold text-white hover:bg-[#b94309]">
                Retry
              </button>
              <button type="button" onClick={() => onSignOut("login")} className="h-[48px] w-full rounded-[10px] border border-[#e2dcd4] bg-white text-[14px] font-semibold text-[#1f1d1a] hover:bg-[#f8f5f1]">
                Sign out
              </button>
            </div>
          </div>
        ) : (
        <div className="w-full max-w-[466px] rounded-[13px] border border-[#ebe5de] bg-white px-8 pb-8 pt-8 max-[640px]:px-5">
          <div className="mb-3 flex justify-center" role="status" aria-label="Preparing your workspace">
            <span className="h-11 w-11 animate-spin rounded-full border-[3px] border-transparent border-t-[#c7470a]" />
          </div>
          <h1 className="text-center text-[25px] font-extrabold leading-tight text-[#191919] max-[640px]:text-[22px]">Preparing your workspace...</h1>
          <p className="mt-2 text-center text-[14px] text-[#726b65]">Loading your role and permissions</p>

          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <span className="rounded-full bg-[#f5f1eb] px-3 py-1 text-[11px] font-medium text-[#514c46]">{businessName}</span>
            <span className="rounded-full bg-[#f5f1eb] px-3 py-1 text-[11px] font-medium text-[#514c46]">{branchName}</span>
          </div>

          <ol className="mt-4" aria-label="Workspace preparation steps">
            {steps.map((label, index) => {
              const complete = index < 3;
              return (
                <li key={label} className="flex min-h-[44px] items-center gap-3 border-t border-[#f0ece7] py-2">
                  <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${complete ? "bg-[#24784f] text-white" : "text-[#c7470a]"}`}>
                    {complete ? (
                      <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4 fill-none stroke-current stroke-[2.5]"><path d="m4.5 10 3.4 3.4 7.6-7.6" /></svg>
                    ) : (
                      <span className="h-5 w-5 animate-spin rounded-full border-2 border-transparent border-t-[#c7470a]" />
                    )}
                  </span>
                  <span className="text-[13px] leading-5 text-[#292724]">{label}</span>
                </li>
              );
            })}
          </ol>
          <p className="mt-3 text-center text-[12px] text-[#827b74]">Only the modules your role allows will open.</p>
        </div>
        )}
      </section>
    </main>
  );
}

export default BusinessProvisioning;