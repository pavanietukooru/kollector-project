import { useEffect, useState } from "react";
import Login from "./pages/Login.jsx";
import ChooseBusiness from "./pages/ChooseBusiness.jsx";
import ChooseBranch from "./pages/ChooseBranch.jsx";
import BranchAccessDenied from "./pages/BranchAccessDenied.jsx";
import BusinessSetup from "./pages/BusinessSetup.jsx";
import BusinessProvisioning from "./pages/BusinessProvisioning.jsx";
import { SupermarketApp } from "./supermarket/SupermarketApp.jsx";
import { SupermarketPOS } from "./supermarket/SupermarketPOS.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import { authApi, organizationApi, setOrganizationId } from "./api";

const PENDING_SETUP_KEY = "kollector_pending_business_setup";
const BUSINESS_SETUP_KEY = "kollector_business_setup";
const USER_CONTEXT_KEY = "kollector_user_context";

const readBusinessSetup = () => {
  try {
    return JSON.parse(localStorage.getItem(BUSINESS_SETUP_KEY) || "null");
  } catch {
    return null;
  }
};

const readUserContext = () => {
  try {
    const user = JSON.parse(localStorage.getItem(USER_CONTEXT_KEY) || "null");
    return user && typeof user === "object" ? user : null;
  } catch {
    return null;
  }
};

const persistUserContext = (user) => {
  if (!user) {
    localStorage.removeItem(USER_CONTEXT_KEY);
    return;
  }
  const {
    id, _id, name, fullName, email, businessType, activeOrganizationId,
    organizationId, role, branchAccessDenied, lastOpenedBranch,
  } = user;
  localStorage.setItem(USER_CONTEXT_KEY, JSON.stringify({
    id, _id, name, fullName, email, businessType, activeOrganizationId,
    organizationId, role, branchAccessDenied, lastOpenedBranch,
  }));
};

const getBusinessOrganizationId = (business) =>
  business?.id ?? business?._id ?? business?.organizationId ?? business?.businessId;

// Keeps the central API-client organization context in sync with the chosen
// business, so every authenticated request carries x-organization-id.
const syncOrganizationContext = (business) => {
  const organizationId = getBusinessOrganizationId(business);
  if (organizationId) setOrganizationId(organizationId);
};

const hasPendingSetupFor = (user) => {
  try {
    const pending = JSON.parse(localStorage.getItem(PENDING_SETUP_KEY) || "null");
    return Boolean(pending?.email && user?.email && pending.email.toLowerCase() === user.email.toLowerCase());
  } catch {
    return false;
  }
};

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(() => authApi.hasSession() && Boolean(readUserContext()));
  const [isCheckingSession, setIsCheckingSession] = useState(() => authApi.hasSession());
  const [sessionRetry, setSessionRetry] = useState(0);
  const [sessionRestoreError, setSessionRestoreError] = useState("");
  const [user, setUser] = useState(() => authApi.hasSession() ? readUserContext() : null);
  const [loginNotice, setLoginNotice] = useState("");
  const [needsBusinessSetup, setNeedsBusinessSetup] = useState(false);
  const [showBusinessSelection, setShowBusinessSelection] = useState(false);
  const [showBranchSelection, setShowBranchSelection] = useState(false);
  const [returnToDashboardAfterBranchSelection, setReturnToDashboardAfterBranchSelection] = useState(false);
  const [showBranchAccessDenied, setShowBranchAccessDenied] = useState(false);
  const [isProvisioning, setIsProvisioning] = useState(false);
  const [businessSetup, setBusinessSetup] = useState(readBusinessSetup);

  useEffect(() => {
    if (user) persistUserContext(user);
  }, [user]);

  useEffect(() => {
    if (businessSetup) localStorage.setItem(BUSINESS_SETUP_KEY, JSON.stringify(businessSetup));
    else localStorage.removeItem(BUSINESS_SETUP_KEY);
  }, [businessSetup]);

  useEffect(() => {
    let active = true;
    if (!authApi.hasSession()) {
      return () => { active = false; };
    }

    authApi.me()
      .then((payload) => {
        if (!active) return;
        const currentUser = payload?.data?.user || payload?.user || payload?.data || payload;
        setUser(currentUser);
        if (currentUser?.branchAccessDenied === true) {
          setBusinessSetup((current) => ({
            ...(current || {}),
            lastOpenedBranch: currentUser.lastOpenedBranch || payload?.lastOpenedBranch,
          }));
          setShowBranchAccessDenied(true);
        }
        // Restore organization context after refresh: prefer the stored business,
        // fall back to the active organization reported by /auth/me.
        const restoredBusiness = readBusinessSetup();
        syncOrganizationContext(restoredBusiness);
        if (!getBusinessOrganizationId(restoredBusiness)) {
          const activeOrgId = currentUser?.activeOrganizationId ?? currentUser?.organizationId ?? payload?.activeOrganizationId;
          if (activeOrgId) setOrganizationId(activeOrgId);
        }
        const hasPendingSetup = hasPendingSetupFor(currentUser);
        setNeedsBusinessSetup(hasPendingSetup);
        if (!hasPendingSetup && !getBusinessOrganizationId(restoredBusiness)) setShowBusinessSelection(true);
        setSessionRestoreError("");
        setIsLoggedIn(true);
      })
      .catch((error) => {
        if (!active) return;
        if (error?.status === 401 || !authApi.hasSession()) {
          authApi.clearSession();
          localStorage.removeItem(USER_CONTEXT_KEY);
          localStorage.removeItem(BUSINESS_SETUP_KEY);
          setUser(null);
          setBusinessSetup(null);
          setIsLoggedIn(false);
          return;
        }

        const cachedUser = readUserContext();
        if (cachedUser && (!error?.status || error.status >= 500)) {
          setUser(cachedUser);
          const restoredBusiness = readBusinessSetup();
          syncOrganizationContext(restoredBusiness);
          if (!getBusinessOrganizationId(restoredBusiness)) {
            const activeOrgId = cachedUser.activeOrganizationId ?? cachedUser.organizationId;
            if (activeOrgId) setOrganizationId(activeOrgId);
          }
          const hasPendingSetup = hasPendingSetupFor(cachedUser);
          setNeedsBusinessSetup(hasPendingSetup);
          if (!hasPendingSetup && !getBusinessOrganizationId(restoredBusiness)) setShowBusinessSelection(true);
          if (cachedUser.branchAccessDenied) setShowBranchAccessDenied(true);
          setIsLoggedIn(true);
          return;
        }

        setSessionRestoreError(error?.message || "Could not verify your saved session. Check your connection and try again.");
      })
      .finally(() => {
        if (active) setIsCheckingSession(false);
      });

    return () => { active = false; };
  }, [sessionRetry]);

  const handleLogin = (payload, accountOptions = {}) => {
    const currentUser = payload?.data?.user || payload?.user || null;
    setUser(currentUser);
    setSessionRestoreError("");
    syncOrganizationContext(businessSetup);
    const loginOrgId = currentUser?.activeOrganizationId ?? currentUser?.organizationId ?? payload?.activeOrganizationId;
    if (loginOrgId) setOrganizationId(loginOrgId);
    if (accountOptions.isStaff) {
      const responseData = payload?.data?.data || payload?.data || payload;
      const branchAccessDenied = responseData?.branchAccessDenied === true || currentUser?.branchAccessDenied === true;
      const staffBusiness = responseData?.business
        || responseData?.organization
        || currentUser?.business
        || currentUser?.organization
        || currentUser?.businesses?.[0]
        || currentUser?.organizations?.[0]
        || null;
      setBusinessSetup(staffBusiness ? {
        ...staffBusiness,
        id: staffBusiness.id ?? staffBusiness._id ?? staffBusiness.organizationId ?? staffBusiness.businessId,
        name: staffBusiness.name ?? staffBusiness.businessName ?? staffBusiness.organizationName,
        lastOpenedBranch: responseData?.lastOpenedBranch || staffBusiness.lastOpenedBranch,
        selectedFromAccount: true,
        isStaff: true,
      } : { lastOpenedBranch: responseData?.lastOpenedBranch, selectedFromAccount: true, isStaff: true });
      setNeedsBusinessSetup(false);
      setShowBusinessSelection(false);
      setShowBranchAccessDenied(branchAccessDenied);
      setShowBranchSelection(!branchAccessDenied);
      setIsProvisioning(false);
    } else if (accountOptions.isNewAccount) {
      localStorage.setItem(PENDING_SETUP_KEY, JSON.stringify({ email: accountOptions.email }));
      setNeedsBusinessSetup(false);
      setShowBusinessSelection(true);
    } else {
      const hasPendingSetup = hasPendingSetupFor(currentUser);
      setNeedsBusinessSetup(hasPendingSetup);
      if (!hasPendingSetup && !accountOptions.isStaff) {
        void organizationApi.list()
          .then(async (payload) => {
            const data = payload?.data ?? payload?.result ?? payload;
            const organizations = Array.isArray(data)
              ? data
              : data?.organizations ?? data?.businesses ?? data?.items ?? [];
            const activeOrganizations = organizations.filter((item) => {
              const employment = String(item.employment_status || item.employmentStatus || "ACTIVE").toUpperCase();
              return employment === "ACTIVE";
            });
            if (activeOrganizations.length === 1) {
              const selected = activeOrganizations[0];
              const organizationId = selected.id ?? selected._id ?? selected.organizationId;
              const organizationType = String(selected.organization_type_code || selected.organizationTypeCode || selected.businessType || "").toUpperCase();
              setOrganizationId(organizationId);
              try {
                await organizationApi.select(organizationId);
              } catch {
                // The selected organization remains active in the UI context even if
                // an optional token rescope is unavailable in this environment.
              }
              setBusinessSetup({
                ...selected,
                id: organizationId,
                name: selected.display_name ?? selected.displayName ?? selected.name ?? selected.businessName,
                type: organizationType,
                businessType: organizationType,
              });
              setShowBusinessSelection(false);
              setShowBranchSelection(true);
            } else if (activeOrganizations.length > 1) {
              setShowBusinessSelection(true);
            } else {
              setNeedsBusinessSetup(true);
            }
          })
          .catch(() => setShowBusinessSelection(true));
      } else {
        setShowBusinessSelection(false);
      }
    }
    setIsLoggedIn(true);
    if (authApi.hasSession()) {
      authApi.me()
        .then((profile) => setUser(profile?.data?.user || profile?.user || profile?.data || profile))
        .catch(() => {});
    }
  };

  const handleLogout = (destination = "login") => {
    void authApi.logout();
    authApi.clearSession();
    localStorage.removeItem(USER_CONTEXT_KEY);
    localStorage.removeItem(BUSINESS_SETUP_KEY);
    setLoginNotice("You have been signed out successfully.");
    setUser(null);
    setBusinessSetup(null);
    setSessionRestoreError("");
    setIsLoggedIn(false);
    setNeedsBusinessSetup(false);
    setShowBusinessSelection(false);
    setShowBranchSelection(false);
    setReturnToDashboardAfterBranchSelection(false);
    setShowBranchAccessDenied(false);
    setIsProvisioning(false);
    window.location.hash = `/${destination}`;
  };

  if (isCheckingSession) {
    return <main className="min-h-screen bg-[#f7f4ee] flex items-center justify-center text-sm text-gray-600">Checking your session...</main>;
  }
  if (sessionRestoreError && !isLoggedIn) {
    return (
      <main className="min-h-screen bg-[#f7f4ee] flex items-center justify-center px-4 text-center">
        <div className="max-w-[420px] rounded-[12px] border border-[#dce4e9] bg-white p-6">
          <h1 className="text-[18px] font-bold text-[#102a43]">Could not restore your session</h1>
          <p role="alert" className="mt-2 text-[12px] text-[#62717c]">{sessionRestoreError}</p>
          <div className="mt-4 flex justify-center gap-2">
            <button type="button" onClick={() => { setSessionRestoreError(""); setIsCheckingSession(true); setSessionRetry((retry) => retry + 1); }} className="h-9 rounded-[7px] bg-[#079b78] px-4 text-[11px] font-semibold text-white">Retry</button>
            <button type="button" onClick={() => handleLogout("login")} className="h-9 rounded-[7px] border border-[#dce4e9] px-4 text-[11px] font-semibold text-[#17212b]">Sign in</button>
          </div>
        </div>
      </main>
    );
  }
  if (!isLoggedIn) {
    return (
      <Login
        onLogin={handleLogin}
        notice={loginNotice}
        onDismissNotice={() => setLoginNotice("")}
      />
    );
  }

  if (showBranchAccessDenied) {
    return (
      <BranchAccessDenied
        user={user}
        business={businessSetup}
        onChooseAnother={() => {
          setShowBranchAccessDenied(false);
          setShowBranchSelection(true);
        }}
        onSignOut={handleLogout}
      />
    );
  }

  if (showBusinessSelection) {
    return (
      <ChooseBusiness
        user={user}
        onContinue={(selectedBusiness) => {
          setBusinessSetup({
            ...selectedBusiness,
            name: selectedBusiness.name,
            type: selectedBusiness.type,
            city: selectedBusiness.city,
          });
          setShowBusinessSelection(false);
          setShowBranchSelection(true);
        }}
        onCreateNewBusiness={() => {
          setShowBusinessSelection(false);
          setNeedsBusinessSetup(true);
        }}
        onStaffSignIn={() => handleLogout("staff")}
        onSignOut={handleLogout}
      />
    );
  }

  if (showBranchSelection) {
    return (
      <ChooseBranch
        user={user}
        business={businessSetup}
        onBack={() => {
          setShowBranchSelection(false);
          if (returnToDashboardAfterBranchSelection) {
            setReturnToDashboardAfterBranchSelection(false);
          } else {
            setShowBusinessSelection(true);
          }
        }}
        onContinue={(selectedBranch, branchCount) => {
          setReturnToDashboardAfterBranchSelection(false);
          setBusinessSetup((current) => ({
            ...(current || {}),
            branch: selectedBranch,
            branchName: selectedBranch.name,
            branchAddress: selectedBranch.address,
            branchCount,
          }));
          setShowBranchAccessDenied(false);
          setShowBranchSelection(false);
          syncOrganizationContext(businessSetup);
          setIsProvisioning(true);
        }}
        onSignOut={handleLogout}
      />
    );
  }

  if (needsBusinessSetup) {
    return (
      <BusinessSetup
        user={user}
        onComplete={(createdBusiness) => {
          localStorage.removeItem(PENDING_SETUP_KEY);
          setNeedsBusinessSetup(false);
          setBusinessSetup(createdBusiness || readBusinessSetup());
          syncOrganizationContext(createdBusiness || readBusinessSetup());
          setIsProvisioning(true);
        }}
        onSignOut={handleLogout}
      />
    );
  }

  if (isProvisioning) {
    return (
      <BusinessProvisioning
        user={user}
        business={businessSetup}
        onComplete={() => setIsProvisioning(false)}
        onSignOut={handleLogout}
      />
    );
  }

  // Supermarket businesses run the dedicated supermarket owner portal (brief:
  // Kollector_Supermarket_Owner_Frontend_CodeGPT_Agent_Brief.md). The restaurant
  // Dashboard is left untouched for restaurant-type businesses.
  const businessType = String(businessSetup?.type ?? businessSetup?.businessType ?? user?.businessType ?? "").toUpperCase();
  const isSupermarket = businessType.includes("SUPERMARKET") || businessType.includes("GROCERY") || businessType.includes("RETAIL");
  if (isSupermarket && businessSetup?.isStaff === true) {
    return <SupermarketPOS business={businessSetup} user={user} />;
  }
  if (isSupermarket) {
    return (
      <SupermarketApp
        business={businessSetup}
        user={user}
        onSignOut={handleLogout}
      />
    );
  }

  return (
    <Dashboard
      user={user}
      business={businessSetup}
      isStaff={businessSetup?.isStaff === true}
      onSignOut={handleLogout}
      onManageBranches={() => {
        setReturnToDashboardAfterBranchSelection(true);
        setShowBranchSelection(true);
      }}
    />
  );
}

export default App;