
import { useEffect, useState } from "react";
import {
  ShieldCheck, LayoutDashboard, Users, CalendarDays,
  CalendarRange, Wallet, FileText, Bell, Settings,
  LogOut, Search, Plus, ChevronLeft, ChevronRight,
  Trash2, Eye, Pencil, Menu, X, LockKeyhole,
  Mail, Clock, CheckCircle2, Check, AlertTriangle, MapPin, RefreshCw,
  Download, UserRound, EyeOff
} from "lucide-react";
import "./App.css";
import LocationPicker from "./components/LocationPicker";

const API_URL = "https://secureforce-1w63.netlify.app";

type Page =
  | "Dashboard" | "Staff" | "Users" | "Rota Management"
  | "Schedules" | "Payroll" | "Reports"
  | "Attendance" | "Incident Reports" | "Notifications" | "Settings" | "Emergency Alerts";

type Staff = {
  id: string;
  userId: number | null;
  employeeNumber: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  status: "Active" | "Inactive";
};

type RotaShift = {
  rota_id: number;
  staff_id: number;
  employee_number: string;
  full_name: string;
  shift_date: string;
  start_time: string;
  end_time: string;
  site_location: string;
  site_latitude?: number | null;
  site_longitude?: number | null;
  shift_status: string;
  notes: string | null;
};

type ApiStaff = {
  staff_id: number;
  user_id: number | null;
  employee_number: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  employment_status: string;
};

function mapApiStaff(person: ApiStaff): Staff {
  return {
    id: String(person.staff_id),
    userId: person.user_id ?? null,
    employeeNumber: person.employee_number,
    name: person.full_name,
    phone: person.phone || "",
    email: person.email || "",
    address: person.address || "",
    status:
      person.employment_status?.toUpperCase() === "INACTIVE"
        ? "Inactive"
        : "Active",
  };
}

function downloadCsv(filename: string, rows: Record<string, unknown>[]) {
  if (rows.length === 0) {
    window.alert("There is no data to export.");
    return;
  }

  const headers = Object.keys(rows[0]);
  const escapeCsv = (value: unknown) => {
    const text = value == null ? "" : String(value);
    return `"${text.replace(/"/g, '""')}"`;
  };

  const csv = [
    headers.map(escapeCsv).join(","),
    ...rows.map(row => headers.map(header => escapeCsv(row[header])).join(",")),
  ].join("\r\n");

  const blob = new Blob(["\uFEFF", csv], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function getAuthToken() {
  return localStorage.getItem("secureforce_token") ||
    sessionStorage.getItem("secureforce_token");
}

const navItems = [
  { name: "Dashboard", icon: LayoutDashboard },
  { name: "Staff", icon: Users },
  { name: "Users", icon: Users },
  { name: "Rota Management", icon: CalendarDays },
  { name: "Schedules", icon: CalendarRange },
  { name: "Attendance", icon: Clock },
  { name: "Payroll", icon: Wallet },
  { name: "Reports", icon: FileText },
  { name: "Incident Reports", icon: FileText },
  { name: "Notifications", icon: Bell },
  { name: "Settings", icon: Settings },
  { name: "Emergency Alerts", icon: AlertTriangle },
] as const;


function App() {
  const [loggedIn, setLoggedIn] = useState(
    Boolean(
      localStorage.getItem("secureforce_token") ||
      sessionStorage.getItem("secureforce_token")
    )
  );

  const [page, setPage] = useState<Page>("Dashboard");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loading, setLoading] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [emergencyAlerts, setEmergencyAlerts] = useState<any[]>([]);
  const [emergencyError, setEmergencyError] = useState("");
  const [emergencyLoading, setEmergencyLoading] = useState(false);
  const [emergencyBusyId, setEmergencyBusyId] = useState<number | null>(null);
  const [emergencyRefreshKey, setEmergencyRefreshKey] = useState(0);
  const [dataRefreshKey, setDataRefreshKey] = useState(0);

  // Incident reports
type IncidentReport = {
  incident_id: number;
  report_uuid: string;
  category: string;
  description: string;
  latitude: number | null;
  longitude: number | null;
  occurred_at: string;
  status: string;
  created_at: string;
  reported_by?: string;
};

const [incidentReports, setIncidentReports] = useState<IncidentReport[]>([]);
const [incidentLoading, setIncidentLoading] = useState(false);
const [incidentError, setIncidentError] = useState("");
const [incidentRefreshKey, setIncidentRefreshKey] = useState(0);

  // Live notifications
  type NotificationItem = {
    notification_id: number;
    title: string;
    message: string;
    event_type: string;
    related_entity: string | null;
    related_id: number | null;
    is_read: boolean;
    created_at: string;
  };
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState("");
  const [notificationBusy, setNotificationBusy] = useState(false);

  // Persistent system settings
  const [systemSettings, setSystemSettings] = useState({
    system_name: "",
    organization: "",
  });
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsError, setSettingsError] = useState("");
  const [settingsSuccess, setSettingsSuccess] = useState("");

  // Report export controls
  const [reportMonth, setReportMonth] = useState(
    new Date().toLocaleDateString("en-CA").slice(0, 7)
  );
  const [reportBusyType, setReportBusyType] = useState<string | null>(null);
  const [reportError, setReportError] = useState("");

  // Attendance management state
  type AttendanceRecord = {
    rota_id: number;
    attendance_status?: string | null;
    check_in_time?: string | null;
    check_out_time?: string | null;
    check_in_latitude?: number | null;
    check_in_longitude?: number | null;
    check_out_latitude?: number | null;
    check_out_longitude?: number | null;
    shift_date: string;
    start_time: string;
    end_time: string;
    site_location: string;
    site_latitude?: number | null;
    site_longitude?: number | null;
    staff_id: number;
    employee_number: string;
    full_name: string;
  };
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [attendanceError, setAttendanceError] = useState("");
  const [attendanceRefreshKey, setAttendanceRefreshKey] = useState(0);
  const [attendanceMonth, setAttendanceMonth] = useState("");
  const [attendanceStaffFilter, setAttendanceStaffFilter] = useState("all");
  const [attendanceStatusFilter, setAttendanceStatusFilter] = useState("all");

  // Staff management state
  const [staff, setStaff] = useState<Staff[]>([]);
  const [staffLoading, setStaffLoading] = useState(false);
  const [staffSaving, setStaffSaving] = useState(false);
  const [staffError, setStaffError] = useState("");
  const [search, setSearch] = useState("");
  const [showAddStaff, setShowAddStaff] = useState(false);
  const [editingStaff, setEditingStaff] = useState<Staff | null>(null);

  const [newStaff, setNewStaff] = useState({
    employee_number: "",
    full_name: "",
    phone: "",
    email: "",
    address: "",
  });

  // User management state
type UserAccount = {
  user_id: number;
  full_name: string;
  email: string;
  role: string;
  is_active: boolean;
  created_at: string;
};

const [users, setUsers] = useState<UserAccount[]>([]);
const [usersLoading, setUsersLoading] = useState(false);
const [usersSaving, setUsersSaving] = useState(false);
const [usersError, setUsersError] = useState("");
const [usersSuccess, setUsersSuccess] = useState("");

const [newAccount, setNewAccount] = useState({
  staff_id: "",
  password: "",
  role: "SECURITY_GUARD",
});

  // Rota management state
  const [rota, setRota] = useState<RotaShift[]>([]);

  const [rotaView, setRotaView] = useState<"Week" | "Month">("Week");
const [rotaCurrentDate, setRotaCurrentDate] = useState(() => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
});

function shiftRotaDate(direction: -1 | 1) {
  setRotaCurrentDate(current => {
    const next = new Date(current);
    if (rotaView === "Week") {
      next.setDate(next.getDate() + direction * 7);
    } else {
      next.setMonth(next.getMonth() + direction);
    }
    return next;
  });
}

function shiftScheduleDate(direction: -1 | 1) {
  setRotaView("Week");
  setRotaCurrentDate(current => {
    const next = new Date(current);
    next.setDate(next.getDate() + direction * 7);
    return next;
  });
}

function getRotaDateRange() {
  const start = new Date(rotaCurrentDate);
  const end = new Date(rotaCurrentDate);

  if (rotaView === "Week") {
    const daysFromMonday = (start.getDay() + 6) % 7;
    start.setDate(start.getDate() - daysFromMonday);
    end.setTime(start.getTime());
    end.setDate(start.getDate() + 6);
  } else {
    start.setDate(1);
    end.setMonth(end.getMonth() + 1, 0);
  }

  start.setHours(0, 0, 0, 0);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

function formatRotaDate(date: Date) {
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatShiftDate(value: string) {
  const datePart = String(value ?? "").slice(0, 10);
  const match = datePart.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (!match) return "Date unavailable";

  const date = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3])
  );

  return Number.isNaN(date.getTime()) ? "Date unavailable" : formatRotaDate(date);
}

const { start: rotaRangeStart, end: rotaRangeEnd } = getRotaDateRange();

const visibleRota = rota.filter(shift => {
  const datePart = String(shift.shift_date ?? "").slice(0, 10);
  const match = datePart.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;

  const shiftDate = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3])
  );

  return shiftDate >= rotaRangeStart && shiftDate <= rotaRangeEnd;
});
  
// Build the current Monday-Sunday week
const scheduleDates = Array.from({ length: 7 }, (_, index) => {
  const date = new Date(rotaCurrentDate);
  date.setHours(0, 0, 0, 0);

  const daysFromMonday = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - daysFromMonday + index);

  return date;
});

// Build schedule rows using real rota records
const scheduleRows = staff
  .filter(person => person.status === "Active")
  .map(person => ({
  staffId: Number(person.id),
  name: person.name,
  shifts: scheduleDates.map((date) => {
    const dateKey = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("-");

    const dayShifts = rota.filter(
      (shift) =>
        shift.staff_id === Number(person.id) &&
        String(shift.shift_date).slice(0, 10) === dateKey
    );

    if (dayShifts.length === 0) {
      return { label: "Off", className: "off" };
    }

    const mappedShifts = dayShifts.map((shift) => {
      if (shift.shift_status === "CANCELLED") {
        return { label: "Cancelled", className: "off" };
      }

      const startHour = Number(String(shift.start_time).slice(0, 2));

      const period =
        startHour < 12
          ? "Morning"
          : startHour < 18
            ? "Evening"
            : "Night";

      return {
        label: `${period} Shift`,
        className: period.toLowerCase(),
      };
    });

    return {
      label: mappedShifts.map((shift) => shift.label).join(" / "),
      className: mappedShifts[0].className,
    };
  }),
}));

  const [rotaLoading, setRotaLoading] = useState(false);
  const [rotaSaving, setRotaSaving] = useState(false);
  const [rotaError, setRotaError] = useState("");
  const [showCreateRota, setShowCreateRota] = useState(false);
  const [editingRota, setEditingRota] = useState<RotaShift | null>(null);

  const [newRota, setNewRota] = useState({
    staff_id: "",
    shift_date: "",
    start_time: "",
    end_time: "",
    site_location: "",
    site_latitude: null as number | null,
    site_longitude: null as number | null,
    notes: "",
  });


  // Load staff records from the backend
  useEffect(() => {
    if (
  !loggedIn ||
  (page !== "Staff" &&
    page !== "Users" &&
    page !== "Rota Management" &&
    page !== "Schedules" &&
    page !== "Dashboard")
) return;

    const controller = new AbortController();

    async function loadStaff() {
      setStaffLoading(true);
      setStaffError("");

      const token =
        localStorage.getItem("secureforce_token") ||
        sessionStorage.getItem("secureforce_token");

      if (!token) {
        setStaffError("Your login session has expired. Please log in again.");
        setStaffLoading(false);
        return;
      }

      try {
        const response = await fetch(`${API_URL}/api/staff`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load staff records.");
        }

        if (!Array.isArray(data.staff)) {
          throw new Error("Unexpected staff data received from the server.");
        }

        setStaff(data.staff.map((person: ApiStaff) => mapApiStaff(person)));
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;

        setStaffError(
          error instanceof Error
            ? error.message
            : "Unable to load staff records."
        );
      } finally {
        if (!controller.signal.aborted) {
          setStaffLoading(false);
        }
      }
    }

    loadStaff();

    return () => controller.abort();
  }, [loggedIn, page, dataRefreshKey]);

  // Load user accounts when User Management is opened
useEffect(() => {
  if (!loggedIn || page !== "Users") return;

  async function loadUsers() {
    setUsersLoading(true);
    setUsersError("");

    const token =
      localStorage.getItem("secureforce_token") ||
      sessionStorage.getItem("secureforce_token");

    if (!token) {
      setUsersError("Please log in again.");
      setUsersLoading(false);
      return;
    }

    try {
      const response = await fetch(`${API_URL}/api/users`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load user accounts.");
      }

      setUsers(data.users || []);
    } catch (error) {
      setUsersError(
        error instanceof Error
          ? error.message
          : "Unable to load user accounts."
      );
    } finally {
      setUsersLoading(false);
    }
  }

  loadUsers();
}, [loggedIn, page]);

  useEffect(() => {
  if (
  !loggedIn ||
  (page !== "Rota Management" && page !== "Schedules" && page !== "Dashboard")
) return;

  async function loadRota() {
    setRotaLoading(true);
    setRotaError("");

    const token =
      localStorage.getItem("secureforce_token") ||
      sessionStorage.getItem("secureforce_token");

    if (!token) {
      setRotaError("Please log in again.");
      setRotaLoading(false);
      return;
    }

    try {
      const response = await fetch(`${API_URL}/api/rota`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load rota.");
      }

      setRota(data.rota || []);
    } catch (error) {
      setRotaError(
        error instanceof Error ? error.message : "Unable to load rota."
      );
    } finally {
      setRotaLoading(false);
    }
  }

  loadRota();
}, [loggedIn, page, dataRefreshKey]);

  // Load real emergency alerts while the admin emergency page is open.
  useEffect(() => {
    if (!loggedIn || page !== "Emergency Alerts") return;
    let active = true;
    const loadAlerts = async () => {
      const token = localStorage.getItem("secureforce_token") || sessionStorage.getItem("secureforce_token");
      if (!token) return;
      setEmergencyLoading(true); setEmergencyError("");
      try {
        const response = await fetch(`${API_URL}/api/emergency-alerts`, { headers: { Authorization: `Bearer ${token}` } });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Unable to load emergency alerts.");
        if (active) setEmergencyAlerts(Array.isArray(data.alerts) ? data.alerts : []);
      } catch (e) { if (active) setEmergencyError(e instanceof Error ? e.message : "Unable to load emergency alerts."); }
      finally { if (active) setEmergencyLoading(false); }
    };
    loadAlerts();
    const timer = window.setInterval(loadAlerts, 10000);
    return () => { active = false; window.clearInterval(timer); };
  }, [loggedIn, page, emergencyRefreshKey]);

  // Load incident reports when the Incident Reports page is open.
useEffect(() => {
  if (!loggedIn || page !== "Incident Reports") return;

  let active = true;

  const loadIncidentReports = async () => {
    const token = getAuthToken();

    if (!token) return;

    setIncidentLoading(true);
    setIncidentError("");

    try {
      const response = await fetch(`${API_URL}/api/incidents`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load incident reports.");
      }

      if (active) {
        setIncidentReports(
          Array.isArray(data.incidents) ? data.incidents : []
        );
      }
    } catch (error) {
      if (active) {
        setIncidentError(
          error instanceof Error
            ? error.message
            : "Unable to load incident reports."
        );
      }
    } finally {
      if (active) {
        setIncidentLoading(false);
      }
    }
  };

  void loadIncidentReports();

  return () => {
    active = false;
  };
}, [loggedIn, page, incidentRefreshKey]);

  async function acknowledgeEmergencyAlert(alertId: number) {
    const token = localStorage.getItem("secureforce_token") || sessionStorage.getItem("secureforce_token");
    if (!token) { setEmergencyError("Please log in again."); return; }
    setEmergencyBusyId(alertId); setEmergencyError("");
    try {
      const response = await fetch(`${API_URL}/api/emergency-alerts/${alertId}/acknowledge`, { method: "PATCH", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ note: "Acknowledged in web admin dashboard." }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to acknowledge alert.");
      setEmergencyAlerts((current) => current.map((item) => item.alert_id === alertId ? { ...item, ...data.alert, status: "ACKNOWLEDGED" } : item));
    } catch (e) { setEmergencyError(e instanceof Error ? e.message : "Unable to acknowledge alert."); }
    finally { setEmergencyBusyId(null); }
  }

  // Load attendance records when Attendance Management is opened.
  useEffect(() => {
    if (!loggedIn || page !== "Attendance") return;

    let active = true;

    async function loadAttendance() {
      setAttendanceLoading(true);
      setAttendanceError("");

      const token = getAuthToken();
      if (!token) {
        setAttendanceError("Please log in again.");
        setAttendanceLoading(false);
        return;
      }

      try {
        const response = await fetch(`${API_URL}/api/attendance`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load attendance records.");
        }
        if (!Array.isArray(data.attendance)) {
          throw new Error("Unexpected attendance data received from the server.");
        }

        if (active) setAttendance(data.attendance);
      } catch (error) {
        if (active) {
          setAttendanceError(
            error instanceof Error ? error.message : "Unable to load attendance records."
          );
        }
      } finally {
        if (active) setAttendanceLoading(false);
      }
    }

    void loadAttendance();
    return () => { active = false; };
  }, [loggedIn, page, attendanceRefreshKey]);

  // Load notifications from the live API
  async function loadNotifications() {
    const token = getAuthToken();
    if (!token) {
      setNotificationsError("Please log in again.");
      return;
    }
    setNotificationsLoading(true);
    setNotificationsError("");
    try {
      const response = await fetch(`${API_URL}/api/notifications`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to load notifications.");
      setNotifications(Array.isArray(data.notifications) ? data.notifications : []);
    } catch (error) {
      setNotificationsError(error instanceof Error ? error.message : "Unable to load notifications.");
    } finally {
      setNotificationsLoading(false);
    }
  }

  async function markNotificationRead(notificationId: number) {
    const token = getAuthToken();
    if (!token) { setNotificationsError("Please log in again."); return; }
    setNotificationBusy(true);
    setNotificationsError("");
    try {
      const response = await fetch(`${API_URL}/api/notifications/${notificationId}/read`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to update notification.");
      setNotifications(current => current.map(item =>
        item.notification_id === notificationId ? { ...item, is_read: true } : item
      ));
    } catch (error) {
      setNotificationsError(error instanceof Error ? error.message : "Unable to update notification.");
    } finally {
      setNotificationBusy(false);
    }
  }

  async function markAllNotificationsRead() {
    const token = getAuthToken();
    if (!token) { setNotificationsError("Please log in again."); return; }
    setNotificationBusy(true);
    setNotificationsError("");
    try {
      const response = await fetch(`${API_URL}/api/notifications/read-all`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || "Unable to update notifications.");
      }
      setNotifications(current => current.map(item => ({ ...item, is_read: true })));
    } catch (error) {
      setNotificationsError(error instanceof Error ? error.message : "Unable to update notifications.");
    } finally {
      setNotificationBusy(false);
    }
  }

  async function loadSystemSettings() {
    const token = getAuthToken();
    if (!token) { setSettingsError("Please log in again."); return; }
    setSettingsLoading(true);
    setSettingsError("");
    try {
      const response = await fetch(`${API_URL}/api/settings`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to load system settings.");
      setSystemSettings({
        system_name: data.settings?.system_name ?? "",
        organization: data.settings?.organization ?? "",
      });
    } catch (error) {
      setSettingsError(error instanceof Error ? error.message : "Unable to load system settings.");
    } finally {
      setSettingsLoading(false);
    }
  }

  async function saveSystemSettings(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const token = getAuthToken();
    if (!token) { setSettingsError("Please log in again."); return; }
    setSettingsSaving(true);
    setSettingsError("");
    setSettingsSuccess("");
    try {
      const response = await fetch(`${API_URL}/api/settings`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(systemSettings),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to save system settings.");
      setSystemSettings(data.settings ?? systemSettings);
      setSettingsSuccess(data.message || "Settings saved successfully.");
    } catch (error) {
      setSettingsError(error instanceof Error ? error.message : "Unable to save system settings.");
    } finally {
      setSettingsSaving(false);
    }
  }

  async function exportReport(type: string, title: string) {
    const token = getAuthToken();
    if (!token) { setReportError("Please log in again."); return; }
    setReportBusyType(type);
    setReportError("");
    try {
      const response = await fetch(
        `${API_URL}/api/reports/${type}?month=${encodeURIComponent(reportMonth)}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || `Unable to generate ${title.toLowerCase()}.`);
      const rows = Array.isArray(data.rows) ? data.rows : [];
      if (rows.length === 0) {
        setReportError(`${title}: no records were found for ${reportMonth}.`);
        return;
      }
      downloadCsv(`${type}-report-${reportMonth}.csv`, rows);
    } catch (error) {
      setReportError(error instanceof Error ? error.message : `Unable to export ${title.toLowerCase()}.`);
    } finally {
      setReportBusyType(null);
    }
  }

  useEffect(() => {
    if (loggedIn && page === "Notifications") void loadNotifications();
  }, [loggedIn, page]);

  useEffect(() => {
    if (loggedIn && page === "Settings") void loadSystemSettings();
  }, [loggedIn, page]);

  // Admin login
  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoginError("");
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Invalid email or password.");
      }

      const token = data.token || data.accessToken || data.data?.token;

      if (!token) {
        throw new Error(
          "Login response did not contain an authentication token."
        );
      }

      localStorage.removeItem("secureforce_token");
      sessionStorage.removeItem("secureforce_token");

      if (remember) {
        localStorage.setItem("secureforce_token", token);
      } else {
        sessionStorage.setItem("secureforce_token", token);
      }

      setLoggedIn(true);
      setPage("Dashboard");
    } catch (error) {
      setLoginError(
        error instanceof Error
          ? error.message
          : "Unable to connect to the server."
      );
    } finally {
      setLoading(false);
    }
  }

  // Logout
  function handleLogout() {
    localStorage.removeItem("secureforce_token");
    sessionStorage.removeItem("secureforce_token");

    setLoggedIn(false);
    setEmail("");
    setPassword("");
    setPage("Dashboard");
    setStaff([]);
    setStaffError("");
  }

  // Add staff member to PostgreSQL
  async function addStaff(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStaffError("");
    setStaffSaving(true);

    const token =
      localStorage.getItem("secureforce_token") ||
      sessionStorage.getItem("secureforce_token");

    if (!token) {
      setStaffError("Please log in again.");
      setStaffSaving(false);
      return;
    }

    try {
      const response = await fetch(`${API_URL}/api/staff`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(newStaff),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to add staff member.");
      }

      if (!data.staff) {
        throw new Error("Staff was saved, but no staff record was returned.");
      }

      setStaff(current => [...current, mapApiStaff(data.staff)]);

      setNewStaff({
        employee_number: "",
        full_name: "",
        phone: "",
        email: "",
        address: "",
      });

      setShowAddStaff(false);
    } catch (error) {
      setStaffError(
        error instanceof Error
          ? error.message
          : "Unable to add staff member."
      );
    } finally {
      setStaffSaving(false);
    }
  }
  
// Update an existing staff member
async function updateStaff(e: React.FormEvent<HTMLFormElement>) {
  e.preventDefault();
  setStaffError("");
  setStaffSaving(true);

  const token =
    localStorage.getItem("secureforce_token") ||
    sessionStorage.getItem("secureforce_token");

  if (!token || !editingStaff) {
    setStaffError("Please log in again.");
    setStaffSaving(false);
    return;
  }

  try {
    const response = await fetch(
      `${API_URL}/api/staff/${editingStaff.id}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(newStaff),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to update staff member.");
    }

    // Reload staff records from the database
    const refreshResponse = await fetch(`${API_URL}/api/staff`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const refreshData = await refreshResponse.json();

    if (!refreshResponse.ok || !Array.isArray(refreshData.staff)) {
      throw new Error("Staff updated, but records could not be refreshed.");
    }

    setStaff(refreshData.staff.map((person: ApiStaff) => mapApiStaff(person)));

    setEditingStaff(null);
    setShowAddStaff(false);

    setNewStaff({
      employee_number: "",
      full_name: "",
      phone: "",
      email: "",
      address: "",
    });
  } catch (error) {
    setStaffError(
      error instanceof Error
        ? error.message
        : "Unable to update staff member."
    );
  } finally {
    setStaffSaving(false);
  }
}

  
// Create a rota shift in PostgreSQL
async function addRota(e: React.FormEvent<HTMLFormElement>) {
  e.preventDefault();
  setRotaError("");
  setRotaSaving(true);

  const token =
    localStorage.getItem("secureforce_token") ||
    sessionStorage.getItem("secureforce_token");

  if (!token) {
    setRotaError("Please log in again.");
    setRotaSaving(false);
    return;
  }

  try {
    const response = await fetch(`${API_URL}/api/rota`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        ...newRota,
        staff_id: Number(newRota.staff_id),
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to create shift.");
    }

    const refreshResponse = await fetch(`${API_URL}/api/rota`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const refreshData = await refreshResponse.json();

    if (!refreshResponse.ok) {
      throw new Error(
        refreshData.message || "Shift created, but rota could not be refreshed."
      );
    }

    setRota(refreshData.rota || []);

    setNewRota({
      staff_id: "",
      shift_date: "",
      start_time: "",
      end_time: "",
      site_location: "",
      site_latitude: null,
      site_longitude: null,
      notes: "",
    });

    setShowCreateRota(false);
  } catch (error) {
    setRotaError(
      error instanceof Error ? error.message : "Unable to create shift."
    );
  } finally {
    setRotaSaving(false);
  }
}


// Update an existing rota shift
async function updateRota(e: React.FormEvent<HTMLFormElement>) {
  e.preventDefault();
  setRotaError("");
  setRotaSaving(true);

  const token =
    localStorage.getItem("secureforce_token") ||
    sessionStorage.getItem("secureforce_token");

  if (!token || !editingRota) {
    setRotaError("Please log in again.");
    setRotaSaving(false);
    return;
  }

  try {
    const response = await fetch(
      `${API_URL}/api/rota/${editingRota.rota_id}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...newRota,
          staff_id: Number(newRota.staff_id),
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to update shift.");
    }

    const refreshResponse = await fetch(`${API_URL}/api/rota`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const refreshData = await refreshResponse.json();

    if (!refreshResponse.ok || !Array.isArray(refreshData.rota)) {
      throw new Error("Shift updated, but records could not be refreshed.");
    }

    setRota(refreshData.rota);
    setEditingRota(null);
    setShowCreateRota(false);

    setNewRota({
      staff_id: "",
      shift_date: "",
      start_time: "",
      end_time: "",
      site_location: "",
      site_latitude: null,
      site_longitude: null,
      notes: "",
    });
  } catch (error) {
    setRotaError(
      error instanceof Error ? error.message : "Unable to update shift."
    );
  } finally {
    setRotaSaving(false);
  }
}


// Cancel an existing rota shift
async function cancelRota(rotaId: number) {
  const confirmed = window.confirm(
    "Are you sure you want to cancel this shift?"
  );

  if (!confirmed) return;

  setRotaError("");

  const token =
    localStorage.getItem("secureforce_token") ||
    sessionStorage.getItem("secureforce_token");

  if (!token) {
    setRotaError("Please log in again.");
    return;
  }

  try {
    const response = await fetch(`${API_URL}/api/rota/${rotaId}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to cancel shift.");
    }

    const refreshResponse = await fetch(`${API_URL}/api/rota`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const refreshData = await refreshResponse.json();

    if (!refreshResponse.ok || !Array.isArray(refreshData.rota)) {
      throw new Error("Shift cancelled, but records could not be refreshed.");
    }

    setRota(refreshData.rota);
  } catch (error) {
    setRotaError(
      error instanceof Error ? error.message : "Unable to cancel shift."
    );
  }
}

  // Deactivate staff member through the backend
  async function deactivateStaff(id: string) {
    const person = staff.find(item => item.id === id);

    if (!person || person.status === "Inactive") return;

    const confirmed = window.confirm(
      `Are you sure you want to deactivate ${person.name}?`
    );

    if (!confirmed) return;

    setStaffError("");

    const token =
      localStorage.getItem("secureforce_token") ||
      sessionStorage.getItem("secureforce_token");

    if (!token) {
      setStaffError("Please log in again.");
      return;
    }

    try {
      const response = await fetch(`${API_URL}/api/staff/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to deactivate staff member.");
      }

      setStaff(current =>
        current.map(item =>
          item.id === id ? { ...item, status: "Inactive" } : item
        )
      );
    } catch (error) {
      setStaffError(
        error instanceof Error
          ? error.message
          : "Unable to deactivate staff member."
      );
    }
  }

  // Create a login account for an existing staff member
async function createUser(e: React.FormEvent<HTMLFormElement>) {
  e.preventDefault();
  setUsersError("");
  setUsersSuccess("");
  setUsersSaving(true);

  const token =
    localStorage.getItem("secureforce_token") ||
    sessionStorage.getItem("secureforce_token");

  if (!token) {
    setUsersError("Please log in again.");
    setUsersSaving(false);
    return;
  }

  try {
    const response = await fetch(`${API_URL}/api/users`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        ...newAccount,
        staff_id: Number(newAccount.staff_id),
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to create user account.");
    }

    setUsersSuccess("User account created successfully.");

    setNewAccount({
      staff_id: "",
      password: "",
      role: "SECURITY_GUARD",
    });

    const [usersResponse, staffResponse] = await Promise.all([
      fetch(`${API_URL}/api/users`, {
        headers: { Authorization: `Bearer ${token}` },
      }),
      fetch(`${API_URL}/api/staff`, {
        headers: { Authorization: `Bearer ${token}` },
      }),
    ]);

    const usersData = await usersResponse.json();
    const staffData = await staffResponse.json();

    if (usersResponse.ok) setUsers(usersData.users || []);

    if (staffResponse.ok && Array.isArray(staffData.staff)) {
      setStaff(staffData.staff.map((person: ApiStaff) => mapApiStaff(person)));
    }
  } catch (error) {
    setUsersError(
      error instanceof Error
        ? error.message
        : "Unable to create user account."
    );
  } finally {
    setUsersSaving(false);
  }
}

// Activate or deactivate a user account
async function toggleUserStatus(user: UserAccount) {
  const newStatus = !user.is_active;

  const confirmed = window.confirm(
    `Are you sure you want to ${newStatus ? "activate" : "deactivate"} ${user.full_name}?`
  );

  if (!confirmed) return;

  setUsersError("");
  setUsersSuccess("");

  const token =
    localStorage.getItem("secureforce_token") ||
    sessionStorage.getItem("secureforce_token");

  if (!token) {
    setUsersError("Please log in again.");
    return;
  }

  try {
    const response = await fetch(
      `${API_URL}/api/users/${user.user_id}/status`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ is_active: newStatus }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to update user account.");
    }

    setUsers(current =>
      current.map(item =>
        item.user_id === user.user_id
          ? { ...item, is_active: newStatus }
          : item
      )
    );

    setUsersSuccess("User account status updated successfully.");
  } catch (error) {
    setUsersError(
      error instanceof Error
        ? error.message
        : "Unable to update user account."
    );
  }
}

  // Search staff
  const filteredStaff = staff.filter(person =>
    `${person.employeeNumber} ${person.name} ${person.phone} ${person.email}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const attendanceMonths = Array.from(
    new Set(attendance.map(item => String(item.shift_date ?? "").slice(0, 7)).filter(Boolean))
  ).sort((a, b) => b.localeCompare(a));

  const filteredAttendance = attendance.filter(item => {
    const month = String(item.shift_date ?? "").slice(0, 7);
    if (attendanceMonth && month !== attendanceMonth) return false;
    if (attendanceStaffFilter !== "all" && String(item.staff_id) !== attendanceStaffFilter) return false;

    const checkedIn = Boolean(item.check_in_time);
    const checkedOut = Boolean(item.check_out_time);
    if (attendanceStatusFilter === "checked-in" && !checkedIn) return false;
    if (attendanceStatusFilter === "checked-out" && !checkedOut) return false;
    if (attendanceStatusFilter === "in-progress" && (!checkedIn || checkedOut)) return false;
    if (attendanceStatusFilter === "not-checked-in" && checkedIn) return false;
    return true;
  });

  function formatAttendanceDate(value: string) {
    const datePart = String(value ?? "").slice(0, 10);
    const match = datePart.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return "Date unavailable";
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
      .toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  }

  function formatAttendanceTime(value?: string | null) {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString("en-GB", {
      day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
    });
  }

  function exportAttendanceCsv() {
    const rows = filteredAttendance.map(item => ({
      Employee_ID: item.employee_number,
      Employee_Name: item.full_name,
      Shift_Date: String(item.shift_date ?? "").slice(0, 10),
      Shift_Start: item.start_time,
      Shift_End: item.end_time,
      Duty_Site: item.site_location,
      Check_In: item.check_in_time ?? "",
      Check_Out: item.check_out_time ?? "",
      Attendance_Status: item.attendance_status ?? "",
      Check_In_Latitude: item.check_in_latitude ?? "",
      Check_In_Longitude: item.check_in_longitude ?? "",
      Check_Out_Latitude: item.check_out_latitude ?? "",
      Check_Out_Longitude: item.check_out_longitude ?? "",
    }));
    downloadCsv("attendance-management.csv", rows);
  }

  // Login screen
  if (!loggedIn) {
    return (
      <div className="login-page">
        <div className="login-brand">
          <div className="brand-logo large">
            <ShieldCheck size={58} strokeWidth={1.7} />
          </div>
          <h1>SECURE<span>FORCE</span></h1>
          <p>Staff &amp; Rota Automation System</p>
        </div>

        <div className="login-card">
          <h2>Admin Login</h2>
          <p className="muted">Sign in to access the admin panel</p>

          <form onSubmit={handleLogin}>
            <label>Email</label>
            <div className="login-input">
              <Mail size={17} />
              <input
                type="email"
                placeholder="Enter admin email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
            </div>

            <label>Password</label>
            <div className="login-input">
              <LockKeyhole size={17} />
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Enter password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="eye-button"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>

            <div className="login-options">
              <label className="remember">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={e => setRemember(e.target.checked)}
                />
                Remember me
              </label>

              <button
                type="button"
                className="text-button"
                onClick={() =>
                  setLoginError(
                    "Please contact your system administrator to reset your password."
                  )
                }
              >
                Forgot Password?
              </button>
            </div>

            {loginError && (
              <div className="error-message">{loginError}</div>
            )}

            <button
              className="primary-button login-submit"
              disabled={loading}
            >
              {loading ? "SIGNING IN..." : "LOGIN"}
            </button>
          </form>

          <p className="copyright">
            © 2026 SecureForce. All rights reserved.
          </p>
        </div>
      </div>
    );
  }

  // Main application
  return (
    <div className="app-layout">
      {mobileMenu && (
        <div
          className="mobile-overlay"
          onClick={() => setMobileMenu(false)}
        />
      )}

      <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand">
          <ShieldCheck size={27} />
          <span>SECURE<span>FORCE</span></span>

          <button
            className="close-menu"
            onClick={() => setMobileMenu(false)}
          >
            <X size={20} />
          </button>
        </div>

        <nav>
          {navItems.map(item => {
            const Icon = item.icon;

            return (
              <button
                key={item.name}
                className={`nav-item ${page === item.name ? "active" : ""}`}
                onClick={() => {
                  setPage(item.name);
                  setMobileMenu(false);
                }}
              >
                <Icon size={18} />
                <span>{item.name}</span>
              </button>
            );
          })}
        </nav>

        <button className="nav-item logout" onClick={handleLogout}>
          <LogOut size={18} />
          <span>Logout</span>
        </button>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <button
            className="menu-button"
            onClick={() => setMobileMenu(true)}
          >
            <Menu size={23} />
          </button>

          <div className="breadcrumb">
            SecureForce <span>/</span> {page}
          </div>

          <div className="admin-profile">
            <div className="avatar">
              <UserRound size={17} />
            </div>
            <span>Admin User</span>
          </div>
        </header>

        <div className="page-content">
          {page === "Dashboard" && <Dashboard staff={staff} rota={rota} staffLoading={staffLoading} rotaLoading={rotaLoading} onRefresh={() => setDataRefreshKey(value => value + 1)} />}

         
          {/* STAFF MANAGEMENT */}
          {page === "Staff" && (
            <section>
              <div className="page-heading">
                <h1>Staff Management</h1>

                <button
                  className="primary-button"
                  onClick={() => {
                    setStaffError("");
                    setEditingStaff(null);
                    setNewStaff({
                      employee_number: "",
                      full_name: "",
                      phone: "",
                      email: "",
                      address: "",
                    });
                    setShowAddStaff(true);
                  }}
                >
                  <Plus size={17} /> Add Staff
                </button>
              </div>

              <div className="search-box">
                <Search size={18} />
                <input
                  placeholder="Search staff..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>

              {staffError && (
                <div className="error-message">{staffError}</div>
              )}

              <div className="table-card">
                <table>
                  <thead>
                    <tr>
                      <th>Employee ID</th>
                      <th>Name</th>
                      <th>Phone</th>
                      <th>Email</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {staffLoading ? (
                      <tr>
                        <td colSpan={6}>Loading staff records...</td>
                      </tr>
                    ) : filteredStaff.length === 0 ? (
                      <tr>
                        <td colSpan={6}>No staff records found.</td>
                      </tr>
                    ) : (
                      filteredStaff.map(person => (
                        <tr key={person.id}>
                          <td>{person.employeeNumber}</td>
                          <td className="name-cell">{person.name}</td>
                          <td>{person.phone || "—"}</td>
                          <td>{person.email || "—"}</td>

                          <td>
                            <span
                              className={`status ${person.status.toLowerCase()}`}
                            >
                              {person.status}
                            </span>
                          </td>

                          <td className="actions">
                            <button
                              title="Edit staff details"
                              onClick={() => {
                                setStaffError("");
                                setEditingStaff(person);
                                setNewStaff({
                                  employee_number: person.employeeNumber,
                                  full_name: person.name,
                                  phone: person.phone,
                                  email: person.email,
                                  address: person.address,
                                });
                                setShowAddStaff(true);
                              }}
                            >
                              <Pencil size={16} />
                            </button>

                            <button
                              title="View staff details"
                              onClick={() => {
                                window.alert(
                                  `Employee: ${person.employeeNumber}\nName: ${person.name}\nPhone: ${person.phone}\nEmail: ${person.email}\nAddress: ${person.address}\nStatus: ${person.status}`
                                );
                              }}
                            >
                              <Eye size={16} />
                            </button>

                            <button
                              title="Deactivate staff member"
                              disabled={person.status === "Inactive"}
                              onClick={() => deactivateStaff(person.id)}
                            >
                              <Trash2 size={16} />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

                    {/* USER MANAGEMENT */}
          {page === "Users" && (
            <section>
              <div className="page-heading">
                <h1>User Management</h1>
              </div>

              <div className="table-card">
                <h3>Create User Account</h3>
                <p>
                  Create login accounts for existing active staff members.
                </p>

                <form onSubmit={createUser} className="settings-card">
                  <label>Select Staff Member</label>

                  <select
                    required
                    value={newAccount.staff_id}
                    onChange={e =>
                      setNewAccount({
                        ...newAccount,
                        staff_id: e.target.value,
                      })
                    }
                  >
                    <option value="">Select eligible staff</option>

                    {staff
                      .filter(
                        person =>
                          person.status === "Active" &&
                          !person.userId &&
                          person.email.trim() !== ""
                      )
                      .map(person => (
                        <option key={person.id} value={person.id}>
                          {person.name} ({person.email})
                        </option>
                      ))}
                  </select>

                  <label>Account Role</label>

                  <select
                    value={newAccount.role}
                    onChange={e =>
                      setNewAccount({
                        ...newAccount,
                        role: e.target.value,
                      })
                    }
                  >
                    <option value="SECURITY_GUARD">Security Guard</option>
                    <option value="SITE_SUPERVISOR">Site Supervisor</option>
                  </select>

                  <label>Temporary Password</label>

                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newAccount.password}
                    onChange={e =>
                      setNewAccount({
                        ...newAccount,
                        password: e.target.value,
                      })
                    }
                    placeholder="Minimum 8 characters"
                  />

                  <button
                    type="submit"
                    className="primary-button"
                    disabled={usersSaving}
                  >
                    {usersSaving ? "CREATING..." : "Create User Account"}
                  </button>
                </form>
              </div>

              {usersError && (
                <div className="error-message">{usersError}</div>
              )}

              {usersSuccess && (
                <div className="success-message">{usersSuccess}</div>
              )}

              <div className="table-card">
                <h3 className="table-title">Existing User Accounts</h3>

                {usersLoading ? (
                  <p>Loading user accounts...</p>
                ) : users.length === 0 ? (
                  <p>No user accounts found.</p>
                ) : (
                  <div className="table-responsive">
                    <table>
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Email</th>
                          <th>Role</th>
                          <th>Status</th>
                          <th>Action</th>
                        </tr>
                      </thead>

                      <tbody>
                        {users.map(user => (
                          <tr key={user.user_id}>
                            <td className="name-cell">{user.full_name}</td>
                            <td>{user.email}</td>
                            <td>{user.role.replaceAll("_", " ")}</td>
                            <td>
                              <span
                                className={`status ${
                                  user.is_active ? "active" : "inactive"
                                }`}
                              >
                                {user.is_active ? "Active" : "Inactive"}
                              </span>
                            </td>
                            <td>
                              {user.role === "SYSTEM_ADMIN" ? (
                                <span>Administrator</span>
                              ) : (
                                <button
                                  className="outline-button"
                                  onClick={() => toggleUserStatus(user)}
                                >
                                  {user.is_active ? "Deactivate" : "Activate"}
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* ROTA MANAGEMENT */}
          {page === "Rota Management" && (
            <section>
              <div className="page-heading">
                <h1>Rota Management</h1>

                <button
                  className="primary-button"
                  onClick={() => {
                    setRotaError("");
                    setEditingRota(null);
                    setNewRota({
                      staff_id: "",
                      shift_date: "",
                      start_time: "",
                      end_time: "",
                      site_location: "",
                      site_latitude: null,
                      site_longitude: null,
                      notes: "",
                    });
                    setShowCreateRota(true);
                  }}
                >
                  <Plus size={17} /> Create Rota
                </button>
              </div>

              <div className="toolbar">
  <button
    className="outline-button"
    onClick={() => shiftRotaDate(-1)}
    aria-label="Previous period"
  >
    <ChevronLeft size={17} />
  </button>

  <button
    className="outline-button"
    onClick={() => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      setRotaCurrentDate(today);
    }}
  >
    <CalendarDays size={17} />
    {formatRotaDate(rotaRangeStart)} – {formatRotaDate(rotaRangeEnd)}
  </button>

  <button
    className="outline-button"
    onClick={() => shiftRotaDate(1)}
    aria-label="Next period"
  >
    <ChevronRight size={17} />
  </button>

  <select
    value={rotaView}
    onChange={event =>
      setRotaView(event.target.value as "Week" | "Month")
    }
  >
    <option value="Week">Week</option>
    <option value="Month">Month</option>
  </select>
</div>

              {rotaError && (
                <div className="error-message">{rotaError}</div>
              )}

              <div className="table-card">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Shift Status</th>
                      <th>Time</th>
                      <th>Post</th>
                      <th>Assigned Staff</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {rotaLoading ? (
                      <tr>
                        <td colSpan={6}>Loading shifts...</td>
                      </tr>
                    ) : visibleRota.length === 0 ? (
                      <tr>
                        <td colSpan={6}>No shifts scheduled yet.</td>
                      </tr>
                    ) : (
                      visibleRota.map(shift => (
                        <tr key={shift.rota_id}>
                          <td>
                            {formatShiftDate(shift.shift_date)}
                          </td>

                          <td>{shift.shift_status}</td>

                          <td>
                            {shift.start_time.slice(0, 5)} -{" "}
                            {shift.end_time.slice(0, 5)}
                          </td>

                          <td>{shift.site_location}</td>
                          <td>{shift.full_name}</td>

                          <td className="actions">
                            {shift.shift_status?.toUpperCase() !== "CANCELLED" ? (
                              <>
                                <button
                                  title="Edit shift"
                                  onClick={() => {
                                    setRotaError("");
                                    setEditingRota(shift);

                                    setNewRota({
                                      staff_id: String(shift.staff_id),
                                      shift_date: shift.shift_date.slice(0, 10),
                                      start_time: shift.start_time.slice(0, 5),
                                      end_time: shift.end_time.slice(0, 5),
                                      site_location: shift.site_location,
                                      site_latitude: shift.site_latitude ?? null,
                                      site_longitude: shift.site_longitude ?? null,
                                      notes: shift.notes || "",
                                    });

                                    setShowCreateRota(true);
                                  }}
                                >
                                  <Pencil size={16} />
                                </button>

                                <button
                                  title="Cancel shift"
                                  onClick={() => cancelRota(shift.rota_id)}
                                >
                                  <Trash2 size={16} />
                                </button>
                              </>
                            ) : (
                              <span>Cancelled</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          
{/* SCHEDULES */}
{page === "Schedules" && (
  <section>
    <div className="page-heading">
      <h1>Staff Schedule</h1>
      <div className="toolbar">
        <button className="outline-button" onClick={() => shiftScheduleDate(-1)} aria-label="Previous week">
          <ChevronLeft size={16} /> Previous
        </button>
        <span>
          Week of{" "}
          {scheduleDates[0].toLocaleDateString("en-GB", {
            day: "2-digit", month: "short", year: "numeric",
          })}
        </span>
        <button className="outline-button" onClick={() => {
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          setRotaCurrentDate(today);
          setRotaView("Week");
        }}>
          Today
        </button>
        <button className="outline-button" onClick={() => shiftScheduleDate(1)} aria-label="Next week">
          Next <ChevronRight size={16} />
        </button>
        <button
          className="outline-button"
          onClick={() => downloadCsv(
            `staff-schedule-${scheduleDates[0].toISOString().slice(0, 10)}.csv`,
            scheduleRows.map(person => ({
              Staff: person.name,
              ...Object.fromEntries(scheduleDates.map((date, index) => [
                date.toLocaleDateString("en-GB"),
                person.shifts[index]?.label ?? "Off",
              ])),
            }))
          )}
          disabled={staffLoading || rotaLoading || scheduleRows.length === 0}
        >
          <Download size={16} /> Export CSV
        </button>
      </div>
    </div>

    {rotaError && <div className="error-message">{rotaError}</div>}
    {staffError && <div className="error-message">{staffError}</div>}

    <div className="table-card schedule-card">
      <table className="schedule-table">
        <thead>
          <tr>
            <th>Staff</th>
            {scheduleDates.map((date) => (
              <th key={date.toISOString()}>
                {date.toLocaleDateString("en-GB", { weekday: "short", day: "2-digit" })}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {staffLoading || rotaLoading ? (
            <tr><td colSpan={8}>Loading staff schedules...</td></tr>
          ) : scheduleRows.length === 0 ? (
            <tr><td colSpan={8}>No active staff members found. Add staff in Staff Management.</td></tr>
          ) : (
            scheduleRows.map(person => (
              <tr key={person.staffId}>
                <td className="name-cell">{person.name}</td>
                {person.shifts.map((shift, index) => (
                  <td key={index}>
                    <span className={`shift-tag ${shift.className}`}>{shift.label}</span>
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  </section>
)}


          {/* PAYROLL */}
          {page === "Emergency Alerts" && (
            <section>
              <div className="page-heading"><h1>Emergency Alerts</h1><button className="secondary-button" onClick={() => setEmergencyRefreshKey(value => value + 1)} disabled={emergencyLoading}><RefreshCw size={16} /> {emergencyLoading ? "Refreshing..." : "Refresh"}</button></div>
              <p className="muted-text">Live alert queue refreshes every 10 seconds while this page is open. Acknowledgement confirms that an authorised supervisor/admin has seen the alert; it does not itself dispatch emergency services.</p>
              {emergencyError && <div className="error-message">{emergencyError}</div>}
              {emergencyLoading && <p>Loading emergency alerts...</p>}
              {!emergencyLoading && emergencyAlerts.length === 0 && !emergencyError && <div className="panel"><p>No emergency alerts have been recorded.</p></div>}
              <div className="emergency-alert-list">
                {emergencyAlerts.map((alert) => (
                  <article className={`panel emergency-alert ${alert.status === "PENDING" ? "emergency-pending" : ""}`} key={alert.alert_id}>
                    <div className="emergency-alert-heading"><div><strong>Alert #{alert.alert_id} · {alert.alert_type}</strong><p>{alert.guard_name} · {alert.site_location || "Site not supplied"}</p></div><span className={`status-pill ${alert.status === "PENDING" ? "status-warning" : "status-success"}`}>{alert.status}</span></div>
                    <p>{alert.details || "No additional details supplied."}</p>
                    <small>{new Date(alert.created_at).toLocaleString()}</small>
                    {alert.latitude != null && alert.longitude != null && <p><MapPin size={15} /> {alert.latitude}, {alert.longitude} · <a href={`https://www.google.com/maps?q=${alert.latitude},${alert.longitude}`} target="_blank" rel="noreferrer">Open map</a></p>}
                    {alert.status === "PENDING" ? <button className="primary-button" disabled={emergencyBusyId === alert.alert_id} onClick={() => acknowledgeEmergencyAlert(alert.alert_id)}>{emergencyBusyId === alert.alert_id ? "ACKNOWLEDGING..." : "ACKNOWLEDGE ALERT"}</button> : <p className="acknowledged-note"><Check size={15} /> Acknowledged by {alert.acknowledged_by || "authorised staff"} {alert.acknowledged_at ? `at ${new Date(alert.acknowledged_at).toLocaleString()}` : ""}</p>}
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* ATTENDANCE MANAGEMENT */}
          {page === "Attendance" && (
            <section>
              <div className="page-heading">
                <div>
                  <h1>Attendance Management</h1>
                  <p className="muted-text">Live attendance records received from the SecureForce server.</p>
                </div>
                <div className="toolbar">
                  <button
                    className="outline-button"
                    onClick={() => setAttendanceRefreshKey(value => value + 1)}
                    disabled={attendanceLoading}
                  >
                    <RefreshCw size={16} /> {attendanceLoading ? "Refreshing..." : "Refresh"}
                  </button>
                  <button
                    className="outline-button"
                    onClick={exportAttendanceCsv}
                    disabled={filteredAttendance.length === 0}
                  >
                    <Download size={16} /> Export CSV
                  </button>
                </div>
              </div>

              {attendanceError && <div className="error-message">{attendanceError}</div>}

              <div className="stats-grid">
                {[
                  ["Attendance Records", attendance.length, FileText],
                  ["Checked In", attendance.filter(item => Boolean(item.check_in_time)).length, CheckCircle2],
                  ["Checked Out", attendance.filter(item => Boolean(item.check_out_time)).length, Check],
                  ["Currently On Shift", attendance.filter(item => Boolean(item.check_in_time) && !item.check_out_time).length, Clock],
                ].map(([label, value, Icon]) => {
                  const StatIcon = Icon as typeof FileText;
                  return (
                    <div className="stat-card" key={String(label)}>
                      <div className="stat-label">{String(label)}</div>
                      <StatIcon size={21} />
                      <div className="stat-value">{String(value)}</div>
                    </div>
                  );
                })}
              </div>

              <div className="toolbar">
                <label htmlFor="attendance-month">Month</label>
                <select
                  id="attendance-month"
                  value={attendanceMonth}
                  onChange={event => setAttendanceMonth(event.target.value)}
                >
                  <option value="">All months</option>
                  {attendanceMonths.map(month => (
                    <option value={month} key={month}>
                      {new Date(`${month}-01T00:00:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}
                    </option>
                  ))}
                </select>

                <label htmlFor="attendance-staff">Employee</label>
                <select
                  id="attendance-staff"
                  value={attendanceStaffFilter}
                  onChange={event => setAttendanceStaffFilter(event.target.value)}
                >
                  <option value="all">All employees</option>
                  {Array.from(new Map(attendance.map(item => [String(item.staff_id), item])).values())
                    .sort((a, b) => a.full_name.localeCompare(b.full_name))
                    .map(item => (
                      <option value={String(item.staff_id)} key={item.staff_id}>
                        {item.full_name} ({item.employee_number})
                      </option>
                    ))}
                </select>

                <label htmlFor="attendance-status">Attendance status</label>
                <select
                  id="attendance-status"
                  value={attendanceStatusFilter}
                  onChange={event => setAttendanceStatusFilter(event.target.value)}
                >
                  <option value="all">All statuses</option>
                  <option value="checked-in">Checked in</option>
                  <option value="checked-out">Checked out</option>
                  <option value="in-progress">Currently on shift</option>
                  <option value="not-checked-in">Not checked in</option>
                </select>
              </div>

              <div className="table-card">
                <div className="table-responsive">
                  <table>
                    <thead>
                      <tr>
                        <th>Shift Date</th>
                        <th>Employee</th>
                        <th>Duty Site</th>
                        <th>Scheduled Time</th>
                        <th>Check In</th>
                        <th>Check Out</th>
                        <th>Status</th>
                        <th>GPS Location</th>
                      </tr>
                    </thead>
                    <tbody>
                      {attendanceLoading ? (
                        <tr><td colSpan={8}>Loading attendance records...</td></tr>
                      ) : filteredAttendance.length === 0 ? (
                        <tr>
                          <td colSpan={8}>
                            {attendance.length === 0
                              ? "No attendance records have been recorded yet."
                              : "No attendance records match the selected filters."}
                          </td>
                        </tr>
                      ) : (
                        filteredAttendance.map(item => {
                          const checkedIn = Boolean(item.check_in_time);
                          const checkedOut = Boolean(item.check_out_time);
                          const statusLabel = checkedOut ? "CHECKED OUT" : checkedIn ? (item.attendance_status || "PRESENT") : (item.attendance_status || "NOT CHECKED IN");
                          const checkInGps = item.check_in_latitude != null && item.check_in_longitude != null
                            ? `${Number(item.check_in_latitude).toFixed(5)}, ${Number(item.check_in_longitude).toFixed(5)}`
                            : "";
                          const checkOutGps = item.check_out_latitude != null && item.check_out_longitude != null
                            ? `${Number(item.check_out_latitude).toFixed(5)}, ${Number(item.check_out_longitude).toFixed(5)}`
                            : "";
                          return (
                            <tr key={item.rota_id}>
                              <td>{formatAttendanceDate(item.shift_date)}</td>
                              <td>
                                <strong>{item.full_name}</strong>
                                <small className="muted-text">{item.employee_number}</small>
                              </td>
                              <td>{item.site_location}</td>
                              <td>{String(item.start_time).slice(0, 5)} – {String(item.end_time).slice(0, 5)}</td>
                              <td>{formatAttendanceTime(item.check_in_time)}</td>
                              <td>{formatAttendanceTime(item.check_out_time)}</td>
                              <td>
                                <span className={`status ${checkedOut ? "active" : checkedIn ? "active" : "inactive"}`}>
                                  {String(statusLabel).replaceAll("_", " ")}
                                </span>
                              </td>
                              <td>
                                {checkInGps && <div><small>In: {checkInGps}</small></div>}
                                {checkOutGps && <div><small>Out: {checkOutGps}</small></div>}
                                {!checkInGps && !checkOutGps && "—"}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
              <p className="muted-text">GPS coordinates are shown when recorded. This page displays server-saved attendance; offline events appear here after successful synchronisation.</p>
            </section>
          )}


{/* INCIDENT REPORTS */}
{page === "Incident Reports" && (
  <section>
    <div className="page-heading">
      <div>
        <h1>Incident Reports</h1>
        <p className="muted-text">
          Incident reports submitted through the SecureForce mobile application.
        </p>
      </div>

      <button
        className="outline-button"
        onClick={() => setIncidentRefreshKey(value => value + 1)}
        disabled={incidentLoading}
      >
        <RefreshCw size={16} />
        {incidentLoading ? "Refreshing..." : "Refresh"}
      </button>
    </div>

    {incidentError && (
      <div className="error-message">{incidentError}</div>
    )}

    <div className="stats-grid">
      <div className="stat-card">
        <div className="stat-label">Total Incident Reports</div>
        <FileText size={21} />
        <div className="stat-value">{incidentReports.length}</div>
      </div>
    </div>

    <div className="table-card">
      <div className="table-responsive">
        <table>
          <thead>
            <tr>
              <th>Reported By</th>
              <th>Category</th>
              <th>Description</th>
              <th>Occurred At</th>
              <th>GPS Location</th>
              <th>Status</th>
            </tr>
          </thead>

          <tbody>
            {incidentLoading ? (
              <tr>
                <td colSpan={6}>Loading incident reports...</td>
              </tr>
            ) : incidentReports.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  No incident reports have been submitted.
                </td>
              </tr>
            ) : (
              incidentReports.map(item => (
                <tr key={item.incident_id}>
                  <td>
                    <strong>{item.reported_by || "Guard account"}</strong>
                    <small className="muted-text">
                      #{item.incident_id}
                    </small>
                  </td>

                  <td>{item.category}</td>

                  <td>{item.description}</td>

                  <td>
                    {item.occurred_at
                      ? new Date(item.occurred_at).toLocaleString()
                      : "—"}
                  </td>

                  <td>
                    {item.latitude != null && item.longitude != null ? (
                      <a
                        href={`https://www.google.com/maps?q=${item.latitude},${item.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <MapPin size={14} />
                        View Map
                      </a>
                    ) : (
                      "Not available"
                    )}
                  </td>

                  <td>
                    <span className="status-pill">
                      {item.status.replaceAll("_", " ")}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  </section>
)}


          {page === "Payroll" && <Payroll />}

          {/* REPORTS */}
          {page === "Reports" && (
            <section>
              <div className="page-heading">
                <h1>Reports</h1>
                <div className="toolbar">
                  <label htmlFor="report-month">Report month</label>
                  <input
                    id="report-month"
                    type="month"
                    value={reportMonth}
                    onChange={event => setReportMonth(event.target.value)}
                  />
                </div>
              </div>
              {reportError && <div className="error-message">{reportError}</div>}
              <div className="report-grid">
                {[
                  { type: "staff", title: "Staff Report" },
                  { type: "attendance", title: "Attendance Report" },
                  { type: "rota", title: "Rota Report" },
                  { type: "payroll", title: "Payroll Report" },
                ].map(report => (
                  <div className="report-card" key={report.type}>
                    <FileText size={27} />
                    <h3>{report.title}</h3>
                    <p>Generate and download live {report.title.toLowerCase()} data.</p>
                    <button
                      className="outline-button"
                      onClick={() => void exportReport(report.type, report.title)}
                      disabled={reportBusyType !== null}
                    >
                      <Download size={16} />
                      {reportBusyType === report.type ? "Preparing..." : "Export CSV"}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}


          {/* NOTIFICATIONS */}
          {page === "Notifications" && (
            <section>
              <div className="page-heading">
                <h1>Notifications</h1>
                <div className="toolbar">
                  <button className="outline-button" onClick={() => void loadNotifications()} disabled={notificationsLoading}>
                    <RefreshCw size={16} /> {notificationsLoading ? "Refreshing..." : "Refresh"}
                  </button>
                  <button
                    className="primary-button"
                    onClick={() => void markAllNotificationsRead()}
                    disabled={notificationBusy || notifications.every(item => item.is_read) || notifications.length === 0}
                  >
                    <Check size={16} /> Mark All as Read
                  </button>
                </div>
              </div>
              {notificationsError && <div className="error-message">{notificationsError}</div>}
              <div className="table-card notification-list">
                {notificationsLoading ? (
                  <p>Loading notifications...</p>
                ) : notifications.length === 0 ? (
                  <p>No notifications have been recorded.</p>
                ) : (
                  notifications.map(item => (
                    <div className={`notification-row ${item.is_read ? "read" : "unread"}`} key={item.notification_id}>
                      <Bell size={19} />
                      <div className="notification-content">
                        <strong>{item.title}</strong>
                        <p>{item.message}</p>
                        <small>{new Date(item.created_at).toLocaleString()} · {item.event_type.replaceAll("_", " ")}</small>
                      </div>
                      {!item.is_read && (
                        <button
                          className="outline-button"
                          onClick={() => void markNotificationRead(item.notification_id)}
                          disabled={notificationBusy}
                        >
                          <Check size={15} /> Mark Read
                        </button>
                      )}
                      {item.is_read && <span className="status-pill status-success">Read</span>}
                    </div>
                  ))
                )}
              </div>
            </section>
          )}


          {/* SETTINGS */}
          {page === "Settings" && (
            <section>
              <div className="page-heading">
                <h1>Settings</h1>
                <button className="outline-button" onClick={() => void loadSystemSettings()} disabled={settingsLoading || settingsSaving}>
                  <RefreshCw size={16} /> Refresh
                </button>
              </div>
              <form className="settings-card" onSubmit={saveSystemSettings}>
                <h3>System Settings</h3>
                <p>Manage the system name and organization displayed by SecureForce.</p>
                {settingsLoading ? (
                  <p>Loading saved settings...</p>
                ) : (
                  <>
                    <label htmlFor="system-name">System Name</label>
                    <input
                      id="system-name"
                      value={systemSettings.system_name}
                      onChange={event => setSystemSettings(current => ({ ...current, system_name: event.target.value }))}
                      maxLength={100}
                      required
                    />
                    <label htmlFor="organization-name">Organization</label>
                    <input
                      id="organization-name"
                      value={systemSettings.organization}
                      onChange={event => setSystemSettings(current => ({ ...current, organization: event.target.value }))}
                      maxLength={150}
                      required
                    />
                    {settingsError && <div className="error-message">{settingsError}</div>}
                    {settingsSuccess && <div className="success-message">{settingsSuccess}</div>}
                    <button className="primary-button" type="submit" disabled={settingsSaving}>
                      {settingsSaving ? "SAVING..." : "Save Settings"}
                    </button>
                  </>
                )}
              </form>
            </section>
          )}

        </div>
      </main>

      {/* ADD STAFF MODAL */}
      {showAddStaff && (
        <div
          className="modal-backdrop"
          onClick={() => setShowAddStaff(false)}
        >
          <form
  className="modal-card"
  onSubmit={editingStaff ? updateStaff : addStaff}
            onClick={e => e.stopPropagation()}
          >
            <div className="modal-heading">
              <h2>{editingStaff ? "Edit Staff Member" : "Add Staff Member"}</h2>
              <button
                type="button"
                onClick={() => setShowAddStaff(false)}
              >
                <X />
              </button>
            </div>

            <label>Employee Number</label>
            <input
              required
              value={newStaff.employee_number}
              onChange={e =>
                setNewStaff({
                  ...newStaff,
                  employee_number: e.target.value
                })
              }
              placeholder="e.g. SF006"
            />

            <label>Full Name</label>
            <input
              required
              value={newStaff.full_name}
              onChange={e =>
                setNewStaff({
                  ...newStaff,
                  full_name: e.target.value
                })
              }
              placeholder="Enter full name"
            />

            <label>Phone Number</label>
            <input
              value={newStaff.phone}
              onChange={e =>
                setNewStaff({
                  ...newStaff,
                  phone: e.target.value
                })
              }
              placeholder="Enter phone number"
            />

            <label>Email Address</label>
            <input
              type="email"
              value={newStaff.email}
              onChange={e =>
                setNewStaff({
                  ...newStaff,
                  email: e.target.value
                })
              }
              placeholder="Enter email address"
            />

            <label>Address</label>
            <input
              value={newStaff.address}
              onChange={e =>
                setNewStaff({
                  ...newStaff,
                  address: e.target.value
                })
              }
              placeholder="Enter address"
            />

            {staffError && (
              <div className="error-message">{staffError}</div>
            )}

            <button
              className="primary-button"
              type="submit"
              disabled={staffSaving}
            >
              {staffSaving
  ? "SAVING..."
  : editingStaff
    ? "Update Staff"
    : "Add Staff"}
            </button>
          </form>
        </div>
      )}
      {/* CREATE ROTA MODAL */}
{showCreateRota && (
  <div
    className="modal-backdrop"
    onClick={() => setShowCreateRota(false)}
  >
    <form
      className="modal-card"
      onSubmit={editingRota ? updateRota : addRota}
      onClick={e => e.stopPropagation()}
    >
      <div className="modal-heading">
        <h2>{editingRota ? "Edit Shift" : "Create New Shift"}</h2>
        <button
          type="button"
          onClick={() => {
  setShowCreateRota(false);
  setEditingRota(null);
}}
        >
          <X />
        </button>
      </div>

      <label>Assign Staff Member</label>
      <select
        required
        value={newRota.staff_id}
        onChange={e =>
          setNewRota({
            ...newRota,
            staff_id: e.target.value
          })
        }
      >
        <option value="">Select staff member</option>
        {staff
          .filter(member => member.status === "Active")
          .map(member => (
            <option key={member.id} value={member.id}>
              {member.name} ({member.employeeNumber})
            </option>
          ))}
      </select>

      <label>Shift Date</label>
      <input
        type="date"
        required
        value={newRota.shift_date}
        onChange={e =>
          setNewRota({
            ...newRota,
            shift_date: e.target.value
          })
        }
      />

      <label>Start Time</label>
      <input
        type="time"
        required
        value={newRota.start_time}
        onChange={e =>
          setNewRota({
            ...newRota,
            start_time: e.target.value
          })
        }
      />

      <label>End Time</label>
      <input
        type="time"
        required
        value={newRota.end_time}
        onChange={e =>
          setNewRota({
            ...newRota,
            end_time: e.target.value
          })
        }
      />

      <label>Duty Site Name / Address</label>
<input
  required
  value={newRota.site_location}
  onChange={e =>
    setNewRota({
      ...newRota,
      site_location: e.target.value
    })
  }
  placeholder="e.g. Main Gate, Colombo"
/>

<label>Select Duty Site on Map</label>

<LocationPicker
  initialPosition={
    newRota.site_latitude !== null &&
    newRota.site_longitude !== null
      ? [newRota.site_latitude, newRota.site_longitude]
      : undefined
  }
  onLocationSelect={(location) =>
    setNewRota(current => ({
      ...current,
      site_location:
        current.site_location || location.address,
      site_latitude: location.latitude,
      site_longitude: location.longitude,
    }))
  }
/>

      <label>Notes</label>
      <input
        value={newRota.notes}
        onChange={e =>
          setNewRota({
            ...newRota,
            notes: e.target.value
          })
        }
        placeholder="Optional shift notes"
      />

      {rotaError && (
        <div className="error-message">{rotaError}</div>
      )}

      <button
        className="primary-button"
        type="submit"
        disabled={rotaSaving}
      >
        {rotaSaving ? "SAVING..." : editingRota
    ? "Update Shift": "Create Shift"}
      </button>
    </form>
  </div>
)}
  </div>
  );
}

// DASHBOARD - all figures are calculated from live staff and rota records.
function Dashboard({ staff, rota, staffLoading, rotaLoading, onRefresh }: { staff: Staff[]; rota: RotaShift[]; staffLoading: boolean; rotaLoading: boolean; onRefresh: () => void }) {
  const today = new Date();
  const dateKey = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,"0")}-${String(today.getDate()).padStart(2,"0")}`;
  const todayShifts = rota.filter((item) => String(item.shift_date).slice(0,10) === dateKey && item.shift_status?.toUpperCase() !== "CANCELLED");
  const pending = todayShifts.filter((item) => item.shift_status?.toUpperCase() === "SCHEDULED").length;
  const active = todayShifts.filter((item) => item.shift_status?.toUpperCase() === "IN_PROGRESS").length;
  const completed = todayShifts.filter((item) => item.shift_status?.toUpperCase() === "COMPLETED").length;
  const upcoming = rota.filter((item) => { const start = new Date(`${String(item.shift_date).slice(0,10)}T${String(item.start_time).slice(0,8)}`); return start >= today && item.shift_status?.toUpperCase() !== "CANCELLED"; }).sort((a,b) => new Date(`${String(a.shift_date).slice(0,10)}T${a.start_time}`).getTime()-new Date(`${String(b.shift_date).slice(0,10)}T${b.start_time}`).getTime()).slice(0,5);
  const loading = staffLoading || rotaLoading;
  return (
    <section>
      <div className="page-heading"><h1>Dashboard</h1><p>Live operational overview · {today.toLocaleDateString()}</p><button className="outline-button" onClick={onRefresh} disabled={loading}><RefreshCw size={16} /> {loading ? "Refreshing..." : "Refresh"}</button></div>
      {loading && <p>Loading live dashboard data...</p>}
      <div className="stats-grid">
        {[["Total Staff", String(staff.length), Users],["Active Staff", String(staff.filter((p) => p.status === "Active").length), CheckCircle2],["Shifts Today", String(todayShifts.length), Clock],["Upcoming Shifts", String(upcoming.length), CalendarDays]].map(([label,value,Icon]) => { const I = Icon as typeof Users; return <div className="stat-card" key={label as string}><div className="stat-label">{label as string}</div><I size={21}/><div className="stat-value">{value as string}</div></div>; })}
      </div>
      <div className="dashboard-grid">
        <div className="panel"><h3>Today's Shift Status</h3><div className="chart-legend"><p><i className="dot blue"/> Scheduled <strong>{pending}</strong></p><p><i className="dot green"/> In progress <strong>{active}</strong></p><p><i className="dot yellow"/> Completed <strong>{completed}</strong></p><p><i className="dot red"/> Cancelled <strong>{todayShifts.length === 0 ? 0 : rota.filter((item) => String(item.shift_date).slice(0,10) === dateKey && item.shift_status?.toUpperCase() === "CANCELLED").length}</strong></p></div></div>
        <div className="panel"><h3>Next Scheduled Shifts</h3>{upcoming.length === 0 ? <p>No upcoming shifts are scheduled.</p> : upcoming.map((item) => <div className="activity-row" key={item.rota_id}><CalendarDays size={17}/><span>{item.full_name} · {item.site_location}</span><small>{new Date(item.shift_date).toLocaleDateString()} {String(item.start_time).slice(0,5)}</small></div>)}</div>
      </div>
      {!loading && staff.length === 0 && <div className="panel"><p>No staff records found yet. Add real staff members in Staff Management to populate the dashboard.</p></div>}
      {!loading && rota.length === 0 && <div className="panel"><p>No rota records found yet. Create shifts in Rota Management to populate operational statistics.</p></div>}
    </section>
  );
}

// PAYROLL

function Payroll() {
  type SalaryProfile = {
    staff_id: number;
    employee_number: string;
    full_name: string;
    employment_status: string;
    salary_profile_id: number | null;
    monthly_basic_salary: string;
    shift_allowance_rate: string;
    overtime_hourly_rate: string;
  };

  type SalaryDraft = {
    monthly_basic_salary: string;
    shift_allowance_rate: string;
    overtime_hourly_rate: string;
  };

  type AdjustmentDraft = {
    shift_count: string;
    overtime_hours: string;
    other_allowances: string;
    deductions: string;
  };

  type PayrollItem = {
    payroll_item_id: number;
    employee_number: string;
    full_name: string;
    basic_salary: string;
    shift_count: number;
    shift_allowance: string;
    overtime_hours: string;
    overtime_pay: string;
    other_allowances: string;
    deductions: string;
    gross_pay: string;
    net_pay: string;
  };

  const [month, setMonth] = useState(
    new Date().toLocaleDateString("en-CA").slice(0, 7)
  );

  const [profiles, setProfiles] = useState<SalaryProfile[]>([]);
  const [salaryDrafts, setSalaryDrafts] = useState<
    Record<number, SalaryDraft>
  >({});
  const [adjustmentDrafts, setAdjustmentDrafts] = useState<
    Record<number, AdjustmentDraft>
  >({});

  const [payrollItems, setPayrollItems] = useState<PayrollItem[]>([]);
  const [payrollRun, setPayrollRun] = useState<any>(null);
  const [totals, setTotals] = useState({
    basic_salary: 0,
    allowances: 0,
    deductions: 0,
    net_pay: 0,
  });

  const [loading, setLoading] = useState(true);
  const [savingProfileId, setSavingProfileId] = useState<number | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const getToken = () =>
    localStorage.getItem("secureforce_token") ||
    sessionStorage.getItem("secureforce_token");

  const money = (value: string | number) =>
    `Rs. ${Number(value || 0).toLocaleString("en-LK", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const loadProfiles = async () => {
    try {
      const token = getToken();

      if (!token) {
        setError("Please log in again to access payroll.");
        return;
      }

      const response = await fetch(`${API_URL}/api/payroll/profiles`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load salary profiles");
      }

      setProfiles(data.profiles || []);

      const salaryValues: Record<number, SalaryDraft> = {};
      const adjustmentValues: Record<number, AdjustmentDraft> = {};

      data.profiles.forEach((profile: SalaryProfile) => {
        salaryValues[profile.staff_id] = {
          monthly_basic_salary: profile.monthly_basic_salary || "0",
          shift_allowance_rate: profile.shift_allowance_rate || "0",
          overtime_hourly_rate: profile.overtime_hourly_rate || "0",
        };

        adjustmentValues[profile.staff_id] = {
          shift_count: "0",
          overtime_hours: "0",
          other_allowances: "0",
          deductions: "0",
        };
      });

      setSalaryDrafts(salaryValues);
      setAdjustmentDrafts(adjustmentValues);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load salary profiles"
      );
    }
  };

  const loadPayroll = async () => {
    setLoading(true);

    try {
      const token = getToken();

      if (!token) {
        setError("Please log in again to access payroll.");
        return;
      }

      const response = await fetch(
        `${API_URL}/api/payroll?month=${month}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load payroll");
      }

      setPayrollRun(data.payroll);
      setPayrollItems(data.items || []);
      setTotals(
        data.totals || {
          basic_salary: 0,
          allowances: 0,
          deductions: 0,
          net_pay: 0,
        }
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load payroll"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProfiles();
  }, []);

  useEffect(() => {
    void loadPayroll();
  }, [month]);

  const updateSalaryDraft = (
    staffId: number,
    field: keyof SalaryDraft,
    value: string
  ) => {
    setSalaryDrafts((current) => ({
      ...current,
      [staffId]: {
        ...current[staffId],
        [field]: value,
      },
    }));
  };

  const updateAdjustment = (
    staffId: number,
    field: keyof AdjustmentDraft,
    value: string
  ) => {
    setAdjustmentDrafts((current) => ({
      ...current,
      [staffId]: {
        ...current[staffId],
        [field]: value,
      },
    }));
  };

  const saveProfile = async (staffId: number) => {
    setSavingProfileId(staffId);
    setError("");
    setSuccess("");

    try {
      const token = getToken();
      const draft = salaryDrafts[staffId];

      if (!token || !draft) {
        throw new Error("Please log in again and try once more.");
      }

      const values = Object.values(draft).map(Number);

      if (values.some((value) => !Number.isFinite(value) || value < 0)) {
        throw new Error("Enter valid non-negative salary amounts.");
      }

      const response = await fetch(
        `${API_URL}/api/payroll/profiles/${staffId}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            monthly_basic_salary: Number(draft.monthly_basic_salary),
            shift_allowance_rate: Number(draft.shift_allowance_rate),
            overtime_hourly_rate: Number(draft.overtime_hourly_rate),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to save salary profile");
      }

      setSuccess("Salary profile saved successfully.");
      await loadProfiles();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save salary profile"
      );
    } finally {
      setSavingProfileId(null);
    }
  };

  const generatePayroll = async () => {
    setGenerating(true);
    setError("");
    setSuccess("");

    try {
      const token = getToken();

      if (!token) {
        throw new Error("Please log in again to generate payroll.");
      }

      const missingProfiles = profiles.filter(
        (profile) => !profile.salary_profile_id
      );

      if (missingProfiles.length > 0) {
        throw new Error(
          "Please save salary profiles for all active employees first."
        );
      }

      const adjustments = profiles.map((profile) => {
        const draft = adjustmentDrafts[profile.staff_id];

        return {
          staff_id: profile.staff_id,
          shift_count: Number(draft?.shift_count || 0),
          overtime_hours: Number(draft?.overtime_hours || 0),
          other_allowances: Number(draft?.other_allowances || 0),
          deductions: Number(draft?.deductions || 0),
        };
      });

      for (const adjustment of adjustments) {
        if (
          Object.values(adjustment).some(
            (value) =>
              typeof value === "number" &&
              (!Number.isFinite(value) || value < 0)
          )
        ) {
          throw new Error("Enter valid non-negative payroll adjustments.");
        }
      }

      const response = await fetch(
        `${API_URL}/api/payroll/generate`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            payroll_month: month,
            adjustments,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to generate payroll");
      }

      setSuccess("Monthly payroll generated successfully.");
      await loadPayroll();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to generate payroll"
      );
    } finally {
      setGenerating(false);
    }
  };

  const missingProfiles = profiles.filter(
    (profile) => !profile.salary_profile_id
  );

  return (
    <section>
      <div className="page-heading">
        <h1>Payroll Overview</h1>

        <div className="toolbar">
          <input
            type="month"
            value={month}
            onChange={(event) => setMonth(event.target.value)}
          />

          <button
            className="primary-button"
            onClick={generatePayroll}
            disabled={
              generating ||
              loading ||
              payrollRun !== null ||
              profiles.length === 0 ||
              missingProfiles.length > 0
            }
          >
            {generating ? "Generating..." : "Generate Payroll"}
          </button>
        </div>
      </div>

      {error && <div className="error-message">{error}</div>}
      {success && <div className="success-message">{success}</div>}

      <div className="payroll-stats">
        {[
          ["Total Basic Salary", money(totals.basic_salary)],
          ["Total Allowances", money(totals.allowances)],
          ["Total Deductions", money(totals.deductions)],
          ["Net Payable", money(totals.net_pay)],
        ].map(([label, value]) => (
          <div className="stat-card" key={label}>
            <span className="stat-label">{label}</span>
            <strong className="money">{value}</strong>
          </div>
        ))}
      </div>

      <div className="table-card">
        <h3 className="table-title">Employee Salary Profiles</h3>

        {loading ? (
          <p>Loading salary profiles...</p>
        ) : profiles.length === 0 ? (
          <p>No active staff members found.</p>
        ) : (
          <div className="table-responsive">
            <table>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Basic Salary (Rs.)</th>
                  <th>Shift Rate (Rs.)</th>
                  <th>OT Rate (Rs./hr)</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {profiles.map((profile) => {
                  const draft = salaryDrafts[profile.staff_id];

                  return (
                    <tr key={profile.staff_id}>
                      <td>
                        <strong>{profile.full_name}</strong>
                        <br />
                        <small>{profile.employee_number}</small>
                      </td>

                      <td>
                        <input
                          type="number"
                          min="0"
                          value={draft?.monthly_basic_salary ?? ""}
                          onChange={(event) =>
                            updateSalaryDraft(
                              profile.staff_id,
                              "monthly_basic_salary",
                              event.target.value
                            )
                          }
                        />
                      </td>

                      <td>
                        <input
                          type="number"
                          min="0"
                          value={draft?.shift_allowance_rate ?? ""}
                          onChange={(event) =>
                            updateSalaryDraft(
                              profile.staff_id,
                              "shift_allowance_rate",
                              event.target.value
                            )
                          }
                        />
                      </td>

                      <td>
                        <input
                          type="number"
                          min="0"
                          value={draft?.overtime_hourly_rate ?? ""}
                          onChange={(event) =>
                            updateSalaryDraft(
                              profile.staff_id,
                              "overtime_hourly_rate",
                              event.target.value
                            )
                          }
                        />
                      </td>

                      <td>
                        <button
                          className="primary-button"
                          onClick={() => saveProfile(profile.staff_id)}
                          disabled={savingProfileId === profile.staff_id}
                        >
                          {savingProfileId === profile.staff_id
                            ? "Saving..."
                            : "Save"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="table-card">
        <h3 className="table-title">Monthly Payroll Adjustments</h3>
        <p>
          Enter verified worked shifts, overtime hours, additional allowances
          and deductions for each employee.
        </p>

        <div className="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Employee</th>
                <th>Completed Shifts</th>
                <th>OT Hours</th>
                <th>Other Allowances (Rs.)</th>
                <th>Deductions (Rs.)</th>
              </tr>
            </thead>

            <tbody>
              {profiles.map((profile) => {
                const draft = adjustmentDrafts[profile.staff_id];

                return (
                  <tr key={profile.staff_id}>
                    <td>{profile.full_name}</td>

                    {(
                      [
                        "shift_count",
                        "overtime_hours",
                        "other_allowances",
                        "deductions",
                      ] as const
                    ).map((field) => (
                      <td key={field}>
                        <input
                          type="number"
                          min="0"
                          step={field === "overtime_hours" ? "0.5" : "1"}
                          value={draft?.[field] ?? "0"}
                          onChange={(event) =>
                            updateAdjustment(
                              profile.staff_id,
                              field,
                              event.target.value
                            )
                          }
                        />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {missingProfiles.length > 0 && (
          <p>
            Save salary profiles for all active employees before generating
            payroll.
          </p>
        )}
      </div>

      <div className="table-card">
        <h3 className="table-title">Generated Payroll Summary</h3>

        {loading ? (
          <p>Loading payroll records...</p>
        ) : payrollRun === null ? (
          <p>No payroll has been generated for {month}.</p>
        ) : (
          <>
            <p>
              Payroll status: <strong>{payrollRun.payroll_status}</strong>
            </p>

            <div className="table-responsive">
              <table>
                <thead>
                  <tr>
                    <th>Employee ID</th>
<th>Staff Name</th>
<th>Basic Salary</th>
<th>Completed Shifts</th>
<th>Shift Allowance</th>
<th>OT Hours</th>
<th>Overtime Pay</th>
<th>Other Allowances</th>
<th>Deductions</th>
<th>Net Pay</th>
                  </tr>
                </thead>

                <tbody>
                  {payrollItems.map((item) => (
                    <tr key={item.payroll_item_id}>
                      <td>{item.employee_number}</td>
<td>{item.full_name}</td>
<td>{money(item.basic_salary)}</td>
<td>{item.shift_count}</td>
<td>{money(item.shift_allowance)}</td>
<td>{Number(item.overtime_hours).toFixed(1)}</td>
<td>{money(item.overtime_pay)}</td>
<td>{money(item.other_allowances)}</td>
<td>{money(item.deductions)}</td>
<td>
  <strong>{money(item.net_pay)}</strong>
</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </section>
  );
}


export default App;
