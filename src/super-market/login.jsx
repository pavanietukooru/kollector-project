function BranchAccessDenied({ user, business, onChooseAnother, onSignOut }) {
  const displayName = user?.name || user?.email?.split("@")[0] || "Your account";
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const lastBranch = business?.lastOpenedBranch || business?.branch || {};
  const lastBusinessName = lastBranch.businessName || business?.name || business?.businessName || "your last business";
  const lastBranchName = typeof lastBranch === "string"
    ? lastBranch
    : lastBranch.name || lastBranch.branchName || business?.branchName || "your last branch";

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
        <div className="w-full max-w-[482px] rounded-[13px] border border-[#ebe5de] bg-white px-[34px] py-[34px] max-[640px]:px-5">
          <div className="mx-auto mb-3 grid h-[56px] w-[56px] place-items-center rounded-[16px] bg-[#f8e5da] text-[#91390e]">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-7 w-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="5.5" y="10" width="13" height="10" rx="1.5" />
              <path d="M8.5 10V7a3.5 3.5 0 0 1 7 0v3" />
            </svg>
          </div>
          <h1 className="text-center text-[24px] font-extrabold leading-[1.2] text-[#191919] max-[640px]:text-[22px]">
            You don&apos;t have access to this branch
          </h1>
          <p className="mx-auto mt-3 max-w-[410px] text-center text-[14px] leading-[20px] text-[#726b65]">
            This device last opened {lastBusinessName} · {lastBranchName}, but your account isn&apos;t assigned there. Ask the owner to add you, or pick one of your branches.
          </p>
          <div className="mt-5 space-y-2">
            <button type="button" onClick={onChooseAnother} className="h-[46px] w-full rounded-[10px] bg-[#c7470a] text-[14px] font-semibold text-white hover:bg-[#b94309]">
              Choose another branch
            </button>
            <button type="button" onClick={() => onSignOut("login")} className="h-[46px] w-full rounded-[10px] border border-[#e2dcd4] bg-white text-[14px] font-semibold text-[#1f1d1a] hover:bg-[#f8f5f1]">
              Sign out
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}

export default BranchAccessDenied;