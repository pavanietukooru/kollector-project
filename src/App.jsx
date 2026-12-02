import { useEffect, useState } from "react";
import Login from "./pages/Login.jsx";
import ChooseBusiness from "./pages/ChooseBusiness.jsx";
import ChooseBranch from "./pages/ChooseBranch.jsx";
import BranchAccessDenied from "./pages/BranchAccessDenied.jsx";
import BusinessSetup from "./pages/BusinessSetup.jsx";
import BusinessProvisioning from "./pages/BusinessProvisioning.jsx";
import { SupermarketApp } from "./supermarket/SupermarketApp.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import { authApi, setOrganizationId, getStoredOrganizationId } from "./api";

const PENDING_SETUP_KEY = "kollector_pending_business_setup";
const BUSINESS_SETUP_KEY = "kollector_business_setup";

const readBusinessSetup = () => {
  try {
    return JSON.parse(localStorage.getItem(BUSINESS_SETUP_KEY) || "null");
  } catch {
    return null;
  }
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
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(() => authApi.hasSession());
  const [user, setUser] = useState(null);
  const [loginNotice, setLoginNotice] = useState("");
  const [needsBusinessSetup, setNeedsBusinessSetup] = useState(false);
  const [showBusinessSelection, setShowBusinessSelection] = useState(false);
  const [showBranchSelection, setShowBranchSelection] = useState(false);
  const [returnToDashboardAfterBranchSelection, setReturnToDashboardAfterBranchSelection] = useState(false);
  const [showBranchAccessDenied, setShowBranchAccessDenied] = useState(false);
  const [isProvisioning, setIsProvisioning] = useState(false);
  const [businessSetup, setBusinessSetup] = useState(readBusinessSetup);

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
        if (!hasPendingSetup && !getBusinessOrganizationId(businessSetup)) setShowBusinessSelection(true);
        setIsLoggedIn(true);
      })
      .catch(() => authApi.clearSession())
      .finally(() => {
        if (active) setIsCheckingSession(false);
      });

    return () => { active = false; };
  }, []);

  const handleLogin = (payload, accountOptions = {}) => {
    const currentUser = payload?.data?.user || payload?.user || null;
    setUser(currentUser);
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
      setNeedsBusinessSetup(hasPendingSetupFor(currentUser));
      setShowBusinessSelection(true);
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
    setLoginNotice("You have been signed out successfully.");
    setUser(null);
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
  if (businessType.includes("SUPERMARKET") || businessType.includes("GROCERY") || businessType.includes("RETAIL")) {
    return (
      <SupermarketApp
        business={businessSetup}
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