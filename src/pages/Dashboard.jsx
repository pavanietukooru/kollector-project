import { Fragment, useEffect, useState } from "react";
import { branchApi, dashboardApi, floorAreaApi, staffApi, tableApi } from "../api";
import DateRangePicker from "./daterange.jsx";
import Notifications from "./Notifications.jsx";
import HelpSupport from "./HelpSupport.jsx";
import Categories from "./Categories.jsx";
import StaffOperations from "./StaffOperations.jsx";

const navItems = [["Dashboard", "grid"], ["Branches", "store"], ["Menu", "menu"], ["Tables", "table"], ["Orders", "receipt"], ["Billing", "wallet"], ["Staff", "users"], ["Sales", "receipt"], ["Inventory", "box"], ["Finance", "wallet"], ["Reports", "chart"]];
const weekdaySchedule = [
  { day: "Sun", dayOfWeek: 0 },
  { day: "Mon", dayOfWeek: 1 },
  { day: "Tue", dayOfWeek: 2 },
  { day: "Wed", dayOfWeek: 3 },
  { day: "Thu", dayOfWeek: 4 },
  { day: "Fri", dayOfWeek: 5 },
  { day: "Sat", dayOfWeek: 6 },
];
const weekdayLabelsByNumber = Object.fromEntries(weekdaySchedule.map(({ day, dayOfWeek }) => [dayOfWeek, day]));

const getBranchOutletId = (branch) =>
  branch?.restaurantOutletId
  ?? branch?.outletId
  ?? branch?.restaurantOutlet?.id
  ?? branch?.restaurantOutlet?._id
  ?? branch?.outlet?.id
  ?? branch?.outlet?._id;

const getSelectedOutletId = (branchId, branches, fallbackBranch) => {
  if (!branchId || branchId === "all") return undefined;
  const branch = branches.find((item) => String(item.id ?? item._id ?? item.branchId ?? item.outletId) === String(branchId)) || fallbackBranch;
  return getBranchOutletId(branch);
};

function Icon({ name, className = "h-4 w-4" }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    store: <><path d="M3 10h18l-1.4-6H4.4L3 10Z" /><path d="M5 10v10h14V10M9 20v-6h6v6" /></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
    table: <><rect x="3" y="4" width="18" height="13" rx="2" /><path d="M7 17v3m10-3v3M8 8h8" /></>,
    users: <><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.3 2.5-5.5 6-5.5s6 2.2 6 5.5m1-9a3 3 0 1 0 0-6m1 9c2.5.4 4 2.3 4 5" /></>,
    receipt: <><path d="M5 3h14v18l-3-2-3 2-3-2-3 2-2-2V3Z" /><path d="M8 8h8M8 12h8M8 16h4" /></>,
    box: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="M3 8v9l9 5 9-5V8m-9 5v9" /></>,
    wallet: <><rect x="3" y="5" width="18" height="15" rx="2" /><path d="M3 9h18m-5 5h2" /></>,
    chart: <><path d="M4 20V10m5 10V4m5 16v-7m5 7V7" /></>,
    bell: <><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12h4" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.8-.6a8 8 0 0 1-1.8 1l-.3 1.9h-2.8l-.3-1.9a8 8 0 0 1-1.8-1l-1.8.6-1.4-2.4L7 15a7 7 0 0 1 0-2l-1.5-1.2 1.4-2.4 1.8.6a8 8 0 0 1 1.8-1l.3-1.9h2.8l.3 1.9a8 8 0 0 1 1.8 1l1.8-.6 1.4 2.4L19.4 13a7 7 0 0 1 0 2Z" /></>,
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className}>{paths[name] || paths.grid}</svg>;
}

function money(value) {
  const numeric = typeof value === "number" ? value : Number(value);
  return Number.isFinite(numeric) ? `₹${numeric.toLocaleString("en-IN")}` : value || "—";
}

function Dashboard({ user, business, isStaff = false, onSignOut, onManageBranches }) {
  const displayName = user?.name || user?.email?.split("@")[0] || "Kavya";
  const businessName = business?.name || business?.businessName || "Spice Route";
  const businessType = business?.type || "Restaurant";
  const organizationId = business?.id ?? business?._id ?? business?.organizationId;
  const initials = displayName.split(/\s+/).filter(Boolean).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  const [apiData, setApiData] = useState(null);
  const [activePage, setActivePage] = useState(() => isStaff ? "Orders" : "Dashboard");
  const [apiStatus, setApiStatus] = useState("loading");
  const [requestKey, setRequestKey] = useState(0);
  const [errorCode, setErrorCode] = useState("NET-504");
  const [serviceCheck, setServiceCheck] = useState("");
  const [branches, setBranches] = useState(() => Array.isArray(business?.branches) ? business.branches : []);
  const [branchQueryResults, setBranchQueryResults] = useState(null);
  const [selectedBranchId, setSelectedBranchId] = useState(() => {
    const branch = business?.branch;
    return String(branch?.id ?? branch?._id ?? branch?.branchId ?? branch?.outletId ?? business?.branchId ?? business?.outletId ?? "all");
  });
  const [floorBranch, setFloorBranch] = useState("Banjara Hills");
  const [floorTab, setFloorTab] = useState("Floor areas");
  const [floorAreasByBranch, setFloorAreasByBranch] = useState({
    "Banjara Hills": [
      { name: "Ground floor", start: 1, end: 12, tables: 12, seats: 44, openNow: 4, status: "Active" },
      { name: "Terrace", start: 13, end: 20, tables: 8, seats: 32, openNow: 1, occupiedTable: 14, status: "Active" },
    ],
    Secunderabad: [{ name: "Main floor", start: 1, end: 14, tables: 14, seats: 56, openNow: 3, status: "Active" }],
  });
  const [floorAreaDialog, setFloorAreaDialog] = useState(null);
  const [floorAreaDraft, setFloorAreaDraft] = useState({ name: "", firstNumber: "T21", howMany: "2", seatsEach: "8", isActive: false, showAfter: "" });
  const [floorAreaNotice, setFloorAreaNotice] = useState("");
  const [floorAreasLoadError, setFloorAreasLoadError] = useState("");
  const [isSavingFloorArea, setIsSavingFloorArea] = useState(false);
  const [tablesOverview, setTablesOverview] = useState(null);
  const [tableRecords, setTableRecords] = useState([]);
  const [tablesLoaded, setTablesLoaded] = useState(false);
  const [floorDataRefresh, setFloorDataRefresh] = useState(0);
  const [tablesLoadError, setTablesLoadError] = useState("");
  const [tableDialog, setTableDialog] = useState(null);
  const [tableDraft, setTableDraft] = useState({ number: "", floorAreaId: "", seats: "2", status: "Available" });
  const [selectedFloorAreaId, setSelectedFloorAreaId] = useState("");
  const [tableActionError, setTableActionError] = useState("");
  const [isSavingTable, setIsSavingTable] = useState(false);
  const [branchDetailTab, setBranchDetailTab] = useState("Overview");
  const [branchDetailNotice, setBranchDetailNotice] = useState("");
  const [branchAddressData, setBranchAddressData] = useState(null);
  const [branchOperatingHours, setBranchOperatingHours] = useState(null);
  const [branchHolidays, setBranchHolidays] = useState([]);
  const [holidayDraft, setHolidayDraft] = useState({ date: "", name: "" });
  const [branchDetailLoadError, setBranchDetailLoadError] = useState("");
  const [statusConfirmBranchId, setStatusConfirmBranchId] = useState(null);
  const [pauseReason, setPauseReason] = useState("Kitchen maintenance");
  const [resumeAt, setResumeAt] = useState("20:00");
  const [isSavingBranchStatus, setIsSavingBranchStatus] = useState(false);
  const [branchStatusError, setBranchStatusError] = useState("");
  const [isBranchMenuOpen, setIsBranchMenuOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [branchSearch, setBranchSearch] = useState("");
  const [branchFilter, setBranchFilter] = useState("All");
  const [staffRecords, setStaffRecords] = useState([]);
  const [staffCounters, setStaffCounters] = useState({ total: 0, active: 0, invited: 0, onShiftToday: 0 });
  const [staffSearch, setStaffSearch] = useState("");
  const [staffRoleFilter, setStaffRoleFilter] = useState("ALL");
  const [staffStatusFilter, setStaffStatusFilter] = useState("ALL");
  const [staffPage, setStaffPage] = useState(1);
  const [staffPageInfo, setStaffPageInfo] = useState({ page: 1, limit: 10, total: null, totalPages: null });
  const [isLoadingStaff, setIsLoadingStaff] = useState(false);
  const [staffLoadError, setStaffLoadError] = useState("");
  const [staffNotice, setStaffNotice] = useState("");
  const [staffDialog, setStaffDialog] = useState(null);
  const [staffDraft, setStaffDraft] = useState({ name: "", email: "", phone: "", roleId: "", designation: "Waiter", branchIds: [] });
  const [staffActionError, setStaffActionError] = useState("");
  const [staffInviteResult, setStaffInviteResult] = useState(null);
  const [staffDeactivateCheck, setStaffDeactivateCheck] = useState(null);
  const [isSavingStaff, setIsSavingStaff] = useState(false);
  const [branchesLoadError, setBranchesLoadError] = useState(false);
  const [branchSyncMessage, setBranchSyncMessage] = useState("Last successful sync 18:10");
  const [branchForm, setBranchForm] = useState({ name: "", city: "", address: "", phone: "", gstin: "", opensAt: "11:00", closesAt: "23:00", workingDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], status: "Open" });
  const [branchFormError, setBranchFormError] = useState("");
  const [isCreatingBranch, setIsCreatingBranch] = useState(false);
  const [branchNotice, setBranchNotice] = useState("");
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [appliedDateRange, setAppliedDateRange] = useState(() => {
    const today = new Date();
    const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    return { preset: "Today", startDate: date, endDate: date };
  });

  const refreshBranches = () => {
    const organizationId = business?.id ?? business?._id ?? business?.organizationId;
    setBranchesLoadError(false);
    setBranchSyncMessage("Checking service status…");

    return branchApi.list({ organizationId })
      .then((payload) => {
        const result = payload?.data?.branches || payload?.branches || payload?.data?.items || payload?.items || payload?.data || payload;
        if (Array.isArray(result)) {
          setBranches(result.map((branch) => ({
            ...branch,
            id: branch.id ?? branch._id ?? branch.branchId ?? branch.outletId,
            name: branch.name || branch.branchName || "Branch",
          })));
          setBranchesLoadError(false);
          setBranchSyncMessage("Last successful sync 18:10");
        } else {
          setBranches([]);
          setBranchesLoadError(true);
          setBranchSyncMessage("Last successful sync 18:10");
        }
      })
      .catch((error) => {
        setBranchesLoadError(true);
        setBranchSyncMessage(error?.message ? `Last successful sync 18:10 · ${error.message}` : "Last successful sync 18:10");
        if (business?.branches?.length) {
          setBranches(business.branches.map((branch) => ({
            ...branch,
            id: branch.id ?? branch._id ?? branch.branchId ?? branch.outletId,
            name: branch.name || branch.branchName || "Branch",
          })));
        } else if (business?.branch) {
          setBranches([{ ...business.branch, id: business.branch.id ?? business.branch._id ?? business.branchId, name: business.branch.name || business.branchName || "Branch" }]);
        }
      });
  };

  useEffect(() => {
    let active = true;
    const organizationId = business?.id ?? business?._id ?? business?.organizationId;
    if (!active) return () => {};
    branchApi.list({ organizationId })
      .then((payload) => {
        if (!active) return;
        const result = payload?.data?.branches || payload?.branches || payload?.data?.items || payload?.items || payload?.data || payload;
        if (Array.isArray(result)) {
          setBranches(result.map((branch) => ({
            ...branch,
            id: branch.id ?? branch._id ?? branch.branchId ?? branch.outletId,
            name: branch.name || branch.branchName || "Branch",
          })));
          setBranchesLoadError(false);
          setBranchSyncMessage("Last successful sync 18:10");
        } else {
          setBranches([]);
          setBranchesLoadError(true);
          setBranchSyncMessage("Last successful sync 18:10");
        }
      })
      .catch(() => {
        if (active) {
          setBranchesLoadError(true);
          setBranchSyncMessage("Last successful sync 18:10");
          if (business?.branches?.length) {
            setBranches(business.branches.map((branch) => ({
              ...branch,
              id: branch.id ?? branch._id ?? branch.branchId ?? branch.outletId,
              name: branch.name || branch.branchName || "Branch",
            })));
          } else if (business?.branch) {
            setBranches([{ ...business.branch, id: business.branch.id ?? business.branch._id ?? business.branchId, name: business.branch.name || business.branchName || "Branch" }]);
          }
        }
      });
    return () => { active = false; };
  }, [business?.id, business?._id, business?.organizationId, business?.branch, business?.branchName, business?.branch?.id, business?.branch?._id, business?.branch?.name, business?.branchId, business?.branches?.length]);

  useEffect(() => {
    if (activePage !== "Branches") return undefined;
    let active = true;
    const organizationId = business?.id ?? business?._id ?? business?.organizationId;
    const status = {
      All: "ALL",
      Open: "ACTIVE",
      Closed: "INACTIVE",
      "Temporarily unavailable": "SUSPENDED",
    }[branchFilter] || "ALL";
    const timer = setTimeout(() => {
      branchApi.list({ organizationId, status, search: branchSearch.trim() || undefined })
        .then((payload) => {
          if (!active) return;
          const result = payload?.data?.branches || payload?.branches || payload?.data?.items || payload?.items || payload?.data || payload;
          if (!Array.isArray(result)) {
            setBranchQueryResults(null);
            return;
          }
          setBranchQueryResults(result.map((branch) => ({
            ...branch,
            id: branch.id ?? branch._id ?? branch.branchId ?? branch.outletId,
            name: branch.name || branch.branchName || "Branch",
          })));
        })
        .catch(() => {
          if (active) setBranchQueryResults(null);
        });
    }, branchSearch.trim() ? 250 : 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [activePage, business?.id, business?._id, business?.organizationId, branchFilter, branchSearch]);

  useEffect(() => {
    if (activePage !== "Staff") return undefined;
    let active = true;
    setIsLoadingStaff(true);
    setStaffLoadError("");
    const timer = setTimeout(() => {
      staffApi.list({
        search: staffSearch.trim() || undefined,
        roleId: staffRoleFilter === "ALL" ? undefined : staffRoleFilter,
        branchId: selectedBranchId === "all" ? undefined : selectedBranchId,
        status: staffStatusFilter === "ALL" ? undefined : staffStatusFilter,
        page: staffPage,
        limit: 10,
      }).then((payload) => {
        if (!active) return;
        const result = payload?.data?.staff || payload?.staff || payload?.data?.items || payload?.items || payload?.data || payload;
        if (!Array.isArray(result)) throw new Error("The staff response did not contain a staff list.");
        setStaffRecords(result.map((person) => ({
          ...person,
          id: person.id ?? person._id ?? person.staffId,
          name: person.fullName || person.name || [person.firstName, person.lastName].filter(Boolean).join(" ") || "Staff member",
          roleId: person.roleId ?? person.role?.id ?? person.role?._id,
          role: typeof person.role === "string"
            ? person.role
            : person.role?.name || person.role?.code || person.position?.name || person.position?.code || person.position || "Staff",
          branchIds: person.branchIds || person.branches?.map((branch) => branch.id ?? branch._id ?? branch.branchId) || [],
          status: person.status || (person.isActive === false ? "INACTIVE" : "ACTIVE"),
        })));
        const counters = payload?.data?.counters || payload?.counters || {};
        setStaffCounters({
          total: Number(counters.total ?? result.length),
          active: Number(counters.active ?? result.filter((person) => String(person.status).toUpperCase() === "ACTIVE").length),
          invited: Number(counters.invited ?? result.filter((person) => String(person.status).toUpperCase() === "INVITED").length),
          onShiftToday: Number(counters.onShiftToday ?? 0),
        });
        const pagination = payload?.data?.pagination || payload?.pagination || payload?.data?.meta || payload?.meta || {};
        setStaffPageInfo({
          page: Number(pagination.page ?? pagination.currentPage ?? staffPage),
          limit: Number(pagination.limit ?? pagination.perPage ?? 10),
          total: Number.isFinite(Number(pagination.total ?? pagination.totalItems)) ? Number(pagination.total ?? pagination.totalItems) : null,
          totalPages: Number.isFinite(Number(pagination.totalPages ?? pagination.pages)) ? Number(pagination.totalPages ?? pagination.pages) : null,
        });
        setStaffLoadError("");
        setIsLoadingStaff(false);
      }).catch((error) => {
        if (active) {
          setStaffLoadError(error?.message || "Could not load staff.");
          setIsLoadingStaff(false);
        }
      });
    }, staffSearch.trim() ? 250 : 0);
    return () => { active = false; clearTimeout(timer); };
  }, [activePage, business?.id, business?._id, business?.organizationId, business?.branch, branches, selectedBranchId, staffSearch, staffRoleFilter, staffStatusFilter, staffPage]);

  useEffect(() => {
    let active = true;
    const organizationId = business?.id ?? business?._id ?? business?.organizationId;
    if (!organizationId) {
      setErrorCode("ORG-403");
      setApiStatus("error");
      setServiceCheck("No organization selected. Please choose or create a business.");
      return () => { active = false; };
    }
    const activeBranch = selectedBranchId === "all"
      ? null
      : branches.find((branch) => String(branch.id ?? branch._id ?? branch.branchId ?? branch.outletId) === String(selectedBranchId))
        || business?.branch;
    const outletId = selectedBranchId === "all" ? undefined : getBranchOutletId(activeBranch);
    const today = new Date();
    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    dashboardApi.get({
      organizationId,
      outletId,
      date: appliedDateRange.preset === "Today" ? todayKey : undefined,
      preset: appliedDateRange.preset === "Custom range" ? undefined : appliedDateRange.preset,
      startDate: appliedDateRange.startDate,
      endDate: appliedDateRange.endDate,
    })
      .then((payload) => {
        if (!active) return;
        const result = payload?.data?.dashboard || payload?.dashboard || payload?.data || payload;
        setApiData(result && typeof result === "object" ? result : null);
        setApiStatus("synced");
        setServiceCheck("");
      })
      .catch((error) => {
        if (active) {
          setErrorCode(error?.status || error?.code || "NET-504");
          setApiStatus("error");
          setServiceCheck(error?.message || "Service is currently unavailable.");
        }
      });
    return () => { active = false; };
  }, [business?.id, business?._id, business?.organizationId, business?.branch, branches, selectedBranchId, appliedDateRange, requestKey]);

  const openStaffForm = async (person = null) => {
    setStaffActionError("");
    let selected = person;
    if (person) {
      const staffId = person.id ?? person._id ?? person.staffId;
      if (!staffId) {
        setStaffActionError("This staff record has no ID and cannot be edited.");
        return;
      }
      try {
        const payload = await staffApi.get(staffId);
        selected = payload?.data?.staff || payload?.staff || payload?.data || payload || person;
      } catch (error) {
        setStaffActionError(error?.message || "Could not load staff details.");
        return;
      }
    }
    setStaffDraft(selected ? {
      name: selected.name || [selected.firstName, selected.lastName].filter(Boolean).join(" "),
      email: selected.email || "",
      phone: selected.phone || selected.mobile || selected.mobileNumber || "",
      roleId: selected.roleId ?? selected.role?.id ?? selected.role?._id ?? "",
      designation: selected.designation || (typeof selected.role === "string" ? selected.role : selected.role?.name) || selected.position || "Waiter",
      branchIds: selected.branchIds || selected.branches?.map((branch) => String(branch.id ?? branch._id ?? branch.branchId)) || [],
    } : {
      name: "",
      email: "",
      phone: "",
      roleId: "",
      designation: "Waiter",
      branchIds: selectedBranchId !== "all" ? [String(selectedBranchId)] : [],
    });
    setStaffDialog(selected || "new");
  };

  const saveStaff = async (event) => {
    event.preventDefault();
    setStaffActionError("");
    setIsSavingStaff(true);
    const editing = typeof staffDialog === "object" && staffDialog !== null;
    // Read every value from the submitted form's own DOM. Autofill, native
    // submits and stale React state all become irrelevant this way.
    const controls = event.currentTarget.elements;
    const value = (name, fallback = "") => {
      const element = controls?.namedItem?.(name);
      return typeof element?.value === "string" && element.value ? element.value : fallback;
    };
    const draft = {
      name: value("staff-name", staffDraft.name),
      email: value("staff-email", staffDraft.email),
      phone: value("staff-phone", staffDraft.phone),
      roleId: value("staff-role-id", staffDraft.roleId),
      designation: value("staff-designation", staffDraft.designation),
    };
    const checkedBranchIds = controls
      ? Array.from(controls).filter((element) => element.type === "checkbox" && element.checked && element.name === "staff-branch").map((element) => element.value).filter(Boolean)
      : [];
    const branchIds = checkedBranchIds.length ? checkedBranchIds : staffDraft.branchIds.filter(Boolean);
    setStaffDraft((current) => ({ ...current, ...draft, branchIds }));
    const body = {
      fullName: draft.name.trim(),
      email: draft.email.trim(),
      mobile: draft.phone.trim(),
      roleId: draft.roleId.trim(),
      branchIds,
      accessmethod:"INVITATION_LINK"
    };
    if (!body.fullName || !body.email || !body.phone || !body.roleId || !branchIds.length) {
      setStaffActionError("Enter the staff member’s name, email and mobile number, a role ID, and select at least one branch.");
      setIsSavingStaff(false);
      return;
    }
    try {
      const staffId = staffDialog?.id ?? staffDialog?._id ?? staffDialog?.staffId;
      const payload = editing ? await staffApi.update(staffId, body) : await staffApi.create(body);
      const responseData = payload?.data ?? payload?.result ?? payload;
      const savedResponse = responseData?.staff || responseData || {};
      const {
        temporaryPasscode: responsePasscode,
        tempPasscode: responseTempPasscode,
        temporaryPassword: responseTemporaryPassword,
        passcode: responseShortPasscode,
        ...saved
      } = savedResponse;
      const record = {
        ...body,
        ...saved,
        id: saved.id ?? saved._id ?? saved.staffId ?? staffId,
        name: saved.fullName || saved.name || body.fullName,
        role: saved.role?.name || saved.roleName || saved.designation || body.designation,
        status: saved.status || staffDialog?.status || (editing ? "ACTIVE" : "INVITED"),
      };
      setStaffRecords((current) => editing ? current.map((person) => String(person.id) === String(staffId) ? record : person) : [record, ...current]);
      if (!editing) {
        setStaffInviteResult({
          name: record.name,
          email: body.email,
          passcode: responseData?.temporaryPasscode || responseData?.tempPasscode || responseData?.temporaryPassword || responseData?.passcode || responsePasscode || responseTempPasscode || responseTemporaryPassword || responseShortPasscode || "",
          invitationUrl: responseData?.invitationUrl || responseData?.inviteUrl || responseData?.invitationLink || responseData?.onboardingUrl || "",
          sent: responseData?.invitationSent ?? responseData?.emailSent ?? true,
        });
        setStaffCounters((current) => ({
          ...current,
          total: current.total + 1,
          active: current.active + (String(record.status).toUpperCase() === "ACTIVE" ? 1 : 0),
          invited: current.invited + (String(record.status).toUpperCase() === "INVITED" ? 1 : 0),
        }));
      }
      setStaffNotice(editing ? `${record.name} updated.` : `Invitation requested for ${record.name}.`);
      setStaffDialog(null);
    } catch (error) {
      const errorMessage = error?.message || "Could not save this staff member.";
      setStaffActionError(/already exists|already registered|duplicate/i.test(errorMessage)
        ? `${errorMessage} Search the staff list by email or mobile and edit the existing account; invited staff are under the Invited filter.`
        : errorMessage);
    } finally {
      setIsSavingStaff(false);
    }
  };

  const requestStaffDeactivation = async (person) => {
    setStaffActionError("");
    const staffId = person.id ?? person._id ?? person.staffId;
    if (!staffId) {
      setStaffActionError("This staff record has no ID and cannot be deactivated.");
      return;
    }
    try {
      const result = await staffApi.checkDeactivate(staffId, {
        organizationId: business?.id ?? business?._id ?? business?.organizationId,
        outletId: getSelectedOutletId(selectedBranchId, branches, business?.branch),
      });
      const check = result?.data?.check || result?.check || result?.data || result || {};
      const allowed = check.canDeactivate ?? check.allowed ?? check.eligible ?? check.canDelete;
      setStaffDeactivateCheck({ person, check, allowed: allowed !== false });
    } catch (error) {
      setStaffActionError(error?.message || "Could not check whether this staff member can be deactivated.");
    }
  };

  const confirmStaffDeactivation = async () => {
    const person = staffDeactivateCheck?.person;
    if (!person || staffDeactivateCheck.allowed === false) return;
    const staffId = person.id ?? person._id ?? person.staffId;
    try {
      await staffApi.deactivate(staffId);
      setStaffRecords((current) => current.map((item) => String(item.id) === String(staffId) ? { ...item, status: "INACTIVE", isActive: false } : item));
      setStaffNotice(`${person.name} deactivated.`);
      setStaffDeactivateCheck(null);
    } catch (error) {
      setStaffActionError(error?.message || "Could not deactivate this staff member.");
      setStaffDeactivateCheck(null);
    }
  };

  const retryDashboard = (checkService = false) => {
    setServiceCheck(checkService ? "Checking service status…" : "");
    setApiStatus("loading");
    setRequestKey((key) => key + 1);
  };

  const data = apiData || {};
  const getArray = (...values) => values.find(Array.isArray) || [];
  const amountOf = (item) => Number(item?.amount ?? item?.sales ?? item?.total ?? item?.value ?? item) || 0;
  const hourlySales = getArray(data.salesByHour, data.sales_by_hour, data.hourlySales, data.hourly_sales);
  const orderTypeSales = getArray(data.salesByOrderType, data.sales_by_order_type, data.orderTypeBreakdown, data.order_type_breakdown);
  const paymentBreakdown = getArray(data.paymentBreakdown, data.payment_breakdown, data.payments);
  const topDishes = getArray(data.topDishes, data.top_dishes, data.bestSellers, data.best_sellers).map((item) => ({
    name: Array.isArray(item) ? item[0] : item.name || item.dishName || item.productName || "Dish",
    quantity: item.quantity ?? item.qty ?? item.orders ?? (Array.isArray(item) ? item[1] : undefined) ?? "—",
    revenue: item.revenue ?? item.amount ?? (Array.isArray(item) ? item[2] : undefined),
    trend: item.trend ?? item.change ?? (Array.isArray(item) ? item[3] : undefined) ?? "",
  }));
  const dashboardAlerts = getArray(data.alerts, data.notifications);
  const maxHourlySales = Math.max(1, ...hourlySales.map(amountOf));
  const totalPaymentAmount = paymentBreakdown.reduce((total, item) => total + amountOf(item), 0);
  const totalOrderTypeAmount = orderTypeSales.reduce((total, item) => total + amountOf(item), 0);
  const setupInfo = apiData?.setup || apiData?.onboarding || apiData?.setupProgress || {};
  const setupComplete = apiData?.setupComplete === true
    || apiData?.isSetupComplete === true
    || apiData?.onboardingComplete === true
    || setupInfo?.complete === true
    || setupInfo?.completed === true;
  const setupIncomplete = !setupComplete;
  const completedSteps = Number(setupInfo?.completedSteps ?? apiData?.completedSetupSteps ?? 2);
  const totalSteps = Number(setupInfo?.totalSteps ?? apiData?.totalSetupSteps ?? 7);
  const sales = data.todaySales ?? data.today_sales ?? data.totalSales ?? data.total_sales ?? data.sales?.total ?? data.sales?.amount;
  const billCount = data.bills ?? data.billCount ?? data.bill_count ?? data.totalBills ?? data.total_bills;
  const guestCount = data.guests ?? data.guestCount ?? data.guest_count ?? data.totalGuests ?? data.total_guests;
  const average = data.averageBill ?? data.average_bill ?? data.averageOrderValue ?? data.average_order_value ?? data.averageSale;
  const branchCount = branches.length || (business?.branch || business?.branchName ? 1 : 2);
  const selectedBranch = branches.find((branch) => String(branch.id) === String(selectedBranchId));
  const branchLabel = selectedBranch?.name || "All branches";
  const filteredBranches = branches.filter((branch) => branch.name.toLowerCase().includes(branchSearch.trim().toLowerCase()));
  const visibleNavItems = isStaff ? navItems.filter(([label]) => ["Orders", "Billing", "Tables"].includes(label)) : navItems;
  const branchRecords = branches.map((branch) => {
    const status = String(branch.status || "open").toLowerCase();
    const isUnavailable = status.includes("tempor") || status.includes("unavailable");
    const isOpen = branch.isOpen ?? branch.isCurrentlyOpen ?? (!status.includes("closed") && !isUnavailable);
    return { ...branch, status: isUnavailable ? "Temporarily unavailable" : isOpen ? "Open" : "Closed" };
  });
  const selectedBranchRecord = branchRecords.find((branch) => String(branch.id ?? branch._id ?? branch.branchId ?? branch.outletId) === String(selectedBranchId)) || selectedBranch;
  const menuRestaurantOutletId = getBranchOutletId(selectedBranchRecord)
    || getBranchOutletId(business?.branch)
    || branches.map(getBranchOutletId).find(Boolean)
    || "";
  const menuBranchRecord = selectedBranchRecord || business?.branch || branches[0] || {};
  const menuBranchAddress = typeof menuBranchRecord.address === "string"
    ? menuBranchRecord.address
    : [menuBranchRecord.address?.line1, menuBranchRecord.address?.street, menuBranchRecord.address?.city || menuBranchRecord.city, menuBranchRecord.address?.state].filter(Boolean).join(", ");
  const menuRestaurantOutletDetails = {
    organizationId,
    branchId: menuBranchRecord.id ?? menuBranchRecord._id ?? menuBranchRecord.branchId,
    name: menuBranchRecord.name || menuBranchRecord.branchName || businessName,
    city: menuBranchRecord.city || menuBranchRecord.address?.city || "",
    address: menuBranchAddress,
    phone: menuBranchRecord.phone || menuBranchRecord.contactNumber || "",
    gstin: menuBranchRecord.gstin || "",
  };

  useEffect(() => {
    if (activePage !== "Branch detail") return undefined;
    const branchId = selectedBranchRecord?.id ?? selectedBranchRecord?._id ?? selectedBranchRecord?.branchId ?? selectedBranchRecord?.outletId;
    if (!branchId) return undefined;
    let active = true;
    setBranchDetailLoadError("");
    Promise.allSettled([
      branchApi.get(branchId),
      branchApi.getAddress(branchId),
      branchApi.getOperatingHours(branchId),
      branchApi.getHolidays(branchId),
    ]).then(([branchResult, addressResult, hoursResult, holidaysResult]) => {
      if (!active) return;
      if (branchResult.status === "fulfilled") {
        const detail = branchResult.value?.data?.branch || branchResult.value?.branch || branchResult.value?.data || branchResult.value;
        if (detail && typeof detail === "object") setBranches((current) => current.map((branch) => String(branch.id ?? branch._id ?? branch.branchId ?? branch.outletId) === String(branchId) ? { ...branch, ...detail } : branch));
      }
      if (addressResult.status === "fulfilled") {
        const address = addressResult.value?.data?.address || addressResult.value?.address || addressResult.value?.data || addressResult.value;
        setBranchAddressData(address || null);
      }
      if (hoursResult.status === "fulfilled") {
        const hours = hoursResult.value?.data?.operatingHours || hoursResult.value?.operatingHours || hoursResult.value?.data || hoursResult.value;
        setBranchOperatingHours(hours || null);
      }
      if (holidaysResult.status === "fulfilled") {
        const holidayPayload = holidaysResult.value?.data?.holidays || holidaysResult.value?.holidays || holidaysResult.value?.data || holidaysResult.value;
        setBranchHolidays(Array.isArray(holidayPayload) ? holidayPayload.map((holiday) => ({ date: holiday?.date || holiday?.day || holiday?.holidayDate || "", name: holiday?.name || holiday?.title || holiday?.description || "" })) : Array.isArray(holidayPayload?.items) ? holidayPayload.items.map((holiday) => ({ date: holiday?.date || holiday?.day || holiday?.holidayDate || "", name: holiday?.name || holiday?.title || holiday?.description || "" })) : []);
      }
      const failures = [branchResult, addressResult, hoursResult, holidaysResult].filter((result) => result.status === "rejected");
      if (failures.length === 4) setBranchDetailLoadError(failures[0].reason?.message || "Could not load branch details.");
    });
    return () => { active = false; };
  }, [activePage, selectedBranchRecord?.id, selectedBranchRecord?._id, selectedBranchRecord?.branchId, selectedBranchRecord?.outletId]);
  const branchDetailName = selectedBranchRecord?.name || "Banjara Hills";
  const addressValue = branchAddressData?.address || branchAddressData?.line1 || branchAddressData?.street || selectedBranchRecord?.address;
  const branchDetailAddress = typeof addressValue === "string" ? addressValue : [addressValue?.line1, addressValue?.street, addressValue?.city || selectedBranchRecord?.city, addressValue?.state, addressValue?.postalCode].filter(Boolean).join(", ");
  const hoursSchedule = branchOperatingHours?.schedule || branchOperatingHours?.operatingHours || branchOperatingHours;
  const branchHoursLabel = hoursSchedule?.opensAt || hoursSchedule?.openTime
    ? `${hoursSchedule.opensAt || hoursSchedule.openTime}–${hoursSchedule.closesAt || hoursSchedule.closeTime} · ${(hoursSchedule.workingDays || hoursSchedule.days || []).join(", ") || "weekly schedule"}`
    : selectedBranchRecord?.hours || selectedBranchRecord?.openingHours || "11:00–23:00 · every day";
  const branchOpen = selectedBranchRecord?.isOpen ?? selectedBranchRecord?.isCurrentlyOpen ?? String(selectedBranchRecord?.status || "Open").toLowerCase() !== "closed";
  const statusConfirmBranch = branches.find((branch) => String(branch.id ?? branch._id ?? branch.branchId ?? branch.outletId) === String(statusConfirmBranchId));
  const statusConfirmName = statusConfirmBranch?.name || branchDetailName;
  const confirmPauseBranch = async () => {
    if (!statusConfirmBranchId) return;
    setBranchStatusError("");
    setIsSavingBranchStatus(true);
    try {
      const updated = await branchApi.pause(statusConfirmBranchId, {
        pauseReason,
        resumeAt,
      });
      const payload = updated?.data?.branch || updated?.branch || updated?.data || updated;
      setBranches((current) => current.map((branch) => String(branch.id ?? branch._id ?? branch.branchId ?? branch.outletId) === String(statusConfirmBranchId)
        ? { ...branch, ...payload, status: "Temporarily unavailable", isOpen: false, pauseReason, resumeAt }
        : branch));
      setBranchDetailNotice(`New orders paused at ${statusConfirmName} until ${resumeAt}.`);
      setStatusConfirmBranchId(null);
    } catch (error) {
      setBranchStatusError(error?.message || "Could not change branch status. Please try again.");
    } finally {
      setIsSavingBranchStatus(false);
    }
  };

  const resumeSelectedBranch = async () => {
    const branchId = selectedBranchRecord?.id ?? selectedBranchRecord?._id ?? selectedBranchRecord?.branchId ?? selectedBranchRecord?.outletId;
    if (!branchId) return;
    try {
      const response = await branchApi.resume(branchId);
      const payload = response?.data?.branch || response?.branch || response?.data || response || {};
      setBranches((current) => current.map((branch) => String(branch.id ?? branch._id ?? branch.branchId ?? branch.outletId) === String(branchId)
        ? { ...branch, ...payload, status: payload.status || "Open", isOpen: payload.isOpen ?? true }
        : branch));
      setBranchDetailNotice(`New orders resumed at ${branchDetailName}.`);
    } catch (error) {
      setBranchDetailNotice(error?.message || "Could not resume this branch.");
    }
  };

  const saveBranchHolidays = async () => {
    const branchId = selectedBranchRecord?.id ?? selectedBranchRecord?._id ?? selectedBranchRecord?.branchId ?? selectedBranchRecord?.outletId;
    if (!branchId) return;
    try {
      const normalizedHolidays = branchHolidays.map((holiday) => ({ date: holiday?.date || holiday?.day || holiday?.holidayDate || "", name: (holiday?.name || holiday?.title || holiday?.description || "").trim() })).filter((holiday) => holiday.date && holiday.name);
      const response = await branchApi.updateHolidays(branchId, { holidays: normalizedHolidays });
      const payload = response?.data?.holidays || response?.holidays || response?.data || response;
      setBranchHolidays(Array.isArray(payload) ? payload.map((holiday) => ({ date: holiday?.date || holiday?.day || holiday?.holidayDate || "", name: holiday?.name || holiday?.title || holiday?.description || "" })) : normalizedHolidays);
      setBranchDetailNotice("Branch holidays saved.");
    } catch (error) {
      setBranchDetailNotice(error?.message || "Could not save branch holidays.");
    }
  };
  const visibleBranches = (branchQueryResults || branchRecords).filter((branch) => {
    const matchesSearch = `${branch.name} ${branch.address || ""} ${branch.city || ""}`.toLowerCase().includes(branchSearch.trim().toLowerCase());
    const matchesFilter = branchFilter === "All" || (branchFilter === "Open" && branch.status === "Open") || (branchFilter === "Closed" && branch.status === "Closed") || (branchFilter === "Temporarily unavailable" && branch.status === "Temporarily unavailable");
    return matchesSearch && matchesFilter;
  });
  const openBranchCount = branchRecords.filter((branch) => branch.status === "Open").length;
  const closedBranchCount = branchRecords.filter((branch) => branch.status === "Closed").length;
  const unavailableBranchCount = branchRecords.filter((branch) => branch.status === "Temporarily unavailable").length;
  const totalStaff = branchRecords.reduce((total, branch) => total + Number(branch.staffCount ?? branch.staff ?? 0), 0);
  const totalTables = branchRecords.reduce((total, branch) => total + Number(branch.tableCount ?? branch.tables ?? 0), 0);
  const createBranch = async (event) => {
    event.preventDefault();
    setBranchFormError("");
    const editingBranch = activePage === "Edit branch";
    const branchId = selectedBranchRecord?.id ?? selectedBranchRecord?._id ?? selectedBranchRecord?.branchId ?? selectedBranchRecord?.outletId;
    const phoneDigits = branchForm.phone.replace(/\D/g, "");
    if (phoneDigits.length !== 10) {
      setBranchFormError("Enter a 10-digit mobile or landline number.");
      return;
    }
    if (branchForm.workingDays.length === 0) {
      setBranchFormError("Select at least one working day.");
      return;
    }
    setIsCreatingBranch(true);
    try {
      const hours = `${branchForm.opensAt}–${branchForm.closesAt} · ${branchForm.workingDays.join(", ")}`;
      const body = {
        organizationId: business?.id ?? business?._id ?? business?.organizationId,
        name: branchForm.name.trim(),
        city: branchForm.city.trim(),
        phone: phoneDigits,
        gstin: branchForm.gstin.trim(),
      };
      const payload = editingBranch
        ? await branchApi.update(branchId, body)
        : await branchApi.create({ ...body, status: branchForm.status, isOpen: branchForm.status === "Open" });
      const created = payload?.data?.branch || payload?.branch || payload?.data || payload;
      const savedBranchId = created.id ?? created._id ?? created.branchId ?? created.outletId ?? branchId;
      const addressBody = { address: branchForm.address.trim(), city: branchForm.city.trim() };
      const hoursBody = {
        days: weekdaySchedule.map(({ day, dayOfWeek }) => ({
          dayOfWeek,
          isClosed: !branchForm.workingDays.includes(day),
          is24Hours: false,
          openTime: branchForm.opensAt,
          closeTime: branchForm.closesAt,
        })),
      };
      if (editingBranch) {
        await Promise.all([
          branchApi.updateAddress(savedBranchId, addressBody),
          branchApi.updateOperatingHours(savedBranchId, hoursBody),
          branchForm.status === "Temporarily unavailable"
            ? branchApi.pause(savedBranchId, { pauseReason, resumeAt })
            : branchApi.updateStatus(savedBranchId, { status: branchForm.status === "Open" ? "ACTIVE" : "INACTIVE" }),
        ]);
      } else {
        await Promise.all([
          branchApi.createAddress(savedBranchId, addressBody),
          branchApi.updateOperatingHours(savedBranchId, hoursBody),
        ]);
      }
      const savedBranch = {
        ...created,
        id: savedBranchId ?? `local-${branches.length + 1}`,
        name: created.name || created.branchName || branchForm.name.trim(),
        address: created.address || branchForm.address.trim(),
        city: created.city || branchForm.city.trim(),
        phone: created.phone || phoneDigits,
        gstin: created.gstin || branchForm.gstin.trim(),
        hours: created.hours || hours,
        status: branchForm.status,
        isOpen: branchForm.status === "Open",
      };
      setBranches((current) => editingBranch
        ? current.map((branch) => String(branch.id ?? branch._id ?? branch.branchId ?? branch.outletId) === String(branchId) ? { ...branch, ...savedBranch } : branch)
        : [...current, savedBranch]);
      if (editingBranch) {
        setActivePage("Branch detail");
        setBranchDetailNotice("Branch changes saved successfully.");
      } else {
        setSelectedBranchId(String(savedBranch.id));
        setBranchForm({ name: "", city: "", address: "", phone: "", gstin: "", opensAt: "11:00", closesAt: "23:30", workingDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], status: "Open" });
        setActivePage("Branches");
        setBranchNotice("Branch added successfully.");
      }
    } catch (error) {
      setBranchFormError(error?.message || "Could not add branch. Please try again.");
    } finally {
      setIsCreatingBranch(false);
    }
  };
  const startEditingBranch = async (branchRecord = selectedBranchRecord) => {
    const branch = branchRecord || {};
    const branchId = branch.id ?? branch._id ?? branch.branchId ?? branch.outletId;
    let addressDetails = branchAddressData;
    let hoursDetails = branchOperatingHours;
    if (branchId) {
      const [addressResult, hoursResult] = await Promise.allSettled([
        branchApi.getAddress(branchId),
        branchApi.getOperatingHours(branchId),
      ]);
      if (addressResult.status === "fulfilled") {
        addressDetails = addressResult.value?.data?.address || addressResult.value?.address || addressResult.value?.data || addressResult.value;
      }
      if (hoursResult.status === "fulfilled") {
        hoursDetails = hoursResult.value?.data?.operatingHours || hoursResult.value?.operatingHours || hoursResult.value?.data || hoursResult.value;
      }
      setBranches((current) => current.some((item) => String(item.id ?? item._id ?? item.branchId ?? item.outletId) === String(branchId))
        ? current.map((item) => String(item.id ?? item._id ?? item.branchId ?? item.outletId) === String(branchId) ? { ...item, ...branch } : item)
        : [...current, { ...branch, id: branchId, name: branch.name || branch.branchName || "Branch" }]);
      setSelectedBranchId(String(branchId));
    }
    const parsedHours = String(branch.hours || branch.openingHours || "11:00–23:30").match(/(\d{1,2}:\d{2})\s*[–-]\s*(\d{1,2}:\d{2})/);
    const addressValue = addressDetails?.address || addressDetails?.line1 || addressDetails?.street || branch.address;
    const schedule = hoursDetails?.schedule || hoursDetails?.operatingHours || hoursDetails;
    const dayEntries = Array.isArray(schedule?.days) ? schedule.days : [];
    const selectedDays = dayEntries.length
      ? dayEntries.filter((entry) => !entry?.isClosed).map((entry) => weekdayLabelsByNumber[entry?.dayOfWeek] || entry?.dayOfWeek).filter(Boolean)
      : schedule?.workingDays || (Array.isArray(schedule?.days) ? schedule.days : null) || branch.workingDays || ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const firstOpenDay = dayEntries.find((entry) => !entry?.isClosed) || {};
    setBranchForm({
      name: branch.name || branch.branchName || "",
      city: addressDetails?.city || branch.city || branch.address?.city || "",
      address: typeof addressValue === "string" ? addressValue : [addressValue?.line1, addressValue?.street, addressValue?.city, addressValue?.state, addressValue?.postalCode].filter(Boolean).join(", "),
      phone: branch.phone || branch.contactNumber || "",
      gstin: branch.gstin || "",
      opensAt: schedule?.opensAt || schedule?.openTime || firstOpenDay.openTime || firstOpenDay.opensAt || branch.opensAt || parsedHours?.[1] || "11:00",
      closesAt: schedule?.closesAt || schedule?.closeTime || firstOpenDay.closeTime || firstOpenDay.closesAt || branch.closesAt || parsedHours?.[2] || "23:30",
      workingDays: selectedDays,
      status: branch.status || (branchOpen ? "Open" : "Closed"),
    });
    setBranchFormError("");
    setBranchDetailNotice("");
    setActivePage("Edit branch");
  };
  const metrics = [
    { label: "Today’s sales", value: money(sales), note: "For selected date range", tone: "green" },
    { label: "Total bills", value: billCount ?? "—", note: "Settled bills", tone: "plain" },
    { label: "Guests served", value: guestCount ?? "—", note: "Customer count", tone: "plain" },
    { label: "Average bill", value: money(average), note: "Average order value", tone: "plain" },
    { label: "Open tables", value: data.openTables ?? data.open_tables ?? "—", note: "Current branch status", tone: "plain" },
    { label: "Active orders", value: data.activeOrders ?? data.active_orders ?? "—", note: "Current order count", tone: "plain" },
    { label: "Pending KOTs", value: data.pendingKots ?? data.pending_kots ?? "—", note: "Kitchen orders pending", tone: "warning" },
    { label: "Refunds / failed payments", value: data.failedPayments ?? data.failed_payments ?? "—", note: "Payment issues", tone: "plain" },
  ];
  const moduleCards = {
    Sales: [
      { label: "Net sales", value: money(sales) },
      { label: "Bills", value: billCount ?? "—" },
      { label: "Guests", value: guestCount ?? "—" },
      { label: "Average bill", value: money(average) },
    ],
    Inventory: [
      { label: "Products", value: data.productCount ?? data.product_count ?? data.productsCount ?? data.products_count ?? "—" },
      { label: "Low stock", value: data.lowStockCount ?? data.low_stock_count ?? "—" },
      { label: "Stock value", value: money(data.stockValue ?? data.stock_value ?? data.inventoryValue ?? data.inventory_value) },
      { label: "Open purchases", value: data.openPurchaseOrders ?? data.open_purchase_orders ?? "—" },
    ],
    Finance: [
      { label: "Sales collected", value: money(sales) },
      { label: "Payments", value: paymentBreakdown.length || "—" },
      { label: "Refunds", value: money(data.refunds ?? data.refundAmount ?? data.refund_amount) },
      { label: "Outstanding", value: money(data.creditOutstanding ?? data.credit_outstanding ?? data.outstanding) },
    ],
    Orders: [
      { label: "Active orders", value: data.activeOrders ?? data.active_orders ?? "—" },
      { label: "Pending KOTs", value: data.pendingKots ?? data.pending_kots ?? "—" },
      { label: "Takeaway orders", value: data.takeawayOrders ?? data.takeaway_orders ?? "—" },
      { label: "Delivery orders", value: data.deliveryOrders ?? data.delivery_orders ?? "—" },
    ],
    Billing: [
      { label: "Sales collected", value: money(sales) },
      { label: "Total bills", value: billCount ?? "—" },
      { label: "Average bill", value: money(average) },
      { label: "Refunds", value: money(data.refunds ?? data.refundAmount ?? data.refund_amount) },
    ],
    Reports: [
      { label: "Sales", value: money(sales) },
      { label: "Bills", value: billCount ?? "—" },
      { label: "Guests", value: guestCount ?? "—" },
      { label: "Average bill", value: money(average) },
    ],
  }[activePage];
  const moduleRows = activePage === "Sales"
    ? topDishes.map((item) => ({ name: item.name, detail: `${item.quantity} sold`, value: item.revenue == null ? "—" : money(item.revenue) }))
    : activePage === "Orders"
      ? getArray(data.recentOrders, data.recent_orders, data.orders).map((item, index) => ({
        name: item.orderNumber || item.orderNo || item.number || item.id || `Order ${index + 1}`,
        detail: item.status || item.orderType || item.type || "Order",
        value: money(item.total ?? item.amount ?? item.grandTotal ?? item.grand_total),
      }))
      : activePage === "Billing"
        ? paymentBreakdown.map((item) => ({ name: item.method || item.type || item.name || item.label || "Payment", detail: "Payments in selected range", value: money(amountOf(item)) }))
    : activePage === "Inventory"
      ? getArray(data.lowStockItems, data.low_stock_items, data.inventoryItems, data.inventory_items, data.products).map((item) => ({
        name: item.name || item.productName || item.product_name || "Inventory item",
        detail: `${item.quantity ?? item.stock ?? item.onHand ?? item.on_hand ?? "—"} ${item.unit || "units"}`,
        value: item.status || (item.isLowStock ? "Low stock" : ""),
      }))
      : activePage === "Finance"
        ? paymentBreakdown.map((item) => ({ name: item.method || item.type || item.name || item.label || "Payment", detail: "Payments in selected range", value: money(amountOf(item)) }))
        : activePage === "Reports"
          ? hourlySales.map((item, index) => ({ name: item.hour || item.label || item.time || `Period ${index + 1}`, detail: "Sales", value: money(amountOf(item)) }))
          : [];
  const floorAreas = floorAreasByBranch[floorBranch] || [];
  const tableBranch = selectedBranchId !== "all"
    ? branches.find((branch) => String(branch.id ?? branch._id ?? branch.branchId ?? branch.outletId) === String(selectedBranchId)) || business?.branch
    : branches.find((branch) => branch.name === floorBranch) || business?.branch;
  const outletId = getBranchOutletId(tableBranch);
  const unwrapList = (payload, keys) => {
    for (const key of keys) {
      const value = payload?.data?.[key] ?? payload?.[key];
      if (Array.isArray(value)) return value;
    }
    if (Array.isArray(payload?.data)) return payload.data;
    return Array.isArray(payload) ? payload : null;
  };
  useEffect(() => {
    if (activePage !== "Tables") return undefined;
    let active = true;
    const params = { organizationId, outletId };
    floorAreaApi.list(params)
      .then((payload) => {
        if (!active) return;
        const result = unwrapList(payload, ["floorAreas", "areas", "items"]);
        if (!result) return;
        setFloorAreasByBranch((current) => ({
          ...current,
          [floorBranch]: result.map((area) => ({
            ...area,
            id: area.id ?? area._id ?? area.floorAreaId,
            name: area.name ?? area.label ?? "Floor area",
            start: Number(area.firstTableNumber ?? area.start ?? area.tableStart ?? 1),
            end: Number(area.lastTableNumber ?? area.end ?? area.tableEnd ?? area.firstTableNumber ?? 1),
            tables: Number(area.tableCount ?? area.tables?.length ?? area.tables ?? 0),
            seats: Number(area.seatCount ?? area.seats ?? 0),
            openNow: Number(area.openTables ?? area.openNow ?? 0),
            status: String(area.status || (area.isActive === false ? "Inactive" : "Active")),
          })),
        }));
        setFloorAreasLoadError("");
      })
      .catch((error) => { if (active) setFloorAreasLoadError(error?.message || "Could not load floor areas."); });

    tableApi.overview(params)
      .then((payload) => { if (active) setTablesOverview(payload?.data?.overview || payload?.overview || payload?.data || payload); })
      .catch(() => {});

    const loadTables = floorTab === "Live floor" ? tableApi.liveFloor(params) : tableApi.list(params);
    loadTables
      .then((payload) => {
        if (!active) return;
        const result = unwrapList(payload, ["tables", "items", "floorTables"]);
        if (result) {
          setTableRecords(result.map((table) => ({
            ...table,
            id: table.id ?? table._id ?? table.tableId,
            number: table.number ?? table.tableNumber ?? table.label ?? table.name,
            floorAreaId: table.floorAreaId ?? table.floorArea?.id ?? table.floorArea?._id,
            status: table.status || "Available",
          })));
          setTablesLoaded(true);
        }
        setTablesLoadError("");
      })
      .catch((error) => { if (active) setTablesLoadError(error?.message || "Could not load tables."); });
    return () => { active = false; };
  }, [activePage, floorTab, floorBranch, organizationId, outletId, floorDataRefresh]);

  const openFloorAreaForm = async (area = null) => {
    const nextTable = Math.max(0, ...floorAreas.map((item) => item.end)) + 1;
    let selectedArea = area;
    if (area?.id || area?._id || area?.floorAreaId) {
      try {
        const payload = await floorAreaApi.get(area.id ?? area._id ?? area.floorAreaId);
        selectedArea = payload?.data?.floorArea || payload?.floorArea || payload?.data || payload || area;
        selectedArea = {
          ...area,
          ...selectedArea,
          id: selectedArea.id ?? selectedArea._id ?? selectedArea.floorAreaId ?? area.id,
          name: selectedArea.name ?? area.name,
          start: Number(selectedArea.firstTableNumber ?? selectedArea.start ?? area.start),
          end: Number(selectedArea.lastTableNumber ?? selectedArea.end ?? area.end),
          tables: Number(selectedArea.tableCount ?? selectedArea.tables?.length ?? selectedArea.tables ?? area.tables),
          seats: Number(selectedArea.seatCount ?? selectedArea.seats ?? area.seats),
          openNow: Number(selectedArea.openTables ?? selectedArea.openNow ?? area.openNow ?? 0),
          status: selectedArea.status || (selectedArea.isActive === false ? "Inactive" : area.status),
        };
      } catch (error) {
        setFloorAreasLoadError(error?.message || "Could not load floor area details.");
        return;
      }
    }
    const areaIndex = area ? floorAreas.findIndex((item) => String(item.id ?? item._id ?? item.floorAreaId ?? item.name) === String(area.id ?? area._id ?? area.floorAreaId ?? area.name)) : -1;
    setFloorAreaDraft(selectedArea ? {
      name: selectedArea.name,
      firstNumber: `T${selectedArea.start}`,
      howMany: String(selectedArea.tables),
      seatsEach: String(Math.max(1, Math.round(selectedArea.seats / selectedArea.tables))),
      isActive: selectedArea.status === "Active",
      showAfter: areaIndex > 0 ? String(floorAreas[areaIndex - 1].id ?? floorAreas[areaIndex - 1]._id ?? floorAreas[areaIndex - 1].floorAreaId ?? floorAreas[areaIndex - 1].name) : "",
    } : { name: "", firstNumber: `T${nextTable}`, howMany: "2", seatsEach: "8", isActive: false, showAfter: "" });
    setFloorAreaNotice("");
    setFloorAreasLoadError("");
    setFloorAreaDialog(selectedArea || "new");
  };
  const saveFloorArea = async (event) => {
    event.preventDefault();
    const start = Number(String(floorAreaDraft.firstNumber).replace(/\D/g, ""));
    const tables = Number(floorAreaDraft.howMany);
    const seatsEach = Number(floorAreaDraft.seatsEach);
    const end = start + tables - 1;
    if (!floorAreaDraft.name.trim()) {
      setFloorAreasLoadError("Enter an area name.");
      return;
    }
    if (!Number.isInteger(start) || start < 1 || !Number.isInteger(tables) || tables < 1 || !Number.isInteger(seatsEach) || seatsEach < 1) {
      setFloorAreasLoadError("Enter a valid first table number, table count, and seats per table.");
      return;
    }
    const editingFloorArea = typeof floorAreaDialog === "object" && floorAreaDialog !== null;
    const updatedArea = {
      name: floorAreaDraft.name.trim(),
      start: editingFloorArea ? floorAreaDialog.start : start,
      end: editingFloorArea ? floorAreaDialog.end : end,
      tables: editingFloorArea ? floorAreaDialog.tables : tables,
      seats: editingFloorArea ? floorAreaDialog.seats : tables * seatsEach,
      openNow: floorAreaDialog?.openNow || 0,
      occupiedTable: floorAreaDialog?.occupiedTable,
      status: floorAreaDraft.isActive ? "Active" : "Inactive",
    };
    const body = {
      organizationId,
      outletId,
      name: floorAreaDraft.name.trim(),
      isActive: floorAreaDraft.isActive,
      displayOrderAfterId: floorAreaDraft.showAfter || undefined,
      ...(editingFloorArea ? {} : { firstTableNumber: string, tableCount: tables, seatsPerTable: seatsEach }),
    };
    setIsSavingFloorArea(true);
    setFloorAreasLoadError("");
    try {
      const payload = editingFloorArea
        ? await floorAreaApi.update(floorAreaDialog.id ?? floorAreaDialog._id ?? floorAreaDialog.floorAreaId, body)
        : await floorAreaApi.create(body);
      const savedArea = payload?.data?.floorArea || payload?.floorArea || payload?.data || payload || {};
      const persistedArea = { ...updatedArea, ...savedArea, id: savedArea.id ?? savedArea._id ?? savedArea.floorAreaId ?? floorAreaDialog?.id };
      setFloorAreasByBranch((current) => ({
      ...current,
      [floorBranch]: editingFloorArea ? (() => {
        const areaId = String(floorAreaDialog.id ?? floorAreaDialog._id ?? floorAreaDialog.floorAreaId ?? floorAreaDialog.name);
        const next = current[floorBranch].filter((area) => String(area.id ?? area._id ?? area.floorAreaId ?? area.name) !== areaId);
        const position = next.findIndex((area) => String(area.id ?? area._id ?? area.floorAreaId ?? area.name) === floorAreaDraft.showAfter);
        next.splice(position < 0 ? 0 : position + 1, 0, persistedArea);
        return next;
      })() : [...(current[floorBranch] || []), persistedArea],
      }));
      setFloorAreaNotice(`${updatedArea.name} saved.`);
      setFloorAreasLoadError("");
      setFloorDataRefresh((value) => value + 1);
      setFloorAreaDialog(null);
    } catch (error) {
      setFloorAreasLoadError(error?.message || "Could not save this floor area.");
    } finally {
      setIsSavingFloorArea(false);
    }
  };
  const deleteFloorArea = async () => {
    if (!floorAreaDialog || floorAreaDialog === "new" || floorAreaDialog.tables > 0) return;
    try {
      await floorAreaApi.remove(floorAreaDialog.id ?? floorAreaDialog._id ?? floorAreaDialog.floorAreaId);
      setFloorAreasByBranch((current) => ({ ...current, [floorBranch]: current[floorBranch].filter((area) => String(area.id ?? area._id ?? area.floorAreaId ?? area.name) !== String(floorAreaDialog.id ?? floorAreaDialog._id ?? floorAreaDialog.floorAreaId ?? floorAreaDialog.name)) }));
      setFloorDataRefresh((value) => value + 1);
      setFloorAreaDialog(null);
      setFloorAreasLoadError("");
    } catch (error) {
      setFloorAreasLoadError(error?.message || "Could not delete this floor area.");
    }
  };
  const openTableForm = (table = null, area = null) => {
    setTableActionError("");
    const areaId = area?.id ?? area?._id ?? area?.floorAreaId ?? table?.floorAreaId ?? selectedFloorAreaId;
    if (!areaId) {
      setFloorTab("Floor areas");
      setTableActionError("Save a floor area first, then add tables to it.");
      return;
    }
    setTableDraft({
      number: String(table?.number ?? table?.tableNumber ?? ""),
      floorAreaId: String(areaId || ""),
      seats: String(table?.seats ?? table?.seatCount ?? 2),
      status: table?.status || "Available",
    });
    setTableDialog(table || "new");
  };
  const openAddTableForm = () => {
    setTableActionError("");
    if (!floorAreas.length) {
      setFloorTab("Floor areas");
      setTableActionError("Create and save a floor area first, then add tables to it.");
      return;
    }
    const area = floorAreas.find((item) => String(item.id ?? item._id ?? item.floorAreaId) === String(selectedFloorAreaId)) || floorAreas[0];
    openTableForm(null, area);
  };
  const openTableDetails = async (table) => {
    setTableActionError("");
    const id = table.id ?? table._id ?? table.tableId;
    if (!id) {
      setTableActionError("This table has no backend ID, so it cannot be edited yet.");
      return;
    }
    try {
      const payload = await tableApi.get(id);
      const detail = payload?.data?.table || payload?.table || payload?.data || payload;
      openTableForm({ ...table, ...detail }, null);
    } catch (error) {
      setTableActionError(error?.message || "Could not load table details.");
    }
  };
  const saveTable = async (event) => {
    event.preventDefault();
    const area = floorAreas.find((item) => String(item.id ?? item._id ?? item.floorAreaId) === String(tableDraft.floorAreaId));
    const body = {
      organizationId,
      outletId,
      floorAreaId: tableDraft.floorAreaId,
      tableNumber: tableDraft.number.trim(),
      seats: Number(tableDraft.seats),
      status: tableDraft.status,
    };
    if (!body.tableNumber) {
      setTableActionError("Enter a table number.");
      return;
    }
    if (!body.floorAreaId) {
      setTableActionError("Choose a saved floor area for this table.");
      return;
    }
    if (!body.outletId) {
      setTableActionError("This branch is not linked to a restaurant outlet yet. Link an outlet before adding tables.");
      return;
    }
    if (!Number.isInteger(body.seats) || body.seats < 1) {
      setTableActionError("Enter at least one seat.");
      return;
    }
    setIsSavingTable(true);
    try {
      const isEditing = typeof tableDialog === "object" && tableDialog !== null;
      const tableId = tableDialog?.id ?? tableDialog?._id ?? tableDialog?.tableId;
      const payload = isEditing ? await tableApi.update(tableId, body) : await tableApi.create(body);
      const saved = payload?.data?.table || payload?.table || payload?.data || payload || {};
      const record = { ...body, ...saved, id: saved.id ?? saved._id ?? saved.tableId ?? tableId, number: saved.number ?? saved.tableNumber ?? body.tableNumber, floorAreaId: saved.floorAreaId ?? body.floorAreaId, floorAreaName: saved.floorArea?.name || area?.name, status: saved.status || body.status };
      setTableRecords((current) => isEditing ? current.map((item) => String(item.id) === String(tableId) ? record : item) : [...current, record]);
      setFloorDataRefresh((value) => value + 1);
      setTableDialog(null);
      setTablesLoadError("");
    } catch (error) {
      setTableActionError(error?.message || "Could not save this table.");
    } finally {
      setIsSavingTable(false);
    }
  };
  const deleteTable = async () => {
    const tableId = tableDialog?.id ?? tableDialog?._id ?? tableDialog?.tableId;
    if (!tableId) return;
    try {
      await tableApi.remove(tableId);
      setTableRecords((current) => current.filter((table) => String(table.id) !== String(tableId)));
      setFloorDataRefresh((value) => value + 1);
      setTableDialog(null);
      setTablesLoadError("");
    } catch (error) {
      setTableActionError(error?.message || "Could not delete this table. It may have an active order.");
    }
  };

  const openBranchDetails = (branch) => {
    const branchId = branch?.id ?? branch?._id ?? branch?.branchId ?? branch?.outletId;
    if (!branchId) {
      setBranchDetailLoadError("This branch has no ID, so its details cannot be opened.");
      return;
    }
    setBranches((current) => current.some((item) => String(item.id ?? item._id ?? item.branchId ?? item.outletId) === String(branchId))
      ? current.map((item) => String(item.id ?? item._id ?? item.branchId ?? item.outletId) === String(branchId) ? { ...branch, ...item } : item)
      : [...current, { ...branch, id: branchId, name: branch.name || branch.branchName || "Branch" }]);
    setSelectedBranchId(String(branchId));
    setBranchDetailTab("Overview");
    setBranchDetailNotice("");
    setBranchDetailLoadError("");
    setActivePage("Branch detail");
  };

  return (
    <main className="min-h-screen bg-[#102a43] p-3 text-[#17212b] antialiased max-[640px]:p-0">
      <div className="mx-auto flex min-h-[calc(100vh-24px)] max-w-[1500px] overflow-hidden border border-[#dce4e9] bg-[#f4f7f9] max-[640px]:flex-col">
        <aside className="flex w-[188px] shrink-0 flex-col border-r border-[#31516f] bg-[#102a43] px-3 py-3 text-white max-[760px]:w-[158px] max-[640px]:w-full max-[640px]:border-b max-[640px]:border-r-0 max-[640px]:px-3 max-[640px]:py-2">
          <div className="flex items-center gap-2.5 px-2 pb-4 pt-1">
            <img src="/paydiya-mark.svg" alt="" className="h-8 w-8 rounded-[8px]" />
            <span className="text-[15px] font-bold text-white">Kollector</span>
          </div>
          <div className="mb-2 rounded-[8px] bg-[#183a59] px-2.5 py-2">
            <p className="text-[11px] font-bold leading-4">{businessName}</p>
            <p className="text-[10px] leading-4 text-[#d4dfeb]">{businessType} · {branchCount} branches</p>
          </div>
          <nav aria-label="Main navigation" className="flex-1 space-y-0.5 max-[640px]:flex max-[640px]:overflow-x-auto max-[640px]:space-y-0 max-[640px]:pb-1">
            {visibleNavItems.map(([label, icon]) => (
              <button key={label} type="button" onClick={() => ["Dashboard", "Branches", "Staff", "Orders", "Billing", "Sales", "Inventory", "Finance", "Reports"].includes(label) ? setActivePage(label) : label === "Menu" ? setActivePage("Categories") : label === "Tables" ? (setActivePage("Tables"), setFloorTab("Floor areas")) : undefined} aria-current={activePage === label || (label === "Tables" && activePage === "Tables") || (label === "Menu" && (["Categories", "Add dish", "Dishes", "Availability", "Overview", "Kitchen stations"].includes(activePage) || activePage.startsWith("Edit dish:") || activePage.startsWith("Dish detail:") || activePage.startsWith("Category detail:"))) || (label === "Branches" && ["Add branch", "Edit branch", "Branch detail"].includes(activePage)) ? "page" : undefined} className={`flex h-[29px] w-full items-center gap-2 rounded-[6px] px-2 text-left text-[11px] font-medium transition max-[640px]:h-8 max-[640px]:w-auto max-[640px]:shrink-0 max-[640px]:px-3 max-[640px]:py-2 ${activePage === label || (label === "Menu" && (["Categories", "Add dish", "Dishes", "Availability", "Overview", "Kitchen stations"].includes(activePage) || activePage.startsWith("Edit dish:") || activePage.startsWith("Dish detail:") || activePage.startsWith("Category detail:"))) || (label === "Branches" && ["Add branch", "Edit branch", "Branch detail"].includes(activePage)) ? "bg-[#079b78] text-white" : "text-[#e7eef5] hover:bg-[#183a59]"}`}>
                <Icon name={icon} className="h-3.5 w-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            ))}
          </nav>
          {!isStaff && <div className="mt-3 space-y-0.5 border-t border-[#31516f] pt-2 max-[640px]:hidden">
            <button type="button" onClick={() => setActivePage("Settings")} className={`flex h-7 w-full items-center gap-2 rounded-[6px] border border-[#31516f] bg-[#183a59] px-2 text-[9px] font-medium text-white hover:bg-[#234968] ${activePage === "Settings" ? "bg-[#079b78] text-white" : ""}`}><Icon name="settings" className="h-3.5 w-3.5" />Settings</button>
            <button type="button" aria-current={activePage === "Help & support" ? "page" : undefined} onClick={() => setActivePage("Help & support")} className={`flex h-7 w-full items-center gap-2 rounded-[6px] px-2 text-left text-[9px] font-medium text-[#e7eef5] hover:bg-[#183a59] ${activePage === "Help & support" ? "bg-[#079b78] font-semibold text-white" : ""}`}><span className="grid h-3.5 w-3.5 place-items-center rounded-full border border-current text-[9px]">?</span>Help &amp; support</button>
          </div>}
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex min-h-[47px] items-center justify-between gap-3 border-b border-[#243b5a] bg-[#102a43] px-4 py-2 text-white max-[760px]:flex-wrap">
            <div className="min-w-[130px]">
              <p className="text-[9px] leading-3 text-[#c2d0e0]">{activePage === "Staff" ? "Team / Staff" : activePage === "Tables" ? `Tables / ${floorTab}` : activePage.startsWith("Dish detail:") ? `Dishes / ${activePage.slice("Dish detail:".length).trim()}` : activePage.startsWith("Edit dish:") ? `Edit ${activePage.slice("Edit dish:".length).trim()}` : activePage === "Add dish" ? "Dishes / Add dish" : activePage.startsWith("Category detail:") ? `Categories / ${activePage.slice("Category detail:".length).trim()}` : ["Categories", "Dishes", "Availability", "Overview", "Kitchen stations"].includes(activePage) ? `Menu / ${activePage}` : activePage === "Add branch" ? "Branches / Add branch" : ["Edit branch", "Branch detail"].includes(activePage) ? `Branches / ${branchDetailName}` : `${businessName}${activePage === "Dashboard" ? " · Owner" : ""}`}</p>
              <h1 className="text-[14px] font-bold leading-4">{activePage === "Tables" ? floorTab : activePage.startsWith("Dish detail:") ? activePage.slice("Dish detail:".length).trim() : activePage.startsWith("Edit dish:") ? `Edit ${activePage.slice("Edit dish:".length).trim()}` : activePage === "Add dish" ? "Add dish" : activePage.startsWith("Category detail:") ? activePage.slice("Category detail:".length).trim() : activePage === "Add branch" ? "Add branch" : activePage === "Edit branch" ? `Edit ${branchDetailName}` : activePage === "Branch detail" ? branchDetailName : activePage}</h1>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              <div className="relative">
                <button
                  type="button"
                  aria-expanded={isBranchMenuOpen}
                  aria-haspopup="dialog"
                  onClick={() => setIsBranchMenuOpen((open) => !open)}
                  className="inline-flex h-7 items-center gap-1 rounded-[6px] border border-[#e3ddd5] bg-white px-2 text-[9px] font-medium text-[#39332e] hover:bg-[#faf8f5]"
                >
                  <Icon name="store" className="h-3 w-3" />{activePage === "Tables" ? floorBranch : setupIncomplete ? business?.branchName || business?.branch?.name || branchLabel : branchLabel} <span aria-hidden="true">⌄</span>
                </button>
                {isBranchMenuOpen && (
                  <div role="dialog" aria-label="Choose dashboard branch" onKeyDown={(event) => event.key === "Escape" && setIsBranchMenuOpen(false)} className="absolute right-0 top-9 z-30 w-[260px] rounded-[10px] border border-[#e8e2da] bg-white p-2.5 shadow-[0_12px_32px_rgba(35,29,22,0.18)]">
                    <label className="flex h-[31px] items-center gap-2 rounded-[7px] border border-[#e3ddd5] px-2 text-[#827b74]">
                      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-3.5 w-3.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="8.5" cy="8.5" r="5.5" /><path d="m13 13 4 4" /></svg>
                      <input autoFocus value={branchSearch} onChange={(event) => setBranchSearch(event.target.value)} placeholder="Find a branch" className="min-w-0 flex-1 bg-transparent text-[10px] text-[#201e1b] outline-none placeholder:text-[#827b74]" />
                    </label>
                    <p className="px-1.5 pb-1 pt-2 text-[8px] font-bold uppercase tracking-wide text-[#827b74]">View data for</p>
                    <div className="max-h-[190px] space-y-0.5 overflow-y-auto">
                      {"all branches".includes(branchSearch.trim().toLowerCase()) && (
                        <button type="button" onClick={() => { setSelectedBranchId("all"); setIsBranchMenuOpen(false); setBranchSearch(""); }} className={`flex w-full items-center justify-between gap-2 rounded-[7px] px-2 py-2 text-left hover:bg-[#f6f3ee] ${selectedBranchId === "all" ? "bg-[#f5f1eb]" : ""}`}>
                          <span><span className="block text-[10px] font-semibold">All branches</span><span className="mt-0.5 block text-[8px] text-[#766e66]">{branchCount} branches{apiStatus === "synced" && apiData?.todaySales != null ? ` · ${money(apiData.todaySales)} today` : " · totals update when data is available"}{apiStatus === "synced" && apiData?.orders != null ? ` · ${apiData.orders} orders` : ""}</span></span>
                          {selectedBranchId === "all" && <span className="text-[12px] text-[#278052]">✓</span>}
                        </button>
                      )}
                      {filteredBranches.map((branch) => {
                        const branchId = String(branch.id ?? branch._id ?? branch.branchId ?? branch.outletId);
                        const isSelected = branchId === String(selectedBranchId);
                        return (
                          <button key={branchId} type="button" onClick={() => { setSelectedBranchId(branchId); setIsBranchMenuOpen(false); setBranchSearch(""); }} className={`flex w-full items-center justify-between gap-2 rounded-[7px] px-2 py-2 text-left hover:bg-[#f6f3ee] ${isSelected ? "bg-[#f5f1eb]" : ""}`}>
                            <span><span className="block text-[10px] font-semibold">{branch.name}</span><span className="mt-0.5 block text-[8px] text-[#766e66]">{branch.todaySales != null ? `${money(branch.todaySales)} today` : "Branch figures update after selection"}{branch.orders != null ? ` · ${branch.orders} orders` : ""}</span></span>
                            {isSelected ? <span className="text-[12px] text-[#278052]">✓</span> : <span className="rounded-full border border-[#9cccae] bg-[#e6f3eb] px-2 py-0.5 text-[8px] font-semibold text-[#28734e]">Open</span>}
                          </button>
                        );
                      })}
                      {filteredBranches.length === 0 && !"all branches".includes(branchSearch.trim().toLowerCase()) && <p className="px-2 py-3 text-[9px] text-[#766e66]">No branches match your search.</p>}
                    </div>
                    <div className="mt-1 border-t border-[#eee9e2] pt-1.5">
                      <button type="button" onClick={() => { setIsBranchMenuOpen(false); onManageBranches?.(); }} className="flex h-7 w-full items-center gap-2 rounded-[6px] px-2 text-left text-[9px] font-medium hover:bg-[#f6f3ee]"><Icon name="store" className="h-3 w-3" />Manage branches</button>
                      <p className="px-1.5 pt-1 text-[8px] text-[#827b74]">Every figure on the page updates to the branch you pick.</p>
                    </div>
                  </div>
                )}
              </div>
              <DateRangePicker value={appliedDateRange} onApply={setAppliedDateRange} />
              <span className={`inline-flex h-7 items-center gap-1 rounded-full px-2 text-[9px] font-semibold ${apiStatus === "error" ? "bg-[#fce5e3] text-[#a33a32]" : "bg-[#e6f3eb] text-[#28734e]"}`}><span className={`h-1.5 w-1.5 rounded-full ${apiStatus === "error" ? "bg-[#c8443b]" : "bg-[#339568]"}`} />{apiStatus === "loading" ? "Syncing…" : apiStatus === "synced" ? "Synced" : `Sync failed · ${errorCode}`}</span>
              <button type="button" aria-label={`Notifications, ${unreadCount} unread`} aria-expanded={isNotificationsOpen} onClick={() => setIsNotificationsOpen(true)} className="relative grid h-7 w-7 place-items-center rounded-full border border-[#e3ddd5] bg-white text-[#514c46] hover:bg-[#faf8f5]">
                <Icon name="bell" className="h-3.5 w-3.5" />
                {unreadCount > 0 && <span className="absolute -right-1 -top-1 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-[#c8443b] px-0.5 text-[7px] font-bold leading-none text-white">{unreadCount}</span>}
              </button>
              <div className="relative">
                <button type="button" aria-label={`Account menu for ${displayName}`} aria-haspopup="menu" aria-expanded={isProfileMenuOpen} aria-controls="profile-menu" onClick={() => setIsProfileMenuOpen((open) => !open)} onKeyDown={(event) => event.key === "Escape" && setIsProfileMenuOpen(false)} className="grid h-7 w-7 place-items-center rounded-full bg-[#079b78] text-[9px] font-bold text-white hover:bg-[#067f64]">{initials}</button>
                {isProfileMenuOpen && <div id="profile-menu" role="menu" aria-label="Account options" className="absolute right-0 top-9 z-40 w-[190px] rounded-[8px] border border-[#dce4e9] bg-white p-2 text-[#17212b] shadow-[0_12px_30px_rgba(16,42,67,0.2)]">
                  <p className="truncate px-2 py-1 text-[10px] font-semibold">{displayName}</p>
                  {user?.email && <p className="truncate px-2 pb-2 text-[9px] text-[#62717c]">{user.email}</p>}
                  <div className="border-t border-[#edf1f3] pt-1">
                    <button type="button" role="menuitem" onClick={() => { setIsProfileMenuOpen(false); onSignOut?.("login"); }} className="flex h-8 w-full items-center rounded-[6px] px-2 text-left text-[10px] font-semibold text-[#a33a32] hover:bg-[#fff1ef]">Sign out</button>
                  </div>
                </div>}
              </div>
            </div>
          </header>

          <div className="min-w-0 flex-1 overflow-y-auto px-3 py-3 sm:px-4">
            {activePage === "Staff" ? (
              <section className="min-h-full px-3 py-3 sm:px-5" aria-label="Staff">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {[ ["ALL", "All staff"], ["ACTIVE", "Active"], ["INVITED", "Invited"], ["INACTIVE", "Inactive"] ].map(([value, label]) => <button key={value} type="button" aria-pressed={staffStatusFilter === value} onClick={() => { setStaffStatusFilter(value); setStaffPage(1); }} className={`h-8 rounded-full border px-3 text-[10px] font-medium ${staffStatusFilter === value ? "border-[#201e1b] bg-[#201e1b] text-white" : "border-[#e3ddd5] bg-white text-[#514c46] hover:bg-[#f8f5f1]"}`}>{label}</button>)}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="flex h-8 w-[190px] items-center gap-2 rounded-[7px] border border-[#e3ddd5] bg-white px-2.5 text-[#827b74]"><span aria-hidden="true">⌕</span><input value={staffSearch} onChange={(event) => { setStaffSearch(event.target.value); setStaffPage(1); }} placeholder="Search staff" className="min-w-0 flex-1 bg-transparent text-[10px] text-[#201e1b] outline-none placeholder:text-[#827b74]" /></label>
                    <select aria-label="Filter by role" value={staffRoleFilter} onChange={(event) => { setStaffRoleFilter(event.target.value); setStaffPage(1); }} className="h-8 rounded-[7px] border border-[#e3ddd5] bg-white px-2.5 text-[10px]"><option value="ALL">All roles</option>{[...new Map(staffRecords.filter((person) => person.roleId).map((person) => [person.roleId, person.role])).entries()].map(([roleId, role]) => <option key={roleId} value={roleId}>{role}</option>)}</select>
                    <button type="button" onClick={() => { setStaffActionError(""); setStaffDraft({ name: "", email: "", phone: "", roleId: "", designation: "Waiter", branchIds: selectedBranchId !== "all" ? [String(selectedBranchId)] : [] }); setStaffDialog("new"); }} className="h-8 rounded-[7px] bg-[#c7470a] px-3 text-[10px] font-semibold text-white hover:bg-[#b53f08]">+ Add staff</button>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">{[["Total staff", staffCounters.total], ["Active", staffCounters.active], ["Invited", staffCounters.invited], ["On shift today", staffCounters.onShiftToday]].map(([label, value]) => <article key={label} className="rounded-[8px] border border-[#e5dfd8] bg-white px-3 py-2"><p className="text-[9px] text-[#827970]">{label}</p><p className="mt-0.5 text-[16px] font-bold">{value}</p></article>)}</div>
                {staffNotice && <p role="status" className="mt-2 text-[10px] text-[#28734e]">{staffNotice}</p>}
                {staffLoadError && <p role="alert" className="mt-2 text-[10px] text-[#a33a32]">{staffLoadError}</p>}
                {staffActionError && !staffDialog && <p role="alert" className="mt-2 text-[10px] text-[#a33a32]">{staffActionError}</p>}
                <div className="mt-3 overflow-x-auto rounded-[10px] border border-[#e5dfd8] bg-white">
                  <table className="w-full min-w-[700px] border-collapse text-left">
                    <thead className="border-b border-[#eee9e2] bg-[#faf8f5] text-[9px] font-semibold uppercase tracking-[0.04em] text-[#7c7269]"><tr>{["Staff member", "Role", "Contact", "Branch", "Status", "Actions"].map((heading) => <th key={heading} className={`px-3 py-2.5 ${heading === "Actions" ? "text-right" : ""}`}>{heading}</th>)}</tr></thead>
                    <tbody className="divide-y divide-[#eee9e2]">{staffRecords.map((person) => {
                      const status = String(person.status || "ACTIVE").toUpperCase();
                      const personBranchIds = person.branchIds || [];
                      const branchName = person.branches?.map((branch) => branch.name).filter(Boolean).join(", ") || person.branch?.name || branches.filter((branch) => personBranchIds.includes(String(branch.id ?? branch._id ?? branch.branchId))).map((branch) => branch.name).filter(Boolean).join(", ") || "No branch assigned";
                      const statusTone = status === "ACTIVE" ? "border-[#9dc9ad] bg-[#e6f3eb] text-[#28734e]" : status === "INVITED" ? "border-[#e5be67] bg-[#fff4d9] text-[#805b12]" : "border-[#d8d0c8] bg-[#f1eee9] text-[#706962]";
                      return <tr key={person.id} className="h-[50px] hover:bg-[#fffdfa]"><td className="px-3 py-2"><p className="text-[11px] font-semibold">{person.name}</p><p className="text-[9px] text-[#827970]">{person.email || "No email added"}</p></td><td className="px-3 py-2 text-[10px]">{person.designation || person.role}</td><td className="px-3 py-2 text-[10px]">{person.phone || person.mobile || "—"}</td><td className="px-3 py-2 text-[10px]">{branchName}</td><td className="px-3 py-2"><span className={`rounded-full border px-2 py-1 text-[9px] font-semibold ${statusTone}`}>{status === "ACTIVE" ? "Active" : status === "INVITED" ? "Invited" : "Inactive"}</span></td><td className="px-3 py-2"><div className="flex justify-end gap-1.5"><button type="button" onClick={() => openStaffForm(person)} className="h-7 rounded-[6px] border border-[#e3ddd5] px-2.5 text-[9px] font-semibold hover:bg-[#f8f5f1]">Edit</button>{status === "ACTIVE" && <button type="button" onClick={() => requestStaffDeactivation(person)} className="h-7 rounded-[6px] border border-[#f2c4c0] px-2.5 text-[9px] font-semibold text-[#a33a32] hover:bg-[#fff7f6]">Deactivate</button>}</div></td></tr>;
                    })}{!staffRecords.length && isLoadingStaff && <tr><td colSpan="6" role="status" className="px-3 py-12 text-center text-[10px] text-[#827970]">Loading staff…</td></tr>}{!staffRecords.length && !isLoadingStaff && !staffLoadError && <tr><td colSpan="6" className="px-3 py-12 text-center text-[10px] text-[#827970]">No staff match these filters.</td></tr>}</tbody>
                  </table>
                  <footer className="flex items-center justify-between border-t border-[#eee9e2] px-3 py-2.5 text-[10px] text-[#766e66]">
                    <span>{staffPageInfo.total !== null ? `${staffRecords.length ? (staffPage - 1) * staffPageInfo.limit + 1 : 0}–${Math.min(staffPage * staffPageInfo.limit, staffPageInfo.total)} of ${staffPageInfo.total} staff` : `Page ${staffPage} · ${staffRecords.length} staff`}</span>
                    <div className="flex gap-1.5"><button type="button" disabled={staffPage <= 1} onClick={() => setStaffPage((page) => Math.max(1, page - 1))} className="h-7 rounded-[6px] border border-[#e3ddd5] px-2.5 font-semibold hover:bg-[#f8f5f1] disabled:cursor-not-allowed disabled:opacity-40">Previous</button><button type="button" disabled={staffPageInfo.totalPages !== null ? staffPage >= staffPageInfo.totalPages : staffRecords.length < staffPageInfo.limit} onClick={() => setStaffPage((page) => page + 1)} className="h-7 rounded-[6px] border border-[#e3ddd5] px-2.5 font-semibold hover:bg-[#f8f5f1] disabled:cursor-not-allowed disabled:opacity-40">Next</button></div>
                  </footer>
                </div>
              </section>
            ) : activePage === "Tables" ? (
              <section className="min-h-full px-2 py-1 sm:px-2.5" aria-label="Tables and floor areas">
                <div className="flex flex-wrap items-center gap-6 border-b border-[#e7e0d7] text-[11px] text-[#695f59]" role="tablist" aria-label="Table views">
                  {["Overview", "Live floor", "Floor areas"].map((tab) => <button key={tab} type="button" role="tab" aria-selected={floorTab === tab} onClick={() => setFloorTab(tab)} className={`relative h-9 px-1.5 font-medium ${floorTab === tab ? "border-b-2 border-[#c7470a] text-[#1f1c1a]" : "hover:text-[#1f1c1a]"}`}>{tab}</button>)}
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="sr-only" htmlFor="floor-area-branch">Floor area branch</label>
                    <select id="floor-area-branch" value={floorBranch} onChange={(event) => setFloorBranch(event.target.value)} className="h-8 rounded-[7px] border border-[#e3ddd5] bg-white px-2.5 text-[10px] font-medium"><option>Banjara Hills</option><option>Secunderabad</option></select>
                    <p className="text-[10px] text-[#7b7169]">{floorTab === "Floor areas" ? `Floor areas group tables on the POS floor plan. ${floorBranch} has ${floorAreas.length}.` : `${floorBranch} · floor plan and table service`}</p>
                  </div>
                  {floorTab === "Floor areas" && <button type="button" onClick={() => openFloorAreaForm()} className="inline-flex h-9 items-center gap-2 rounded-[7px] bg-[#c7470a] px-3 text-[10px] font-semibold text-white hover:bg-[#b53f08]"><svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M10 4v12M4 10h12" /></svg>Add floor area</button>}
                  {floorTab === "Live floor" && <button type="button" onClick={openAddTableForm} className="inline-flex h-9 items-center gap-2 rounded-[7px] bg-[#c7470a] px-3 text-[10px] font-semibold text-white hover:bg-[#b53f08]"><svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M10 4v12M4 10h12" /></svg>Add table</button>}
                </div>
                {(floorAreasLoadError || tablesLoadError || tableActionError) && <p role="alert" className="mt-2 text-[10px] text-[#a33a32]">{floorAreasLoadError || tablesLoadError || tableActionError}</p>}
                {floorAreaNotice && <p role="status" className="mt-2 text-[10px] text-[#28734e]">{floorAreaNotice}</p>}
                {floorTab === "Floor areas" ? (
                  <div className="mt-3 overflow-x-auto rounded-[10px] border border-[#e5dfd8] bg-white">
                    <table className="w-full min-w-[760px] border-collapse text-left">
                      <thead className="border-b border-[#eee9e2] bg-[#faf8f5] text-[9px] font-semibold uppercase tracking-[0.04em] text-[#7c7269]"><tr>{["Floor area", "Range", "Tables", "Seats", "Open now", "Status", "Actions"].map((heading) => <th key={heading} className={`px-3 py-2.5 ${["Tables", "Seats", "Open now"].includes(heading) ? "text-right" : ""} ${heading === "Actions" ? "text-right" : ""}`}>{heading}</th>)}</tr></thead>
                      <tbody className="divide-y divide-[#eee9e2]">{floorAreas.map((area) => <tr key={area.name} className="h-[48px] hover:bg-[#fffdfa]"><td className="px-3 py-2 text-[11px] font-semibold">{area.name}</td><td className="px-3 py-2 text-[10px]">T{area.start}–T{area.end}</td><td className="px-3 py-2 text-right text-[10px]">{area.tables}</td><td className="px-3 py-2 text-right text-[10px]">{area.seats}</td><td className="px-3 py-2 text-right text-[10px]">{area.openNow}</td><td className="px-3 py-2"><span className={`rounded-full border px-2 py-1 text-[9px] font-semibold ${area.status === "Active" ? "border-[#9dc9ad] bg-[#e6f3eb] text-[#28734e]" : "border-[#d8d0c8] bg-[#f1eee9] text-[#706962]"}`}>{area.status}</span></td><td className="px-3 py-2"><div className="flex justify-end gap-1.5"><button type="button" onClick={() => { setSelectedFloorAreaId(String(area.id ?? area._id ?? area.floorAreaId ?? "")); setFloorTab("Live floor"); }} className="h-7 rounded-[6px] border border-[#e3ddd5] bg-white px-2.5 text-[9px] font-semibold hover:bg-[#f8f5f1]">Tables</button><button type="button" onClick={() => openFloorAreaForm(area)} className="h-7 rounded-[6px] border border-[#e3ddd5] bg-white px-2.5 text-[9px] font-semibold hover:bg-[#f8f5f1]">Edit</button></div></td></tr>)}</tbody>
                      <tfoot className="border-t border-[#eee9e2] text-[9px] text-[#7a726d]"><tr><td colSpan="3" className="px-3 py-2">{floorAreas.length} floor areas · {floorAreas.reduce((total, area) => total + area.tables, 0)} tables · {floorAreas.reduce((total, area) => total + area.seats, 0)} seats</td><td colSpan="4" className="px-3 py-2 text-right">{floorBranch === "Banjara Hills" ? "Secunderabad: 1 area · 14 tables" : "Banjara Hills: 2 areas · 20 tables"}</td></tr></tfoot>
                    </table>
                  </div>
                ) : floorTab === "Live floor" ? (
                  <>
                    {tablesOverview && <div className="mt-3 grid grid-cols-3 gap-2 max-[600px]:grid-cols-1">{[["Tables", tablesOverview.totalTables ?? tablesOverview.tables ?? tableRecords.length], ["Occupied", tablesOverview.occupiedTables ?? tablesOverview.occupied ?? 0], ["Available", tablesOverview.availableTables ?? tablesOverview.available ?? 0]].map(([label, value]) => <article key={label} className="rounded-[8px] border border-[#e5dfd8] bg-white px-3 py-2"><p className="text-[9px] text-[#766e66]">{label}</p><p className="mt-1 text-[15px] font-bold">{value}</p></article>)}</div>}
                    {tablesLoadError && <p role="status" className="mt-2 text-[10px] text-[#a33a32]">{tablesLoadError}</p>}
                    <div className="mt-3 grid grid-cols-4 gap-2.5 max-[850px]:grid-cols-3 max-[600px]:grid-cols-2 max-[420px]:grid-cols-1">{(tablesLoaded ? tableRecords.filter((table) => !selectedFloorAreaId || String(table.floorAreaId) === selectedFloorAreaId) : floorAreas.filter((area) => !selectedFloorAreaId || String(area.id ?? area._id ?? area.floorAreaId ?? "") === selectedFloorAreaId).flatMap((area) => Array.from({ length: area.tables }, (_, index) => ({ area, number: `T${area.start + index}`, status: index % 4 === 0 ? "Occupied" : "Available" })))).map((table, index) => {
                      const status = String(table.status || "Available");
                      const occupied = status.toLowerCase().includes("occup");
                      const area = floorAreas.find((item) => String(item.id ?? item._id ?? item.floorAreaId) === String(table.floorAreaId)) || table.area || floorAreas[0];
                      return <button key={table.id ?? table._id ?? `${area?.name}-${table.number}`} type="button" onClick={() => table.id || table._id || table.tableId ? openTableDetails(table) : openTableForm(table, area)} className={`flex min-h-[78px] flex-col justify-between rounded-[9px] border p-3 text-left ${occupied ? "border-[#e5be67] bg-[#fff8e9]" : "border-[#e5dfd8] bg-white"}`}><span className="flex w-full items-center justify-between"><strong className="text-[13px]">{table.number || table.tableNumber || table.label}</strong><span className={`h-2 w-2 rounded-full ${occupied ? "bg-[#d99a22]" : "bg-[#49a172]"}`} /></span><span className="text-[9px] text-[#766e66]">{area?.name || table.floorAreaName || "Floor area"} · {status}</span>{table.attention && <span className="text-[9px] text-[#a33a32]">{table.attention}</span>}</button>;
                    })}</div>
                  </>
                ) : (
                  <div className="mt-3 grid grid-cols-3 gap-1.5 max-[700px]:grid-cols-1">
                    {[
                      ["Floor areas", tablesOverview?.totalFloorAreas ?? floorAreas.length],
                      ["Tables", tablesOverview?.totalTables ?? floorAreas.reduce((total, area) => total + area.tables, 0)],
                      ["Seats", tablesOverview?.totalSeats ?? floorAreas.reduce((total, area) => total + area.seats, 0)],
                    ].map(([label, value]) => (
                      <article key={label} className="rounded-[9px] border border-[#e5dfd8] bg-white px-3 py-3">
                        <p className="text-[10px] text-[#766e66]">{label}</p>
                        <p className="mt-1 text-[18px] font-bold">{value}</p>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            ) : activePage === "Edit branch" ? (
              <section className="px-3 py-1 sm:px-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[9px] text-[#766e66]">Changes apply to the POS in this branch as soon as they&apos;re saved.</p>
                  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[8px] font-semibold ${isCreatingBranch ? "bg-[#eaf3fd] text-[#386caa]" : "bg-[#f1eee9] text-[#625b53]"}`}>
                    {isCreatingBranch && <span aria-hidden="true" className="h-3 w-3 animate-spin rounded-full border-2 border-[#9dc0e6] border-t-[#386caa]" />}
                    {isCreatingBranch ? "Saving…" : "Saved changes on submit"}
                  </span>
                </div>

                <div className="grid grid-cols-[1.8fr_0.9fr] items-start gap-3 max-[820px]:grid-cols-1">
                  <form id="branch-details-form" onSubmit={createBranch} className="rounded-[10px] border border-[#eae5de] bg-white p-4">
                    <h2 className="mb-3 text-[13px] font-bold">Branch details</h2>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 max-[540px]:grid-cols-1">
                      <label className="block text-[9px] font-semibold">Branch name<input required value={branchForm.name} onChange={(event) => setBranchForm((current) => ({ ...current, name: event.target.value }))} className="mt-1 h-8 w-full rounded-[7px] border border-[#e3ddd5] px-2.5 text-[10px] font-normal outline-none focus:border-[#c7470a]" /></label>
                      <label className="block text-[9px] font-semibold">City<input required value={branchForm.city} onChange={(event) => setBranchForm((current) => ({ ...current, city: event.target.value }))} className="mt-1 h-8 w-full rounded-[7px] border border-[#e3ddd5] px-2.5 text-[10px] font-normal outline-none focus:border-[#c7470a]" /></label>
                      <label className="col-span-2 block text-[9px] font-semibold max-[540px]:col-span-1">Address<input required value={branchForm.address} onChange={(event) => setBranchForm((current) => ({ ...current, address: event.target.value }))} className="mt-1 h-8 w-full rounded-[7px] border border-[#e3ddd5] px-2.5 text-[10px] font-normal outline-none focus:border-[#c7470a]" /></label>
                      <label className="block text-[9px] font-semibold">Contact number<input required inputMode="numeric" value={branchForm.phone} aria-invalid={branchForm.phone.replace(/\D/g, "").length !== 10} onChange={(event) => setBranchForm((current) => ({ ...current, phone: event.target.value }))} placeholder="10-digit mobile or landline" className={`mt-1 h-8 w-full rounded-[7px] border px-2.5 text-[10px] font-normal outline-none focus:border-[#c7470a] ${branchForm.phone.replace(/\D/g, "").length !== 10 ? "border-[#df867f] bg-[#fffafa]" : "border-[#e3ddd5]"}`} />{branchForm.phone.replace(/\D/g, "").length !== 10 && <span className="mt-1 block text-[8px] text-[#a33a32]">⚠ Enter a 10-digit mobile or landline number.</span>}</label>
                      <label className="block text-[9px] font-semibold">GSTIN<input value={branchForm.gstin} onChange={(event) => setBranchForm((current) => ({ ...current, gstin: event.target.value.toUpperCase() }))} placeholder="GSTIN" className="mt-1 h-8 w-full rounded-[7px] border border-[#e3ddd5] px-2.5 text-[10px] font-normal outline-none focus:border-[#c7470a]" /></label>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-3 border-t border-[#eee9e2] pt-3">
                      <label className="block text-[9px] font-semibold">Opens<input type="time" value={branchForm.opensAt} onChange={(event) => setBranchForm((current) => ({ ...current, opensAt: event.target.value }))} className="mt-1 h-8 w-full rounded-[7px] border border-[#e3ddd5] px-2.5 text-[10px] font-normal outline-none focus:border-[#c7470a]" /></label>
                      <label className="block text-[9px] font-semibold">Closes<input type="time" value={branchForm.closesAt} onChange={(event) => setBranchForm((current) => ({ ...current, closesAt: event.target.value }))} className="mt-1 h-8 w-full rounded-[7px] border border-[#e3ddd5] px-2.5 text-[10px] font-normal outline-none focus:border-[#c7470a]" /></label>
                    </div>
                    <fieldset className="mt-2.5"><legend className="text-[9px] font-semibold">Working days</legend><div className="mt-1.5 flex flex-wrap gap-1.5">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => { const selected = branchForm.workingDays.includes(day); return <button key={day} type="button" aria-pressed={selected} onClick={() => setBranchForm((current) => ({ ...current, workingDays: selected ? current.workingDays.filter((item) => item !== day) : [...current.workingDays, day] }))} className={`h-7 min-w-9 rounded-full px-2 text-[8px] font-semibold ${selected ? "bg-[#201e1b] text-white" : "border border-[#e3ddd5] bg-white text-[#514c46]"}`}>{day}</button>; })}</div></fieldset>
                    {branchFormError && <p role="alert" className="mt-2 text-[9px] text-[#a33a32]">{branchFormError}</p>}
                  </form>
                  <aside>
                    <section className="rounded-[10px] border border-[#eae5de] bg-white p-3.5">
                      <h2 className="text-[12px] font-bold">Status</h2>
                      <div className="mt-2 space-y-1.5">
                        {[["Open", "Taking orders during opening hours", "Open"], ["Closed", "Hidden from the POS until reopened", "Closed"], ["Temporarily unavailable", "New orders paused for a set time", "Paused"]].map(([status, description, badge]) => (
                          <label key={status} className={`flex cursor-pointer items-center gap-2 rounded-[8px] border px-2 py-2 ${branchForm.status === status ? "border-[#68635d] ring-1 ring-[#68635d]" : "border-[#e8e2da]"}`}>
                            <input type="radio" name="branch-status" value={status} checked={branchForm.status === status} onChange={() => setBranchForm((current) => ({ ...current, status }))} className="h-3.5 w-3.5 accent-[#c7470a]" />
                            <span className="min-w-0 flex-1"><span className="block text-[9px] font-semibold">{status}</span><span className="block text-[8px] text-[#766e66]">{description}</span></span>
                            <span className={`rounded-full border px-1.5 py-0.5 text-[7px] font-semibold ${status === "Open" ? "border-[#9cccae] bg-[#e6f3eb] text-[#28734e]" : status === "Closed" ? "border-[#e3ddd5] bg-[#f3f0eb] text-[#625b53]" : "border-[#e5be67] bg-[#fff4d9] text-[#805b12]"}`}>{badge}</span>
                          </label>
                        ))}
                      </div>
                    </section>
                    <div className="mt-2.5 flex gap-2">
                      <button type="button" onClick={() => { setBranchFormError(""); setActivePage("Branch detail"); }} className="h-8 flex-1 rounded-[7px] border border-[#e3ddd5] bg-white text-[9px] font-semibold hover:bg-[#f8f5f1]">Cancel</button>
                      <button type="submit" form="branch-details-form" disabled={isCreatingBranch} className="h-8 flex-1 rounded-[7px] bg-[#c7470a] text-[9px] font-semibold text-white hover:bg-[#b94309] disabled:cursor-wait disabled:opacity-70">{isCreatingBranch ? "Saving…" : "Save changes"}</button>
                    </div>
                  </aside>
                </div>
              </section>
            ) : activePage === "Branch detail" ? (
              <section className="min-h-full px-3 py-3 sm:px-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-[9px] text-[#766e66]">
                    <span className={`rounded-full border px-2 py-0.5 font-semibold ${branchOpen ? "border-[#9cccae] bg-[#e6f3eb] text-[#28734e]" : "border-[#e3ddd5] bg-white text-[#625b53]"}`}>{branchOpen ? "Open" : "Closed"}</span>
                    <span>{branchHoursLabel}</span>
                    <span>· Manager {selectedBranchRecord?.managerName || selectedBranchRecord?.manager || "Not assigned"}</span>
                  </div>
                  <div className="flex gap-1.5">
                    <button type="button" onClick={() => { setBranchStatusError(""); setStatusConfirmBranchId(selectedBranchId); }} className="h-7 rounded-[6px] border border-[#e3ddd5] bg-white px-2.5 text-[9px] font-semibold hover:bg-[#f8f5f1]">Change status</button>
                    {String(selectedBranchRecord?.status || "").toLowerCase().includes("tempor") && <button type="button" onClick={resumeSelectedBranch} className="h-7 rounded-[6px] border border-[#9cccae] bg-[#e6f3eb] px-2.5 text-[9px] font-semibold text-[#28734e] hover:bg-[#d9efe1]">Resume branch</button>}
                    <button type="button" onClick={startEditingBranch} className="h-7 rounded-[6px] bg-[#201e1b] px-2.5 text-[9px] font-semibold text-white hover:bg-[#35312d]">Edit branch</button>
                  </div>
                </div>
                {branchDetailNotice && <p role="status" className="mt-2 text-[9px] text-[#805b12]">{branchDetailNotice}</p>}
                {branchDetailLoadError && <p role="alert" className="mt-2 text-[9px] text-[#a33a32]">{branchDetailLoadError}</p>}

                <div className="mt-3 flex gap-5 overflow-x-auto border-b border-[#e5ded6]">
                  {["Overview", "Tables", "Staff", "Sales", "Inventory", "Holidays"].map((tab) => (
                    <button key={tab} type="button" onClick={() => setBranchDetailTab(tab)} className={`relative h-7 shrink-0 text-[9px] font-medium ${branchDetailTab === tab ? "font-semibold text-[#201e1b]" : "text-[#766e66] hover:text-[#201e1b]"}`}>
                      {tab}{branchDetailTab === tab && <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#c7470a]" />}
                    </button>
                  ))}
                </div>

                {branchDetailTab === "Overview" ? (
                  <>
                    <div className="mt-3 grid grid-cols-4 gap-2 max-[750px]:grid-cols-2 max-[420px]:grid-cols-1">
                      {[
                        ["Today’s sales", money(selectedBranchRecord?.todaySales ?? selectedBranchRecord?.salesToday ?? 29300), "↑ 9.3% vs last Thu"],
                        ["Bills · guests", `${selectedBranchRecord?.bills ?? 23} · ${selectedBranchRecord?.guests ?? 64}`, `Average bill ${money(selectedBranchRecord?.averageBill ?? 1274)}`],
                        ["Orders now", selectedBranchRecord?.ordersNow ?? 6, selectedBranchRecord?.ordersDetail || "5 dine-in · 1 takeaway · 3 KOTs pending"],
                        ["Open tables", selectedBranchRecord?.openTablesLabel || "5 of 20", "View live floor"],
                      ].map(([label, value, note]) => (
                        <article key={label} className="min-h-[61px] rounded-[9px] border border-[#eae5de] bg-white px-3 py-2.5">
                          <h2 className="text-[9px] text-[#766e66]">{label}</h2><p className="mt-0.5 text-[16px] font-bold leading-5 text-[#201e1b]">{value}</p><p className="mt-0.5 text-[8px] text-[#28734e]">{note}</p>
                        </article>
                      ))}
                    </div>
                    <div className="mt-2.5 grid grid-cols-3 gap-2.5 max-[850px]:grid-cols-1">
                      <section className="min-h-[250px] rounded-[9px] border border-[#eae5de] bg-white p-3">
                        <h2 className="text-[12px] font-bold">Branch information</h2>
                        <div className="mt-2 divide-y divide-[#eee9e2] text-[9px]">
                          {[
                            ["Address", branchDetailAddress || selectedBranchRecord?.city || "Road 12, Banjara Hills, Hyderabad"],
                            ["Contact", selectedBranchRecord?.phone || "[BRANCH PHONE]"],
                            ["GSTIN", selectedBranchRecord?.gstin || "[GSTIN]"],
                            ["Floor areas", selectedBranchRecord?.floorAreas || "Ground floor 12 · Terrace 8"],
                            ["Stations", selectedBranchRecord?.stations || "Main kitchen · Tandoor · Bar"],
                            ["Staff", `${selectedBranchRecord?.staffCount ?? 7} members · ${selectedBranchRecord?.staffOnShift ?? 5} on shift`],
                          ].map(([label, value]) => <div key={label} className="flex min-h-[31px] items-center justify-between gap-3"><span className="text-[#827b74]">{label}</span><span className="text-right font-medium">{value}</span></div>)}
                        </div>
                      </section>
                      <section className="min-h-[250px] rounded-[9px] border border-[#eae5de] bg-white p-3">
                        <div className="flex items-center justify-between"><h2 className="text-[12px] font-bold">Payments today</h2><button type="button" onClick={() => setBranchDetailTab("Sales")} className="text-[8px] font-semibold underline">Details</button></div>
                        <div className="mt-2 space-y-2.5">
                          {[["Cash", "₹14,500", "49%", "49%"], ["UPI", "₹9,400", "32%", "32%"], ["QR", "₹2,100", "7%", "7%"], ["Card", "₹3,300", "11%", "11%"], ["Credit", "₹0", "0%", "0%"]].map(([method, amount, share, width]) => (
                            <div key={method}><div className="flex justify-between text-[9px]"><span>{method}</span><span className="font-semibold">{amount} <span className="font-normal text-[#827b74]">· {share}</span></span></div><div className="mt-1 h-[5px] rounded-full bg-[#edf0f2]"><div className="h-full rounded-full bg-[#2c78d5]" style={{ width }} /></div></div>
                          ))}
                        </div>
                      </section>
                      <section className="min-h-[250px] rounded-[9px] border border-[#eae5de] bg-white p-3">
                        <div className="flex items-center justify-between"><h2 className="text-[12px] font-bold">Inventory</h2><button type="button" onClick={() => setBranchDetailTab("Inventory")} className="text-[8px] font-semibold underline">Open</button></div>
                        <div className="mt-2 divide-y divide-[#eee9e2] text-[9px]">
                          <div className="flex min-h-[36px] items-center justify-between"><span>Items tracked</span><strong>{selectedBranchRecord?.itemsTracked ?? 48}</strong></div>
                          <div className="flex min-h-[36px] items-center justify-between"><span>Low stock</span><span className="rounded-full border border-[#e5be67] bg-[#fff4d9] px-2 py-0.5 text-[8px] font-semibold text-[#805b12]">{selectedBranchRecord?.lowStockCount ?? 3} items</span></div>
                          <div className="flex min-h-[36px] items-center justify-between"><span>Out of stock</span><span className="rounded-full border border-[#e5aaa5] bg-[#fce5e3] px-2 py-0.5 text-[8px] font-semibold text-[#a33a32]">{selectedBranchRecord?.outOfStockCount ?? 2} items</span></div>
                          <div className="flex min-h-[36px] items-center justify-between"><span>Stock value</span><strong>{money(selectedBranchRecord?.stockValue ?? 186400)}</strong></div>
                        </div>
                        <button type="button" onClick={() => setBranchDetailTab("Inventory")} className="mt-2 h-7 rounded-[6px] border border-[#e3ddd5] px-2 text-[8px] font-semibold hover:bg-[#f8f5f1]">Review low stock</button>
                      </section>
                    </div>
                  </>
                ) : branchDetailTab === "Holidays" ? (
                  <section className="mt-3 rounded-[9px] border border-[#eae5de] bg-white p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-[12px] font-bold">Branch holidays</h2><p className="mt-1 text-[9px] text-[#766e66]">Dates when this branch will be closed.</p></div><button type="button" onClick={saveBranchHolidays} className="h-8 rounded-[7px] bg-[#c7470a] px-3 text-[9px] font-semibold text-white hover:bg-[#b53f08]">Save holidays</button></div>
                    <div className="mt-3 grid grid-cols-[150px_1fr_auto] gap-2 max-[540px]:grid-cols-1"><label className="text-[9px] font-semibold">Date<input type="date" value={holidayDraft.date} onChange={(event) => setHolidayDraft((current) => ({ ...current, date: event.target.value }))} className="mt-1 h-8 w-full rounded-[6px] border border-[#e3ddd5] px-2 text-[10px] font-normal" /></label><label className="text-[9px] font-semibold">Holiday name<input value={holidayDraft.name} onChange={(event) => setHolidayDraft((current) => ({ ...current, name: event.target.value }))} placeholder="e.g. Annual maintenance" className="mt-1 h-8 w-full rounded-[6px] border border-[#e3ddd5] px-2 text-[10px] font-normal" /></label><button type="button" disabled={!holidayDraft.date || !holidayDraft.name.trim()} onClick={() => { setBranchHolidays((current) => [...current, { date: holidayDraft.date, name: holidayDraft.name.trim() }]); setHolidayDraft({ date: "", name: "" }); }} className="mt-4 h-8 rounded-[6px] border border-[#e3ddd5] px-3 text-[9px] font-semibold disabled:opacity-40 max-[540px]:mt-0">Add holiday</button></div>
                    <div className="mt-3 divide-y divide-[#eee9e2]">{branchHolidays.map((holiday, index) => <div key={`${holiday.date || holiday.day}-${index}`} className="flex items-center justify-between gap-3 py-2 text-[10px]"><span className="font-medium">{holiday.date || holiday.day || holiday.holidayDate} · {holiday.name || holiday.title || holiday.description}</span><button type="button" aria-label="Remove holiday" onClick={() => setBranchHolidays((current) => current.filter((_, itemIndex) => itemIndex !== index))} className="text-[15px] text-[#a33a32]">×</button></div>)}{branchHolidays.length === 0 && <p className="py-5 text-center text-[10px] text-[#827970]">No holidays configured.</p>}</div>
                  </section>
                ) : (
                  <section className="mt-3 min-h-[330px] rounded-[9px] border border-[#eae5de] bg-white p-4">
                    <h2 className="text-[13px] font-bold">{branchDetailTab}</h2>
                    <p className="mt-1 text-[10px] text-[#766e66]">{branchDetailTab} information for {branchDetailName}.</p>
                    {branchDetailTab === "Tables" && <p className="mt-5 text-[10px] text-[#514c46]">{selectedBranchRecord?.openTablesLabel || "5 of 20 tables"} currently open. Floor plan details are available from the POS.</p>}
                    {branchDetailTab === "Staff" && <p className="mt-5 text-[10px] text-[#514c46]">{selectedBranchRecord?.staffCount ?? 7} staff members assigned · {selectedBranchRecord?.staffOnShift ?? 5} currently on shift.</p>}
                    {branchDetailTab === "Sales" && <p className="mt-5 text-[10px] text-[#514c46]">Sales today: {money(selectedBranchRecord?.todaySales ?? selectedBranchRecord?.salesToday ?? 29300)} · {selectedBranchRecord?.orders ?? 29} orders.</p>}
                    {branchDetailTab === "Inventory" && <p className="mt-5 text-[10px] text-[#514c46]">{selectedBranchRecord?.lowStockCount ?? 3} low-stock items and {selectedBranchRecord?.outOfStockCount ?? 2} out of stock.</p>}
                  </section>
                )}
              </section>
            ) : activePage === "Add branch" ? (
              <section className="px-3 py-1 sm:px-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div role="status" className={`flex min-h-9 flex-1 items-center gap-2 rounded-[7px] px-3 text-[10px] ${branchForm.phone.replace(/\D/g, "").length === 10 ? "border border-[#9cccae] bg-[#e6f3eb] text-[#28734e]" : "border border-[#f2c5c1] bg-[#fce5e3] text-[#a33a32]"}`}>
                    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4 shrink-0" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m10 2.5-8 14h16l-8-14Z" /><path d="M10 7v4m0 2.5h.01" /></svg>
                    <span>{branchForm.phone.replace(/\D/g, "").length === 10 ? <><strong>Contact number looks good.</strong> Save when the branch details are ready.</> : <><strong>1 field needs attention.</strong> Fix the contact number to save this branch.</>}</span>
                  </div>
                  <span className="rounded-full bg-[#f1eee9] px-2.5 py-1 text-[8px] font-semibold text-[#625b53]">Draft · not saved</span>
                </div>

                <div className="grid grid-cols-[1.8fr_0.8fr] items-start gap-3 max-[820px]:grid-cols-1">
                  <form id="branch-details-form" onSubmit={createBranch} className="rounded-[10px] border border-[#eae5de] bg-white p-4">
                    <h2 className="mb-3 text-[13px] font-bold">Branch details</h2>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 max-[540px]:grid-cols-1">
                      <label className="block text-[9px] font-semibold">Branch name<input required value={branchForm.name} onChange={(event) => setBranchForm((current) => ({ ...current, name: event.target.value }))} placeholder="Enter branch name" className="mt-1 h-8 w-full rounded-[7px] border border-[#e3ddd5] px-2.5 text-[10px] font-normal outline-none focus:border-[#c7470a]" /></label>
                      <label className="block text-[9px] font-semibold">City<input required value={branchForm.city} onChange={(event) => setBranchForm((current) => ({ ...current, city: event.target.value }))} placeholder="City" className="mt-1 h-8 w-full rounded-[7px] border border-[#e3ddd5] px-2.5 text-[10px] font-normal outline-none focus:border-[#c7470a]" /></label>
                      <label className="col-span-2 block text-[9px] font-semibold max-[540px]:col-span-1">Address<input required value={branchForm.address} onChange={(event) => setBranchForm((current) => ({ ...current, address: event.target.value }))} placeholder="Street address and locality" className="mt-1 h-8 w-full rounded-[7px] border border-[#e3ddd5] px-2.5 text-[10px] font-normal outline-none focus:border-[#c7470a]" /></label>
                      <label className="block text-[9px] font-semibold">Contact number<input required inputMode="numeric" value={branchForm.phone} aria-invalid={branchForm.phone.replace(/\D/g, "").length !== 10} onChange={(event) => setBranchForm((current) => ({ ...current, phone: event.target.value }))} placeholder="10-digit mobile or landline" className={`mt-1 h-8 w-full rounded-[7px] border px-2.5 text-[10px] font-normal outline-none focus:border-[#c7470a] ${branchForm.phone.replace(/\D/g, "").length !== 10 ? "border-[#df867f] bg-[#fffafa]" : "border-[#e3ddd5]"}`} />
                        {branchForm.phone.replace(/\D/g, "").length !== 10 && <span className="mt-1 block text-[8px] text-[#a33a32]">⚠ Enter a 10-digit mobile or landline number.</span>}
                      </label>
                      <label className="block text-[9px] font-semibold">GSTIN <span className="font-normal text-[#827b74]">(if this branch has its own)</span><input value={branchForm.gstin} onChange={(event) => setBranchForm((current) => ({ ...current, gstin: event.target.value.toUpperCase() }))} placeholder="GSTIN" className="mt-1 h-8 w-full rounded-[7px] border border-[#e3ddd5] px-2.5 text-[10px] font-normal outline-none focus:border-[#c7470a]" /></label>
                    </div>

                    <div className="mt-3 border-t border-[#eee9e2] pt-3">
                      <h3 className="text-[12px] font-bold">Opening hours</h3>
                      <div className="mt-2 grid grid-cols-2 gap-3">
                        <label className="block text-[9px] font-semibold">Opens<input type="time" value={branchForm.opensAt} onChange={(event) => setBranchForm((current) => ({ ...current, opensAt: event.target.value }))} className="mt-1 h-8 w-full rounded-[7px] border border-[#e3ddd5] px-2.5 text-[10px] font-normal outline-none focus:border-[#c7470a]" /></label>
                        <label className="block text-[9px] font-semibold">Closes<input type="time" value={branchForm.closesAt} onChange={(event) => setBranchForm((current) => ({ ...current, closesAt: event.target.value }))} className="mt-1 h-8 w-full rounded-[7px] border border-[#e3ddd5] px-2.5 text-[10px] font-normal outline-none focus:border-[#c7470a]" /></label>
                      </div>
                      <fieldset className="mt-2.5">
                        <legend className="text-[9px] font-semibold">Working days</legend>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => {
                            const selected = branchForm.workingDays.includes(day);
                            return <button key={day} type="button" aria-pressed={selected} onClick={() => setBranchForm((current) => ({ ...current, workingDays: selected ? current.workingDays.filter((item) => item !== day) : [...current.workingDays, day] }))} className={`h-7 min-w-9 rounded-full px-2 text-[8px] font-semibold ${selected ? "bg-[#201e1b] text-white" : "border border-[#e3ddd5] bg-white text-[#514c46]"}`}>{day}</button>;
                          })}
                        </div>
                      </fieldset>
                    </div>
                    {branchFormError && <p role="alert" className="mt-2 text-[9px] text-[#a33a32]">{branchFormError}</p>}
                  </form>

                  <aside>
                    <section className="rounded-[10px] border border-[#eae5de] bg-white p-3.5">
                      <h3 className="text-[12px] font-bold">After you save</h3>
                      <p className="mt-2 text-[9px] leading-[14px] text-[#766e66]">{branchForm.name.trim() || "Your new branch"} appears in the branch selector. Finish these to start billing there:</p>
                      <ol className="mt-1.5 space-y-1 text-[9px] leading-[13px] text-[#514c46]">
                        <li>1. Add floor areas and tables</li><li>2. Assign staff and a manager</li><li>3. Connect printers or kitchen screens</li>
                      </ol>
                      <p className="mt-1.5 text-[8px] leading-3 text-[#827b74]">The menu is shared across branches. Availability is set per branch.</p>
                    </section>
                    <div className="mt-2.5 flex gap-2">
                      <button type="button" onClick={() => { setBranchFormError(""); setActivePage("Branch detail"); }} className="h-8 flex-1 rounded-[7px] border border-[#e3ddd5] bg-white text-[9px] font-semibold hover:bg-[#f8f5f1]">Cancel</button>
                      <button type="submit" form="branch-details-form" disabled={isCreatingBranch} className="h-8 flex-1 rounded-[7px] bg-[#c7470a] text-[9px] font-semibold text-white hover:bg-[#b94309] disabled:cursor-wait disabled:opacity-70">{isCreatingBranch ? "Saving…" : "Save branch"}</button>
                    </div>
                  </aside>
                </div>
              </section>
            ) : activePage === "Branches" ? (
              <section className="min-h-full px-3 py-3 sm:px-5">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter branches">
                    {["All", "Open", "Closed", "Temporarily unavailable"].map((filter) => {
                      const count = filter === "All" ? branchRecords.length : filter === "Open" ? openBranchCount : filter === "Closed" ? closedBranchCount : unavailableBranchCount;
                      return <button key={filter} type="button" role="tab" aria-selected={branchFilter === filter} onClick={() => setBranchFilter(filter)} className={`h-7 rounded-full border px-2.5 text-[9px] font-medium transition ${branchFilter === filter ? "border-[#201e1b] bg-[#201e1b] text-white" : "border-[#e3ddd5] bg-white text-[#514c46] hover:bg-[#f8f5f1]"}`}>{filter} {count}</button>;
                    })}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <label className="flex h-8 w-[190px] items-center gap-2 rounded-[7px] border border-[#e3ddd5] bg-white px-2.5 text-[#827b74] focus-within:border-[#c7470a]">
                      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-3.5 w-3.5 shrink-0" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="8.5" cy="8.5" r="5.5" /><path d="m13 13 4 4" /></svg>
                      <input value={branchSearch} onChange={(event) => setBranchSearch(event.target.value)} placeholder="Search branches" className="min-w-0 flex-1 bg-transparent text-[10px] text-[#201e1b] outline-none placeholder:text-[#827b74]" />
                    </label>
                    <button type="button" onClick={() => { setBranchFormError(""); setActivePage("Add branch"); }} className="inline-flex h-8 items-center gap-1.5 rounded-[7px] bg-[#c7470a] px-3 text-[10px] font-semibold text-white hover:bg-[#b94309]">
                      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-3.5 w-3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M10 4v12M4 10h12" /></svg>Add branch
                    </button>
                  </div>
                </div>
                {branchNotice && <p role="status" className="mt-2 text-[10px] text-[#28734e]">{branchNotice}</p>}

                {apiStatus === "loading" ? (
                  <div className="animate-pulse rounded-[10px] border border-[#eae5de] bg-[#f7f4f1] p-4">
                    <div className="mb-3 h-4 w-20 rounded-full bg-[#e7e1d8]" />
                    <div className="space-y-3">
                      {[0, 1, 2, 3, 4, 5].map((row) => (
                        <div key={row} className="flex items-center gap-3">
                          <div className="h-8 w-[24%] rounded-full bg-[#e8e2d8]" />
                          <div className="h-8 w-[18%] rounded-full bg-[#e8e2d8]" />
                          <div className="h-8 w-[22%] rounded-full bg-[#e8e2d8]" />
                          <div className="h-8 w-[16%] rounded-full bg-[#e8e2d8]" />
                          <div className="h-8 w-[12%] rounded-full bg-[#e8e2d8]" />
                        </div>
                      ))}
                    </div>
                  </div>
                ) : branchesLoadError ? (
                  <div className="flex min-h-[calc(100vh-220px)] items-center justify-center rounded-[10px] border border-[#eae5de] bg-[#f7f4f1] px-6 py-10">
                    <div className="flex flex-col items-center text-center">
                      <div className="mb-5 grid h-[68px] w-[68px] place-items-center rounded-[16px] bg-[#f8e9e7] text-[#cf6b5a]">
                        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-10 w-10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M10 4v12M4 10h12" />
                          <path d="M10 7v4m0 2.5h.01" />
                        </svg>
                      </div>

                      <h2 className="text-[28px] font-semibold leading-tight text-[#1e1b1a]">Couldn&apos;t load branches</h2>
                      <p className="mt-3 max-w-[540px] text-[15px] leading-7 text-[#6d6661]">
                        Kollector couldn&apos;t reach the server. Nothing has changed at your branches; this page just can&apos;t show them right now.
                      </p>

                      <div className="mt-6 flex gap-3">
                        <button
                          type="button"
                          onClick={refreshBranches}
                          className="h-11 rounded-[8px] bg-[#c7470a] px-6 text-[14px] font-semibold text-white shadow-sm hover:bg-[#b53f08]"
                        >
                          Retry
                        </button>
                        <button
                          type="button"
                          onClick={() => retryDashboard(true)}
                          className="h-11 rounded-[8px] border border-[#d4cec6] bg-white px-6 text-[14px] font-semibold text-[#2b2724] hover:bg-[#f7f4f1]"
                        >
                          Service status
                        </button>
                      </div>

                      <p className="mt-4 text-[12px] text-[#7a726d]">{branchSyncMessage}</p>
                    </div>
                  </div>
                ) : branchRecords.length === 0 ? (
                  <div className="flex min-h-[calc(100vh-220px)] items-center justify-center rounded-[10px] border border-[#eae5de] bg-[#f7f4f1] px-6 py-10">
                    <div className="flex flex-col items-center text-center">
                      <div className="mb-5 grid h-[64px] w-[64px] place-items-center rounded-[16px] bg-[#efede9] text-[#4d4946]">
                        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-10 w-10" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M4 10.5V7.8A1.8 1.8 0 0 1 5.8 6h12.4A1.8 1.8 0 0 1 20 7.8v2.7M7 10.5V19h10v-8.5M9 19v-5h6v5" />
                        </svg>
                      </div>

                      <h2 className="text-[28px] font-semibold leading-tight text-[#1e1b1a]">No branches yet</h2>
                      <p className="mt-3 max-w-[520px] text-[15px] leading-7 text-[#6d6661]">
                        Add your first branch to start taking orders. You&apos;ll set the address, opening hours and tax details, then tables and staff.
                      </p>

                      <div className="mt-6 flex gap-3">
                        <button
                          type="button"
                          onClick={() => setActivePage("Add branch")}
                          className="h-11 rounded-[8px] bg-[#c7470a] px-6 text-[14px] font-semibold text-white shadow-sm hover:bg-[#b53f08]"
                        >
                          Add branch
                        </button>
                        <button
                          type="button"
                          onClick={() => setActivePage("Help & support")}
                          className="h-11 rounded-[8px] border border-[#d4cec6] bg-white px-6 text-[14px] font-semibold text-[#2b2724] hover:bg-[#f7f4f1]"
                        >
                          How branches work
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="mt-3 grid grid-cols-4 gap-2.5 max-[800px]:grid-cols-2 max-[450px]:grid-cols-1">
                      {[
                        ["Branches", branchRecords.length], ["Open now", openBranchCount], ["Staff", totalStaff || "—"], ["Tables", totalTables || "—"],
                      ].map(([label, value]) => (
                        <article key={label} className="min-h-[58px] rounded-[9px] border border-[#e5dfd8] bg-white px-3 py-2.5">
                          <h2 className="text-[9px] text-[#766e66]">{label}</h2>
                          <p className="mt-0.5 text-[16px] font-bold leading-5 text-[#201e1b]">{value}</p>
                        </article>
                      ))}
                    </div>

                    <div className="mt-2.5 overflow-x-auto rounded-[9px] border border-[#e5dfd8] bg-white">
                      <table className="w-full min-w-[850px] border-collapse text-left text-[9px]">
                        <thead className="bg-[#faf8f5] text-[8px] font-semibold uppercase text-[#827b74]">
                          <tr>{["Branch", "Status", "Hours", "Today’s sales", "Orders", "Staff", "Open tables", "Actions"].map((heading) => <th key={heading} className="whitespace-nowrap px-2.5 py-2">{heading}</th>)}</tr>
                        </thead>
                        <tbody className="divide-y divide-[#f0ece7]">
                          {visibleBranches.map((branch) => {
                            const id = String(branch.id ?? branch._id ?? branch.branchId ?? branch.outletId);
                            const address = typeof branch.address === "string" ? branch.address : [branch.address?.line1, branch.address?.city || branch.city, branch.address?.state].filter(Boolean).join(", ");
                            const salesValue = branch.todaySales ?? branch.salesToday ?? branch.sales?.today;
                            const statusTone = branch.status === "Open" ? "border-[#9ccad] bg-[#e6f3eb] text-[#28734e]" : branch.status === "Closed" ? "border-[#e3ddd5] bg-[#f3f0eb] text-[#625b53]" : "border-[#e5be67] bg-[#fff4d9] text-[#805b12]";
                            return (
                              <tr key={id} className="hover:bg-[#fffdfa]">
                                <td className="px-2.5 py-2"><span className="block font-bold text-[#201e1b]">{branch.name}</span><span className="mt-0.5 block text-[8px] text-[#827b74]">{address || branch.city || "Address not added"}</span></td>
                                <td className="px-2.5 py-2"><span className={`rounded-full border px-2 py-0.5 text-[8px] font-semibold ${statusTone}`}>{branch.status}</span></td>
                                <td className="whitespace-nowrap px-2.5 py-2 text-[#514c46]">{branch.hours || branch.openingHours || "11:00–23:00 · every day"}</td>
                                <td className="px-2.5 py-2 text-right font-bold">{salesValue == null ? "—" : money(salesValue)}</td>
                                <td className="px-2.5 py-2 text-right">{branch.orders ?? branch.orderCount ?? "—"}</td>
                                <td className="px-2.5 py-2 text-right">{branch.staffCount ?? branch.staff ?? "—"}</td>
                                <td className="px-2.5 py-2 text-right">{branch.openTables ?? branch.tableCount ?? branch.tables ?? "—"}</td>
                                <td className="px-2.5 py-2"><div className="flex justify-end gap-1"><button type="button" onClick={() => openBranchDetails(branch)} className="h-6 rounded-[5px] border border-[#e3ddd5] px-2 font-semibold hover:bg-[#f6f3ee]">View</button><button type="button" onClick={() => { setBranchDetailLoadError(""); startEditingBranch(branch); }} className="h-6 rounded-[5px] border border-[#e3ddd5] px-2 font-semibold hover:bg-[#f6f3ee]">Edit</button><button type="button" onClick={() => openBranchDetails(branch)} className="h-6 rounded-[5px] border border-[#e3ddd5] px-2 font-semibold hover:bg-[#f6f3ee]">Manage</button></div></td>
                              </tr>
                            );
                          })}
                          {visibleBranches.length === 0 && <tr><td colSpan="8" className="px-3 py-8 text-center text-[10px] text-[#827b74]">No branches match this filter.</td></tr>}
                        </tbody>
                        <tfoot className="border-t border-[#eee9e2] text-[8px] text-[#827b74]"><tr><td colSpan="4" className="px-2.5 py-2">{branchRecords.length} branches · sorted by name</td><td colSpan="4" className="px-2.5 py-2 text-right">Orders = settled bills + orders in progress today</td></tr></tfoot>
                      </table>
                    </div>
                  </>
                )}
              </section>
            ) : ["Categories", "Add dish", "Dishes", "Availability", "Overview", "Kitchen stations"].includes(activePage) || activePage.startsWith("Edit dish:") || activePage.startsWith("Dish detail:") || activePage.startsWith("Category detail:") ? (
              <Categories restaurantOutletId={menuRestaurantOutletId} restaurantOutletDetails={menuRestaurantOutletDetails} onCreateBranch={() => { setBranchForm({ name: "", city: "", address: "", phone: "", gstin: "", opensAt: "11:00", closesAt: "23:00", workingDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], status: "Open" }); setBranchFormError(""); setActivePage("Add branch"); }} onRestaurantOutletCreated={(outletId) => setBranches((current) => current.map((branch) => String(branch.id ?? branch._id ?? branch.branchId ?? branch.outletId) === String(menuBranchRecord.id ?? menuBranchRecord._id ?? menuBranchRecord.branchId ?? menuBranchRecord.outletId) ? { ...branch, restaurantOutletId: outletId } : branch))} onDetailChange={(view) => setActivePage(view === "Add dish" ? "Add dish" : ["Categories", "Dishes", "Availability", "Overview", "Kitchen stations"].includes(view) ? view : typeof view === "string" && (view.startsWith("Edit dish:") || view.startsWith("Dish detail:")) ? view : view ? `Category detail: ${view.name}` : "Categories")} />
            ) : activePage === "Settings" ? (
              <HelpSupport business={business} apiStatus={apiStatus} mode="settings" />
            ) : activePage === "Help & support" ? (
              <HelpSupport business={business} apiStatus={apiStatus} mode="help" />
            ) : activePage === "Orders" || activePage === "Billing" ? (
              <StaffOperations mode={activePage} branchName={branchLabel} />
            ) : moduleCards ? (
              <section className="min-h-full px-3 py-4 sm:px-5" aria-label={`${activePage} overview`}>
                <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h2 className="text-[18px] font-bold text-[#201e1b]">{activePage} overview</h2>
                    <p className="mt-1 text-[11px] text-[#766e66]">{branchLabel} · {appliedDateRange.startDate === appliedDateRange.endDate ? appliedDateRange.startDate : `${appliedDateRange.startDate} – ${appliedDateRange.endDate}`}</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-[9px] font-semibold ${apiStatus === "synced" ? "bg-[#e6f3eb] text-[#28734e]" : apiStatus === "loading" ? "bg-[#f5f1eb] text-[#766e66]" : "bg-[#fce5e3] text-[#a33a32]"}`}>
                    {apiStatus === "synced" ? "Live data" : apiStatus === "loading" ? "Loading data" : "Data unavailable"}
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2 max-[900px]:grid-cols-2 max-[500px]:grid-cols-1">
                  {moduleCards.map((card) => (
                    <article key={card.label} className="min-h-[82px] rounded-[9px] border border-[#e5dfd8] bg-white px-3.5 py-3">
                      <p className="text-[10px] font-medium text-[#766e66]">{card.label}</p>
                      <p className="mt-1 text-[19px] font-bold leading-6 text-[#201e1b]">{card.value}</p>
                    </article>
                  ))}
                </div>

                <section className="mt-3 overflow-hidden rounded-[9px] border border-[#e5dfd8] bg-white">
                  <div className="flex items-center justify-between border-b border-[#eee9e2] px-3.5 py-3">
                    <h3 className="text-[12px] font-bold">{activePage === "Sales" ? "Top items" : activePage === "Inventory" ? "Inventory items" : activePage === "Finance" || activePage === "Billing" ? "Payment breakdown" : activePage === "Orders" ? "Recent orders" : "Sales by period"}</h3>
                    <span className="text-[9px] text-[#827b74]">{moduleRows.length} records</span>
                  </div>
                  {moduleRows.length > 0 ? (
                    <div className="divide-y divide-[#f1ede8]">
                      {moduleRows.map((row, index) => (
                        <div key={`${row.name}-${index}`} className="grid grid-cols-[minmax(0,1fr)_minmax(100px,0.7fr)_minmax(90px,0.5fr)] items-center gap-3 px-3.5 py-3 text-[10px]">
                          <span className="truncate font-semibold text-[#39332e]">{row.name}</span>
                          <span className="text-[#766e66]">{row.detail}</span>
                          <span className="text-right font-semibold text-[#201e1b]">{row.value}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="px-3.5 py-8 text-center text-[11px] text-[#766e66]">
                      {apiStatus === "error" ? "Could not load module data. Check your connection and retry from the Dashboard." : `No ${activePage.toLowerCase()} detail is available for this selection.`}
                    </p>
                  )}
                </section>
              </section>
            ) : apiStatus === "error" ? (
              <section className="flex min-h-[calc(100vh-92px)] items-center justify-center rounded-[10px] border border-[#eae5de] bg-white px-5 py-10 text-center">
                <div className="w-full max-w-[370px]">
                  <div className="mx-auto mb-3 grid h-[52px] w-[52px] place-items-center rounded-[14px] bg-[#fce5e3] text-[#a33a32]">
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-6 w-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M10 3.5 2.8 16a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3L14 3.5a2.3 2.3 0 0 0-4 0Z" />
                      <path d="m9 9 6 6m0-6-6 6" />
                    </svg>
                  </div>

                  <h2 className="text-[18px] font-bold leading-6">Couldn&apos;t load dashboard data</h2>
                  <p className="mt-2 text-[11px] leading-[17px] text-[#766e66]">Kollector couldn&apos;t reach the server, so figures are hidden rather than shown out of date. Your branches keep running: the POS bills offline and syncs when the connection is back.</p>
                  <div className="mt-3 flex flex-wrap justify-center gap-2">
                    <button type="button" onClick={() => retryDashboard()} className="h-[32px] rounded-[7px] bg-[#c7470a] px-3 text-[10px] font-semibold text-white hover:bg-[#b53f08]">Retry</button>
                    <button type="button" onClick={() => retryDashboard(true)} className="h-[32px] rounded-[7px] border border-[#e3ddd5] bg-white px-3 text-[10px] font-semibold hover:bg-[#f8f5f1]">Check service status</button>
                  </div>
                  <p aria-live="polite" className="mt-2 text-[9px] text-[#827b74]">{serviceCheck || `Last successful sync 18:10 · error ${errorCode}`}</p>
                </div>
              </section>
            ) : apiStatus === "loading" ? (
              <div aria-busy="true" aria-label="Loading dashboard" className="animate-pulse">
                <p role="status" className="mb-3 text-[9px] text-[#766e66]">Loading today&apos;s figures...</p>
                <div className="grid grid-cols-4 gap-1.5 max-[880px]:grid-cols-2 max-[430px]:grid-cols-1">
                  {Array.from({ length: 8 }, (_, index) => (
                    <div key={index} className="flex min-h-[56px] flex-col justify-center gap-1.5 rounded-[8px] border border-[#eae5de] bg-white px-2.5 py-2">
                      <span className="h-2 w-[45%] rounded-full bg-[#eee9e1]" />
                      <span className={`h-4 rounded-full bg-[#eee9e1] ${index % 2 === 0 ? "w-[65%]" : "w-[38%]"}`} />
                      <span className="h-2 w-[55%] rounded-full bg-[#f1ede7]" />
                    </div>
                  ))}
                </div>
                <div className="mt-2 grid grid-cols-[1.7fr_0.95fr] gap-1.5 max-[900px]:grid-cols-1">
                  <section className="flex min-h-[310px] flex-col rounded-[8px] border border-[#e5dfd8] bg-white p-3" aria-hidden="true">
                    <span className="h-3 w-[30%] rounded-full bg-[#eee9e1]" />
                    <div className="mt-5 flex flex-1 items-end justify-around gap-3 px-4">
                      {[30, 56, 90, 74, 42, 36, 52, 18].map((height, index) => (
                        <span key={index} className="w-6 rounded-t-[5px] bg-[#f0ece5]" style={{ height: `${height}%` }} />
                      ))}
                    </div>
                  </section>
                  <section className="min-h-[310px] rounded-[8px] border border-[#e5dfd8] bg-white p-3" aria-hidden="true">
                    {["w-[45%]", "w-[82%]", "w-[65%]", "w-[38%]", "w-[58%]", "w-[24%]"].map((width, index) => (
                      <span key={index} className={`mb-3 block h-2 rounded-full bg-[#f0ece5] ${width}`} />
                    ))}
                  </section>
                </div>
              </div>
            ) : setupIncomplete ? (
              <>
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-[16px] font-bold leading-5">Let&apos;s get {businessName} ready</h2>
                    <p className="mt-0.5 text-[10px] leading-4 text-[#766e66]">{completedSteps} of {totalSteps} steps done. Staff can start billing once the menu, tables and payment methods are in place.</p>
                  </div>
                  <span className="shrink-0 rounded-full border border-[#e5be67] bg-[#fff4d9] px-2 py-1 text-[9px] font-semibold text-[#805b12]">Setup incomplete</span>
                </div>

                <div className="grid grid-cols-[1.9fr_0.95fr] items-start gap-2.5 max-[900px]:grid-cols-1">
                  <section className="min-h-[calc(100vh-185px)] rounded-[10px] border border-[#eae5de] bg-white">
                    <div className="border-b border-[#eee9e2] px-4 py-3">
                      <div className="mb-2 flex items-center justify-between text-[11px] font-bold">
                        <h3>Setup checklist</h3>
                        <span>{completedSteps} of {totalSteps}</span>
                      </div>
                      <div className="h-[5px] overflow-hidden rounded-full bg-[#eee9e2]">
                        <div className="h-full rounded-full bg-[#278052]" style={{ width: `${Math.min(100, Math.max(0, completedSteps / totalSteps * 100))}%` }} />
                      </div>
                    </div>

                    <div className="divide-y divide-[#f0ece7]">
                      {[
                        { title: "Create business", detail: `${businessName} · ${businessType} · ${business?.gstin ? "GSTIN added" : business?.city || "Business details saved"}`, state: "done" },
                        { title: "Add branch", detail: `${business?.branchName || business?.branch?.name || "Banjara Hills"} · open 11:00–23:00, every day`, state: "done" },
                        { title: "Build menu", detail: "12 dishes in 3 categories so far · prices and kitchen stations still missing on 4", state: "progress" },
                        { title: "Set up tables", detail: "Add floor areas and tables so waiters can seat guests", state: "next" },
                        { title: "Add staff", detail: "Invite cashiers, waiters and kitchen staff, and pick their roles", state: "next" },
                        { title: "Payment methods", detail: "Turn on Cash, UPI, QR, Card and Credit", state: "next" },
                        { title: "Connect hardware", detail: "Receipt printer, plus a KOT printer or kitchen screen for each station", state: "next" },
                      ].map((item, index) => (
                        <div key={item.title} className="flex min-h-[55px] items-center gap-2.5 px-3.5 py-2">
                          <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[11px] font-bold ${item.state === "done" ? "bg-[#278052] text-white" : item.state === "progress" ? "bg-[#201e1b] text-white" : "bg-[#f0ece5] text-[#665e55]"}`}>
                            {item.state === "done" ? <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m4 10 4 4 8-8" /></svg> : index + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <h4 className="text-[10px] font-bold leading-4">{item.title}</h4>
                            <p className="text-[9px] leading-[13px] text-[#766e66]">{item.detail}</p>
                          </div>
                          {item.state === "done" ? (
                            <span className="rounded-full border border-[#9cccae] bg-[#e6f3eb] px-2 py-0.5 text-[8px] font-semibold text-[#28734e]">Done</span>
                          ) : item.state === "progress" ? (
                            <><span className="rounded-full border border-[#e5be67] bg-[#fff4d9] px-2 py-0.5 text-[8px] font-semibold text-[#805b12]">In progress</span><button type="button" className="h-7 rounded-[6px] bg-[#c7470a] px-2.5 text-[9px] font-semibold text-white hover:bg-[#b94309]">Continue</button></>
                          ) : (
                            <><span className="rounded-full bg-[#f1eee9] px-2 py-0.5 text-[8px] font-semibold text-[#625b53]">Not started</span><button type="button" className="h-7 rounded-[6px] border border-[#e5ded6] bg-white px-2.5 text-[9px] font-semibold hover:bg-[#f8f5f1]">Start</button></>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>

                  <aside className="space-y-2.5">
                    <section className="rounded-[10px] border border-[#eae5de] bg-white p-3.5">
                      <h3 className="text-[12px] font-bold">Today</h3>
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        {["Sales", "Bills", "Guests", "Open tables"].map((label) => (
                          <div key={label} className="rounded-[8px] bg-[#f6f3ee] px-2.5 py-2">
                            <p className="text-[9px] text-[#766e66]">{label}</p>
                            <p className="mt-0.5 text-[17px] font-bold leading-4 text-[#827b74]">—</p>
                          </div>
                        ))}
                      </div>
                      <p className="mt-2 text-[9px] leading-4 text-[#766e66]">Figures appear here after the first bill is settled.</p>
                    </section>
                    <section className="rounded-[10px] border border-[#eae5de] bg-white p-3.5">
                      <h3 className="text-[12px] font-bold">Need a hand?</h3>
                      <p className="mt-1.5 text-[9px] leading-[14px] text-[#766e66]">Step-by-step guides for menus, tables, staff and printers.</p>
                      <button type="button" className="mt-2.5 h-8 w-full rounded-[7px] border border-[#e5ded6] bg-white text-[9px] font-semibold hover:bg-[#f8f5f1]">Setup guides</button>
                    </section>
                  </aside>
                </div>
              </>
            ) : (
              <>
            <div className="mb-2.5 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[13px] font-bold leading-4">Good evening, {displayName}</h2>
                <p className="text-[9px] leading-3 text-[#766e66]">{branchLabel} · {appliedDateRange.startDate === appliedDateRange.endDate ? appliedDateRange.startDate : `${appliedDateRange.startDate} – ${appliedDateRange.endDate}`}</p>
              </div>
              <div className="flex gap-1.5">
                <button type="button" className="h-6 rounded-[5px] border border-[#e3ddd5] bg-white px-2 text-[9px] font-semibold">Live tables</button>
                <button type="button" className="h-6 rounded-[5px] border border-[#e3ddd5] bg-white px-2 text-[9px] font-semibold">Reports</button>
              </div>
            </div>

            <section aria-label="Today's key figures" className="grid grid-cols-4 gap-1.5 max-[880px]:grid-cols-2 max-[430px]:grid-cols-1">
              {metrics.map((item) => (
                <article key={item.label} className="min-h-[56px] rounded-[8px] border border-[#eae5de] bg-white px-2.5 py-2">
                  <h3 className="text-[9px] font-medium leading-3 text-[#726a62]">{item.label}</h3>
                  <p className="mt-0.5 text-[15px] font-bold leading-4 text-[#1e1d1b]">{item.value}</p>
                  <p className={`mt-1 text-[8px] leading-3 ${item.tone === "green" ? "text-[#278052]" : item.tone === "warning" ? "inline-flex rounded-full border border-[#ecd49a] bg-[#fff5d9] px-1.5 font-semibold text-[#805b12]" : "text-[#726a62]"}`}>{item.note}</p>
                </article>
              ))}
            </section>

            <div className="mt-2 grid grid-cols-[1.7fr_0.95fr] gap-1.5 max-[900px]:grid-cols-1">
              <section className="rounded-[8px] border border-[#eae5de] bg-white p-2.5">
                <div className="mb-2 flex items-start justify-between">
                  <div><h3 className="text-[11px] font-bold">Sales by hour</h3><p className="text-[8px] text-[#766e66]">{branchLabel} · {appliedDateRange.startDate === appliedDateRange.endDate ? appliedDateRange.startDate : `${appliedDateRange.startDate} – ${appliedDateRange.endDate}`}</p></div>
                  <button type="button" className="h-5 rounded-[5px] border border-[#e3ddd5] px-1.5 text-[8px] font-medium">Sales report</button>
                </div>
                <div className="relative flex h-[120px] items-end justify-around border-b border-[#eee9e2] px-5 pb-4 pt-2">
                  <div className="pointer-events-none absolute inset-x-5 top-[20%] border-t border-dashed border-[#ede8e1]" />
                  <div className="pointer-events-none absolute inset-x-5 top-[48%] border-t border-dashed border-[#ede8e1]" />
                  <div className="pointer-events-none absolute inset-x-5 top-[76%] border-t border-dashed border-[#ede8e1]" />
                  {hourlySales.map((item, index) => {
                    const amount = amountOf(item);
                    const hour = item.hour ?? item.label ?? item.time ?? index;
                    return <div key={hour} className="relative z-10 flex h-full w-5 flex-col items-center justify-end gap-1">
                      <span className="w-3 rounded-t-[2px] bg-[#2c78d5]" title={money(amount)} style={{ height: `${Math.max(3, (amount / maxHourlySales) * 100)}%` }} />
                      <span className="absolute -bottom-3 text-[7px] text-[#827b74]">{hour}</span>
                    </div>
                  })}
                  {hourlySales.length === 0 && <span className="absolute inset-0 grid place-items-center text-[9px] text-[#827b74]">Hourly sales data is unavailable.</span>}
                  <span className="absolute left-1 top-[14%] text-[7px] text-[#827b74]">₹12k</span>
                  <span className="absolute left-1 top-[43%] text-[7px] text-[#827b74]">₹6k</span>
                  <span className="absolute left-1 top-[72%] text-[7px] text-[#827b74]">₹2k</span>
                </div>
                <div className="mt-5 grid grid-cols-[48px_1fr_78px] items-center gap-x-2 gap-y-1 text-[8px]">
                  <p className="col-span-3 mb-0.5 font-medium text-[#726a62]">By order type</p>
                  {orderTypeSales.map((item, index) => {
                    const amount = amountOf(item);
                    const share = totalOrderTypeAmount ? Math.round((amount / totalOrderTypeAmount) * 100) : 0;
                    return <Fragment key={item.type || item.name || index}><span>{item.type || item.name || item.label || "Other"}</span><span className="h-[5px] rounded-full bg-[#2c78d5]" style={{ width: `${share}%` }} /><span className="text-right font-medium">{money(amount)} · {share}%</span></Fragment>;
                  })}
                  {orderTypeSales.length === 0 && <span className="col-span-3 text-[#827b74]">Order type data is unavailable.</span>}
                </div>
              </section>

              <section className="flex flex-col rounded-[8px] border border-[#eae5de] bg-white p-2.5">
                <div className="flex items-center justify-between"><h3 className="text-[11px] font-bold">Payment breakdown</h3><button type="button" className="text-[8px] font-semibold underline">Details</button></div>
                <p className="mt-1 text-[8px] text-[#766e66]">Share of today&apos;s {money(sales)}</p>
                <div className="mt-2 space-y-2.5">
                  {paymentBreakdown.map((payment, index) => {
                    const amount = amountOf(payment);
                    const share = totalPaymentAmount ? Math.round((amount / totalPaymentAmount) * 100) : 0;
                    const label = payment.method || payment.type || payment.name || payment.label || "Other";
                    return <div key={label || index}>
                      <div className="flex justify-between text-[8px]"><span>{label}</span><span className="font-medium">{money(amount)} · {share}%</span></div>
                      <div className="mt-1 h-[4px] rounded-full bg-[#eef0f2]"><div className="h-full rounded-full bg-[#2c78d5]" style={{ width: `${share}%` }} /></div>
                    </div>
                  })}
                  {paymentBreakdown.length === 0 && <p className="text-[8px] text-[#827b74]">Payment breakdown is unavailable.</p>}
                </div>
                <div className="mt-auto flex justify-between border-t border-[#f0ece7] pt-2 text-[8px] text-[#766e66]"><span>Credit outstanding (all time)</span><span className="font-bold text-[#201e1b]">₹3,450</span></div>
              </section>
            </div>

            <div className="mt-2 grid grid-cols-3 gap-1.5 max-[900px]:grid-cols-1">
              <section className="rounded-[8px] border border-[#eae5de] bg-white p-2.5">
                <div className="mb-2 flex items-center justify-between"><h3 className="text-[11px] font-bold">Operations now</h3><span className="inline-flex items-center gap-1 rounded-full bg-[#e5f3eb] px-1.5 py-0.5 text-[7px] font-semibold text-[#28734e]"><span className="h-1 w-1 rounded-full bg-[#339568]" />{apiStatus === "synced" ? "Live" : "Unavailable"}</span></div>
                <div className="grid grid-cols-2 gap-1">
                  {[["Open tables", data.openTables ?? data.open_tables], ["Orders in kitchen", data.ordersInKitchen ?? data.orders_in_kitchen], ["Ready to serve", data.readyToServe ?? data.ready_to_serve], ["Delayed KOTs", data.delayedKots ?? data.delayed_kots], ["Takeaway orders", data.takeawayOrders ?? data.takeaway_orders], ["Delivery orders", data.deliveryOrders ?? data.delivery_orders]].map(([label, value]) => (
                    <div key={label} className="rounded-[6px] bg-[#f6f3ee] px-2 py-1.5"><p className="text-[7px] text-[#766e66]">{label}</p><p className="text-[12px] font-bold leading-4">{value ?? "—"}</p></div>
                  ))}
                </div>
                <p className="mt-2 text-[7px] leading-3 text-[#827b74]">Read-only. Staff manage tables and orders on the POS.</p>
              </section>

              <section className="rounded-[8px] border border-[#eae5de] bg-white p-2.5">
                <div className="mb-2 flex items-center justify-between"><h3 className="text-[11px] font-bold">Top dishes today</h3><button type="button" className="text-[8px] font-semibold underline">All dishes</button></div>
                <div className="grid grid-cols-[1fr_26px_45px_28px] gap-x-1 border-b border-[#eee9e2] pb-1 text-[7px] font-medium text-[#827b74]"><span>DISH</span><span className="text-right">QTY</span><span className="text-right">REVENUE</span><span className="text-right">TREND</span></div>
                <div className="divide-y divide-[#f1ede8]">
                  {topDishes.map((dish, index) => (
                    <div key={dish.name} className="grid grid-cols-[1fr_26px_45px_28px] items-center gap-x-1 py-1.5 text-[8px]"><span className="truncate"><span className="mr-1 text-[#827b74]">{index + 1}</span>{dish.name}</span><span className="text-right text-[#5e574f]">{dish.quantity}</span><span className="text-right">{dish.revenue == null ? "—" : money(dish.revenue)}</span><span className="text-right font-medium text-[#827b74]">{dish.trend}</span></div>
                  ))}
                  {topDishes.length === 0 && <p className="py-2 text-[8px] text-[#827b74]">Top dishes are unavailable.</p>}
                </div>
                <p className="mt-1 text-[7px] text-[#827b74]">Trend compares with last Thursday.</p>
              </section>

              <section className="rounded-[8px] border border-[#eae5de] bg-white p-2.5">
                <div className="mb-2 flex items-center justify-between"><h3 className="text-[11px] font-bold">Alerts</h3><button type="button" className="text-[8px] font-semibold underline">View all</button></div>
                <div className="divide-y divide-[#f1ede8]">
                  {dashboardAlerts.map((alert, index) => (
                    <article key={alert.id ?? alert.title ?? index} className="py-1.5 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2"><span className="rounded-full bg-[#fff3d4] px-1.5 py-0.5 text-[7px] font-semibold text-[#805b12]">{alert.type || alert.severity || "Alert"}</span><span className="text-[7px] text-[#827b74]">{selectedBranch?.name || business?.branchName || "All branches"}</span></div>
                      <p className="mt-1 text-[8px] font-semibold leading-3">{alert.title || alert.message || alert.name || "Alert"}</p>
                      <p className="text-[7px] leading-3 text-[#827b74]">{alert.detail || alert.description || alert.createdAt || ""}</p>
                    </article>
                  ))}
                  {dashboardAlerts.length === 0 && <p className="py-2 text-[8px] text-[#827b74]">No alerts available.</p>}
                </div>
              </section>
            </div>
              </>
            )}
          </div>
          <footer className="dashboard-ad-strip flex min-h-[64px] shrink-0 items-center border-t border-[#e6d9cd] bg-[#fffaf5] px-4 py-4 sm:px-6" aria-label="Business announcements">
            <div className="dashboard-ad-window overflow-hidden">
              <div className="dashboard-ad-track flex w-max items-center gap-12 whitespace-nowrap text-[14px] font-medium text-[#39332e]">
                <div className="flex items-center gap-12" aria-label="Kollector: Sales, stock, staff, and branches together in one workspace. Keep your daily business activity organized from one dashboard.">
                  <span><strong className="text-[15px] text-[#b54412]">Kollector</strong> · Sales, stock, staff, and branches together in one workspace</span>
                  <span aria-hidden="true" className="text-[13px] text-[#c7470a]">◆</span>
                  <span>Keep daily business activity organized from one dashboard</span>
                  <span aria-hidden="true" className="text-[13px] text-[#c7470a]">◆</span>
                  <span>One place to manage every branch</span>
                </div>
                <div className="flex items-center gap-12" aria-hidden="true">
                  <span><strong className="text-[15px] text-[#b54412]">Kollector</strong> · Sales, stock, staff, and branches together in one workspace</span>
                  <span className="text-[13px] text-[#c7470a]">◆</span>
                  <span>Keep daily business activity organized from one dashboard</span>
                  <span className="text-[13px] text-[#c7470a]">◆</span>
                  <span>One place to manage every branch</span>
                </div>
              </div>
            </div>
          </footer>
        </div>
      </div>
      {staffDialog !== null && (
        <div className="fixed inset-0 z-[70] bg-[#171817]/40" onMouseDown={(event) => event.target === event.currentTarget && setStaffDialog(null)}>
          <section role="dialog" aria-modal="true" aria-labelledby="staff-dialog-title" className="absolute inset-y-0 right-0 flex w-full max-w-[410px] flex-col border-l border-[#e5dfd8] bg-white shadow-[-12px_0_32px_rgba(30,27,24,0.12)]">
            <form onSubmit={saveStaff} className="flex min-h-0 flex-1 flex-col">
              <header className="flex min-h-[68px] items-center justify-between border-b border-[#eee9e2] px-5"><div><h2 id="staff-dialog-title" className="text-[17px] font-bold">{staffDialog === "new" ? "Add staff member" : `Edit ${staffDraft.name || "staff member"}`}</h2><p className="mt-0.5 text-[10px] text-[#827970]">Staff access for {businessName}</p></div><button type="button" aria-label="Close" onClick={() => setStaffDialog(null)} className="grid h-9 w-9 place-items-center rounded-[7px] border border-[#e5dfd8] text-[17px] text-[#514c46] hover:bg-[#f8f5f1]">×</button></header>
              <div className="flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
                <label className="block text-[10px] font-semibold">Full name<input name="staff-name" required maxLength={100} value={staffDraft.name} onChange={(event) => setStaffDraft((current) => ({ ...current, name: event.target.value }))} autoComplete="name" className="mt-1.5 h-9 w-full rounded-[7px] border border-[#d8d2cd] px-2.5 text-[11px] font-normal outline-none focus:border-[#c7470a]" /></label>
                <label className="block text-[10px] font-semibold">Email<input name="staff-email" required type="email" value={staffDraft.email} onChange={(event) => setStaffDraft((current) => ({ ...current, email: event.target.value }))} autoComplete="email" className="mt-1.5 h-9 w-full rounded-[7px] border border-[#d8d2cd] px-2.5 text-[11px] font-normal outline-none focus:border-[#c7470a]" /></label>
                <label className="block text-[10px] font-semibold">Mobile number<input name="staff-phone" required type="tel" maxLength={20} value={staffDraft.phone} onChange={(event) => setStaffDraft((current) => ({ ...current, phone: event.target.value }))} autoComplete="tel" className="mt-1.5 h-9 w-full rounded-[7px] border border-[#d8d2cd] px-2.5 text-[11px] font-normal outline-none focus:border-[#c7470a]" /></label>
                <label className="block text-[10px] font-semibold">Role ID<input name="staff-role-id" required value={staffDraft.roleId} onChange={(event) => setStaffDraft((current) => ({ ...current, roleId: event.target.value }))} list="known-staff-role-ids" placeholder="Role UUID from your staff roles" className="mt-1.5 h-9 w-full rounded-[7px] border border-[#d8d2cd] px-2.5 text-[11px] font-normal outline-none focus:border-[#c7470a]" /><datalist id="known-staff-role-ids">{[...new Map(staffRecords.filter((person) => person.roleId).map((person) => [person.roleId, person.role])).entries()].map(([roleId, role]) => <option key={roleId} value={roleId}>{role}</option>)}</datalist></label>
                <label className="block text-[10px] font-semibold">Designation<input name="staff-designation" required maxLength={80} value={staffDraft.designation} onChange={(event) => setStaffDraft((current) => ({ ...current, designation: event.target.value }))} placeholder="e.g. Waiter" className="mt-1.5 h-9 w-full rounded-[7px] border border-[#d8d2cd] px-2.5 text-[11px] font-normal outline-none focus:border-[#c7470a]" /></label>
                <fieldset className="space-y-2"><legend className="text-[10px] font-semibold">Branch access</legend>{branches.map((branch) => {
                  const branchId = String(branch.id ?? branch._id ?? branch.branchId ?? "");
                  if (!branchId) return null;
                  const checked = staffDraft.branchIds.includes(branchId);
                  return <label key={branchId} className="flex items-center gap-2 text-[10px] font-medium"><input type="checkbox" name="staff-branch" value={branchId} checked={checked} onChange={(event) => setStaffDraft((current) => ({ ...current, branchIds: event.target.checked ? [...new Set([...current.branchIds, branchId])] : current.branchIds.filter((id) => id !== branchId) }))} className="h-4 w-4 accent-[#079b78]" />{branch.name || branch.branchName || "Branch"}</label>;
                })}{branches.length === 0 && <p className="text-[9px] text-[#827970]">No branch IDs are available. Refresh branches before inviting staff.</p>}</fieldset>
                {staffDialog === "new" && <p className="rounded-[7px] bg-[#f4f7f9] px-3 py-2 text-[9px] leading-4 text-[#526271]">An invitation will be requested for this email. Any temporary passcode or invite link returned by the server will be shown once after creation.</p>}
                {staffActionError && <p role="alert" className="text-[10px] text-[#a33a32]">{staffActionError}</p>}
              </div>
              <footer className="flex min-h-[62px] items-center justify-between border-t border-[#eee9e2] px-5"><span className="rounded-full bg-[#f1eee9] px-2.5 py-1 text-[9px] font-semibold">{staffDialog === "new" ? "New staff" : "Editing staff"}</span><div className="flex gap-2"><button type="button" onClick={() => setStaffDialog(null)} className="h-9 rounded-[7px] border border-[#d8d2cd] px-4 text-[10px] font-semibold hover:bg-[#f8f5f1]">Cancel</button><button type="submit" disabled={isSavingStaff} className="h-9 rounded-[7px] bg-[#c7470a] px-4 text-[10px] font-semibold text-white hover:bg-[#b53f08] disabled:opacity-60">{isSavingStaff ? "Saving…" : staffDialog === "new" ? "Add staff" : "Save changes"}</button></div></footer>
            </form>
          </section>
        </div>
      )}

      {staffInviteResult && (
        <div className="fixed inset-0 z-[90] grid place-items-center bg-[#102a43]/45 p-4" onMouseDown={(event) => event.target === event.currentTarget && setStaffInviteResult(null)}>
          <section role="dialog" aria-modal="true" aria-labelledby="staff-invite-result-title" className="w-full max-w-[420px] rounded-[10px] border border-[#dce4e9] bg-white p-5 shadow-[0_18px_48px_rgba(16,42,67,0.2)]">
            <div className="flex items-start justify-between gap-3">
              <div><p className="text-[9px] font-semibold uppercase text-[#067f64]">Staff invitation</p><h2 id="staff-invite-result-title" className="mt-1 text-[16px] font-bold text-[#17212b]">{staffInviteResult.sent === false ? "Staff member created" : "Invitation requested"}</h2></div>
              <button type="button" aria-label="Close invitation details" onClick={() => setStaffInviteResult(null)} className="grid h-8 w-8 place-items-center rounded-[6px] border border-[#dce4e9]">×</button>
            </div>
            <p className="mt-3 text-[11px] leading-5 text-[#526271]">{staffInviteResult.sent === false ? `${staffInviteResult.name} was added, but the backend reports that the invitation email was not sent.` : `The backend received a request to invite ${staffInviteResult.name} at ${staffInviteResult.email}.`}</p>
            {staffInviteResult.invitationUrl && <a href={staffInviteResult.invitationUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex h-9 items-center rounded-[6px] bg-[#079b78] px-3 text-[10px] font-semibold text-white hover:bg-[#067f64]">Open invitation link</a>}
            {staffInviteResult.passcode && <div className="mt-4 rounded-[8px] border border-[#e5be67] bg-[#fff9ea] p-3"><p className="text-[10px] font-semibold text-[#624a1d]">Temporary passcode</p><p className="mt-1 select-all font-mono text-[14px] font-bold tracking-wide text-[#17212b]">{staffInviteResult.passcode}</p><p className="mt-1 text-[9px] leading-4 text-[#765f33]">Share it only with this staff member through a trusted channel. It is shown here once and is not stored in the staff list.</p></div>}
            {!staffInviteResult.invitationUrl && !staffInviteResult.passcode && staffInviteResult.sent !== false && <p className="mt-3 rounded-[7px] bg-[#f4f7f9] px-3 py-2 text-[10px] leading-4 text-[#526271]">No passcode or invitation URL was included in the response. Check the recipient’s email and confirm the backend mail configuration.</p>}
            <div className="mt-5 flex justify-end"><button type="button" onClick={() => setStaffInviteResult(null)} className="h-9 rounded-[6px] border border-[#dce4e9] px-4 text-[10px] font-semibold text-[#17212b] hover:bg-[#f4f7f9]">Done</button></div>
          </section>
        </div>
      )}

      {staffDeactivateCheck && (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-[#171817]/40 p-4" onMouseDown={(event) => event.target === event.currentTarget && setStaffDeactivateCheck(null)}>
          <section role="alertdialog" aria-modal="true" aria-labelledby="staff-deactivate-title" className="w-full max-w-[400px] rounded-[11px] border border-[#e5dfd8] bg-white p-5 shadow-[0_18px_48px_rgba(25,22,18,0.24)]">
            <h2 id="staff-deactivate-title" className="text-[16px] font-bold">Deactivate {staffDeactivateCheck.person.name}?</h2>
            <p className="mt-2 text-[10px] leading-[17px] text-[#625b53]">{staffDeactivateCheck.check.message || staffDeactivateCheck.check.reason || (staffDeactivateCheck.allowed ? "This staff member will lose access. Existing records will be retained." : "This staff member cannot be deactivated yet.")}</p>
            {staffDeactivateCheck.allowed === false && <p role="alert" className="mt-3 rounded-[7px] bg-[#fff2d7] px-3 py-2 text-[10px] text-[#805b12]">Resolve the listed assignments before deactivating this staff member.</p>}
            <div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setStaffDeactivateCheck(null)} className="h-9 rounded-[7px] border border-[#e5dfd8] px-3.5 text-[10px] font-semibold hover:bg-[#f8f5f1]">Cancel</button><button type="button" disabled={staffDeactivateCheck.allowed === false} onClick={confirmStaffDeactivation} className="h-9 rounded-[7px] bg-[#b9271f] px-3.5 text-[10px] font-semibold text-white hover:bg-[#a9211a] disabled:cursor-not-allowed disabled:opacity-50">Deactivate staff</button></div>
          </section>
        </div>
      )}

      {floorAreaDialog !== null && (
        <div className="fixed inset-0 z-50 bg-[#171817]/40" onMouseDown={(event) => event.target === event.currentTarget && setFloorAreaDialog(null)}>
          <section role="dialog" aria-modal="true" aria-labelledby="floor-area-title" className="absolute inset-y-0 right-0 flex w-full max-w-[410px] flex-col border-l border-[#e5dfd8] bg-white shadow-[-12px_0_32px_rgba(30,27,24,0.12)]">
            <form onSubmit={saveFloorArea} className="flex min-h-0 flex-1 flex-col">
              <header className="flex min-h-[68px] items-center justify-between border-b border-[#eee9e2] px-5">
                <div><h2 id="floor-area-title" className="text-[17px] font-bold leading-5">{floorAreaDialog !== "new" ? "Edit floor area" : "Add floor area"}</h2><p className="mt-0.5 text-[10px] text-[#827970]">{floorBranch}</p></div>
                <button type="button" aria-label="Close" onClick={() => setFloorAreaDialog(null)} className="grid h-9 w-9 place-items-center rounded-[7px] border border-[#e5dfd8] text-[17px] text-[#514c46] hover:bg-[#f8f5f1]">×</button>
              </header>
              <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
                {floorAreasLoadError && <p role="alert" className="rounded-[7px] border border-[#f2c5c1] bg-[#fff7f6] px-3 py-2 text-[10px] leading-4 text-[#a33a32]">{floorAreasLoadError}</p>}
                <label className="block text-[10px] font-semibold">Area name<input required maxLength={50} value={floorAreaDraft.name} onChange={(event) => setFloorAreaDraft((current) => ({ ...current, name: event.target.value }))} placeholder="e.g. Private dining" className="mt-1.5 h-9 w-full rounded-[7px] border border-[#d8d2cd] px-2.5 text-[11px] font-normal outline-none focus:border-[#c7470a]" /></label>
                {floorAreaDialog !== "new" ? (
                  <>
                    <label className="block text-[10px] font-semibold">Show on the POS after<select value={floorAreaDraft.showAfter} onChange={(event) => setFloorAreaDraft((current) => ({ ...current, showAfter: event.target.value }))} className="mt-1.5 h-9 w-full rounded-[7px] border border-[#d8d2cd] bg-white px-2.5 text-[11px] font-normal outline-none focus:border-[#c7470a]"><option value="">— First —</option>{floorAreas.filter((area) => area !== floorAreaDialog).map((area) => <option key={area.name} value={area.name}>{area.name}</option>)}</select></label>
                    <div className="flex items-center justify-between border-t border-[#eee9e2] pt-3"><div><p className="text-[11px] font-semibold">Active</p><p className="text-[9px] text-[#827970]">Turn off to stop seating guests here, for example in the rain</p></div><button type="button" role="switch" aria-checked={floorAreaDraft.isActive} aria-label="Active" onClick={() => setFloorAreaDraft((current) => ({ ...current, isActive: !current.isActive }))} className={`relative h-5 w-9 rounded-full transition-colors ${floorAreaDraft.isActive ? "bg-[#28734e]" : "bg-[#d8d2c8]"}`}><span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${floorAreaDraft.isActive ? "translate-x-[18px]" : "translate-x-0.5"}`} /></button></div>
                    {!floorAreaDraft.isActive && floorAreaDialog.openNow > 0 && <div role="status" className="flex gap-2 rounded-[8px] bg-[#fff2d7] px-3 py-2.5 text-[10px] leading-[16px] text-[#805b12]"><svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="mt-0.5 h-4 w-4 shrink-0" stroke="currentColor" strokeWidth="1.6"><path d="m10 2.5-8 14h16l-8-14Z"/><path d="M10 7v4m0 2.5h.01"/></svg><span>T{floorAreaDialog.occupiedTable || floorAreaDialog.start + floorAreaDialog.openNow - 1} is occupied. If you turn the area off, T{floorAreaDialog.occupiedTable || floorAreaDialog.start + floorAreaDialog.openNow - 1} stays open until its bill is paid.</span></div>}
                    <section className="mt-auto rounded-[9px] border border-[#f2c4c0] p-3" aria-label="Delete floor area"><h3 className="text-[11px] font-bold text-[#a33a32]">Delete area</h3><p className="mt-1 text-[10px] leading-[17px] text-[#766e66]">{floorAreaDialog.tables > 0 ? `Only possible when the area has no tables. Move or remove its ${floorAreaDialog.tables} tables first.` : "Permanently removes this floor area."}</p><button type="button" disabled={floorAreaDialog.tables > 0} onClick={deleteFloorArea} className="mt-2 h-8 rounded-[6px] border border-[#e3ddd5] px-2.5 text-[10px] font-semibold text-[#a33a32] hover:bg-[#fff7f6] disabled:cursor-not-allowed disabled:opacity-50">Delete {floorAreaDialog.name}</button></section>
                  </>
                ) : (
                  <>
                    <fieldset>
                      <legend className="text-[10px] font-semibold">Create tables now <span className="font-normal text-[#827970]">(you can add more later)</span></legend>
                      <div className="mt-2 grid grid-cols-3 gap-2">
                        <label className="block text-[9px] font-semibold">First number<input required value={floorAreaDraft.firstNumber} onChange={(event) => setFloorAreaDraft((current) => ({ ...current, firstNumber: event.target.value }))} placeholder="T21" className="mt-1.5 h-9 w-full rounded-[7px] border border-[#d8d2cd] px-2.5 text-[11px] font-normal outline-none focus:border-[#c7470a]" /></label>
                        <label className="block text-[9px] font-semibold">How many<input required min="1" type="number" value={floorAreaDraft.howMany} onChange={(event) => setFloorAreaDraft((current) => ({ ...current, howMany: event.target.value }))} className="mt-1.5 h-9 w-full rounded-[7px] border border-[#d8d2cd] px-2.5 text-[11px] font-normal outline-none focus:border-[#c7470a]" /></label>
                        <label className="block text-[9px] font-semibold">Seats each<input required min="1" type="number" value={floorAreaDraft.seatsEach} onChange={(event) => setFloorAreaDraft((current) => ({ ...current, seatsEach: event.target.value }))} className="mt-1.5 h-9 w-full rounded-[7px] border border-[#d8d2cd] px-2.5 text-[11px] font-normal outline-none focus:border-[#c7470a]" /></label>
                      </div>
                      <p className="mt-2 rounded-[7px] bg-[#f5f1eb] px-2.5 py-2 text-[9px] leading-4 text-[#625b53]">Creates {floorAreaDraft.firstNumber || "T1"}{Number(floorAreaDraft.howMany) > 1 ? ` and T${(Number(String(floorAreaDraft.firstNumber).replace(/\D/g, "")) || 1) + Number(floorAreaDraft.howMany) - 1}` : ""} with {floorAreaDraft.seatsEach || 0} seats each.</p>
                    </fieldset>
                    <div className="flex items-center justify-between border-t border-[#eee9e2] pt-3"><div><p className="text-[11px] font-semibold">Active</p><p className="text-[9px] text-[#827970]">Shows on the POS floor plan straight away</p></div><button type="button" role="switch" aria-checked={floorAreaDraft.isActive} aria-label="Active" onClick={() => setFloorAreaDraft((current) => ({ ...current, isActive: !current.isActive }))} className={`relative h-5 w-9 rounded-full transition-colors ${floorAreaDraft.isActive ? "bg-[#28734e]" : "bg-[#d8d2c8]"}`}><span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${floorAreaDraft.isActive ? "translate-x-[18px]" : "translate-x-0.5"}`} /></button></div>
                  </>
                )}
              </div>
              <footer className="flex min-h-[62px] items-center justify-between border-t border-[#eee9e2] px-5"><span className={`rounded-full px-2.5 py-1 text-[9px] font-semibold ${floorAreaDialog !== "new" ? "bg-[#fff1d7] text-[#805b12]" : "bg-[#f1eee9] text-[#625b53]"}`}>{floorAreaDialog !== "new" ? "Editing · unsaved changes" : floorAreaDraft.isActive ? "Active" : "Draft"}</span><div className="flex gap-2"><button type="button" onClick={() => setFloorAreaDialog(null)} className="h-9 rounded-[7px] border border-[#d8d2cd] px-4 text-[10px] font-semibold hover:bg-[#f8f5f1]">Cancel</button><button type="submit" disabled={isSavingFloorArea} className="h-9 rounded-[7px] bg-[#c7470a] px-4 text-[10px] font-semibold text-white hover:bg-[#b53f08] disabled:cursor-wait disabled:opacity-60">{isSavingFloorArea ? "Saving…" : floorAreaDialog !== "new" ? "Save changes" : "Add area"}</button></div></footer>
            </form>
          </section>
        </div>
      )}

      {tableDialog !== null && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-[#171817]/40 p-4" onMouseDown={(event) => event.target === event.currentTarget && setTableDialog(null)}>
          <form onSubmit={saveTable} className="w-full max-w-[390px] rounded-[10px] border border-[#e5dfd8] bg-white p-5 shadow-[0_18px_50px_rgba(30,27,24,0.22)]">
            <div className="flex items-start justify-between gap-4"><div><p className="text-[10px] font-semibold uppercase text-[#827970]">{floorBranch}</p><h2 className="mt-1 text-[17px] font-bold">{tableDialog === "new" ? "Add table" : `Table ${tableDraft.number}`}</h2></div><button type="button" aria-label="Close" onClick={() => setTableDialog(null)} className="grid h-8 w-8 place-items-center rounded-[6px] text-[18px] text-[#766e66] hover:bg-[#f4f1eb]">×</button></div>
            <label className="mt-5 block text-[10px] font-semibold">Table number<input required value={tableDraft.number} onChange={(event) => setTableDraft((current) => ({ ...current, number: event.target.value }))} placeholder="e.g. T21" className="mt-1.5 h-9 w-full rounded-[7px] border border-[#d8d2cd] px-2.5 text-[11px] font-normal outline-none focus:border-[#c7470a]" /></label>
            <label className="mt-3 block text-[10px] font-semibold">Floor area<select required value={tableDraft.floorAreaId} onChange={(event) => setTableDraft((current) => ({ ...current, floorAreaId: event.target.value }))} className="mt-1.5 h-9 w-full rounded-[7px] border border-[#d8d2cd] bg-white px-2.5 text-[11px] font-normal outline-none focus:border-[#c7470a]"><option value="">Choose a floor area</option>{floorAreas.map((area) => <option key={area.id ?? area._id ?? area.floorAreaId ?? area.name} value={area.id ?? area._id ?? area.floorAreaId ?? ""}>{area.name}</option>)}</select></label>
            <div className="mt-3 grid grid-cols-2 gap-2.5"><label className="block text-[10px] font-semibold">Seats<input required min="1" type="number" value={tableDraft.seats} onChange={(event) => setTableDraft((current) => ({ ...current, seats: event.target.value }))} className="mt-1.5 h-9 w-full rounded-[7px] border border-[#d8d2cd] px-2.5 text-[11px] font-normal outline-none focus:border-[#c7470a]" /></label><label className="block text-[10px] font-semibold">Status<select value={tableDraft.status} onChange={(event) => setTableDraft((current) => ({ ...current, status: event.target.value }))} className="mt-1.5 h-9 w-full rounded-[7px] border border-[#d8d2cd] bg-white px-2.5 text-[11px] font-normal outline-none focus:border-[#c7470a]"><option>Available</option><option>Occupied</option><option>Reserved</option><option>Needs attention</option></select></label></div>
            {tableActionError && <p role="alert" className="mt-3 text-[10px] text-[#a33a32]">{tableActionError}</p>}
            <div className="mt-5 flex justify-between gap-2"><div>{tableDialog !== "new" && <button type="button" onClick={deleteTable} className="h-9 rounded-[7px] border border-[#f2c4c0] px-3 text-[10px] font-semibold text-[#a33a32] hover:bg-[#fff7f6]">Delete table</button>}</div><div className="flex gap-2"><button type="button" onClick={() => setTableDialog(null)} className="h-9 rounded-[7px] border border-[#d8d2cd] px-4 text-[10px] font-semibold hover:bg-[#f8f5f1]">Cancel</button><button type="submit" className="h-9 rounded-[7px] bg-[#c7470a] px-4 text-[10px] font-semibold text-white hover:bg-[#b53f08]">{tableDialog === "new" ? "Add table" : "Save table"}</button></div></div>
          </form>
        </div>
      )}

      {statusConfirmBranchId && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 px-4 py-6" onMouseDown={(event) => event.target === event.currentTarget && !isSavingBranchStatus && setStatusConfirmBranchId(null)}>
          <section role="dialog" aria-modal="true" aria-labelledby="pause-branch-title" className="w-full max-w-[400px] rounded-[11px] border border-[#e8e2da] bg-white p-4.5 shadow-[0_18px_48px_rgba(25,22,18,0.24)]">
            <div className="flex items-start justify-between gap-3">
              <h2 id="pause-branch-title" className="text-[14px] font-bold leading-5">Pause new orders at {statusConfirmName}?</h2>
              <button type="button" disabled={isSavingBranchStatus} aria-label="Close confirmation" onClick={() => setStatusConfirmBranchId(null)} className="grid h-7 w-7 shrink-0 place-items-center rounded-[6px] border border-[#e3ddd5] text-[#514c46] hover:bg-[#f6f3ee] disabled:opacity-50">×</button>
            </div>
            <p className="mt-2 text-[10px] leading-[16px] text-[#514c46]">The branch shows as <span className="rounded-full border border-[#e5be67] bg-[#fff4d9] px-1.5 py-0.5 text-[8px] font-semibold text-[#805b12]">Temporarily unavailable</span> everywhere. Staff can still serve and bill the {statusConfirmBranch?.openTables ?? statusConfirmBranch?.tablesOpen ?? 2} open tables and {statusConfirmBranch?.ordersNow ?? statusConfirmBranch?.activeOrders ?? 3} active orders.</p>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <label className="block text-[9px] font-semibold">Reason
                <select value={pauseReason} onChange={(event) => setPauseReason(event.target.value)} className="mt-1 h-8 w-full rounded-[7px] border border-[#e3ddd5] bg-white px-2 text-[9px] font-normal outline-none focus:border-[#c7470a]">
                  {["Kitchen maintenance", "Staff shortage", "Power outage", "Private event", "Other"].map((reason) => <option key={reason}>{reason}</option>)}
                </select>
              </label>
              <label className="block text-[9px] font-semibold">Until<input type="time" value={resumeAt} onChange={(event) => setResumeAt(event.target.value)} className="mt-1 h-8 w-full rounded-[7px] border border-[#e3ddd5] px-2 text-[9px] font-normal outline-none focus:border-[#c7470a]" /></label>
            </div>
            <div className="mt-2.5 flex gap-2 rounded-[7px] bg-[#f5f2ec] px-2.5 py-2 text-[9px] leading-[14px] text-[#625b53]">
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="mt-0.5 h-3.5 w-3.5 shrink-0" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="10" cy="10" r="7.2" /><path d="M10 9v4m0-6h.01" /></svg>
              <span>New orders resume automatically at {resumeAt}. You can reopen earlier from this menu.</span>
            </div>
            {branchStatusError && <p role="alert" className="mt-2 text-[9px] text-[#a33a32]">{branchStatusError}</p>}
            <div className="mt-3 flex justify-end gap-2">
              <button type="button" disabled={isSavingBranchStatus} onClick={() => setStatusConfirmBranchId(null)} className="h-8 rounded-[7px] border border-[#e3ddd5] bg-white px-3 text-[9px] font-semibold hover:bg-[#f8f5f1] disabled:opacity-50">Keep open</button>
              <button type="button" disabled={isSavingBranchStatus} onClick={confirmPauseBranch} className="inline-flex h-8 items-center justify-center gap-1.5 rounded-[7px] bg-[#201e1b] px-3 text-[9px] font-semibold text-white hover:bg-[#35312d] disabled:cursor-wait disabled:opacity-70">
                {isSavingBranchStatus && <span aria-hidden="true" className="h-3 w-3 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
                {isSavingBranchStatus ? "Saving…" : "Pause new orders"}
              </button>
            </div>
          </section>
        </div>
      )}
      <Notifications isOpen={isNotificationsOpen} onClose={setIsNotificationsOpen} branchName={selectedBranch?.name || "All branches"} onUnreadCountChange={setUnreadCount} />
    </main>
  );
}

export default Dashboard;