
import { useEffect, useState } from "react";
import {
  ShieldCheck, LayoutDashboard, Users, CalendarDays,
  CalendarRange, Wallet, FileText, Bell, Settings,
  LogOut, Search, Plus, ChevronLeft, ChevronRight,
  Trash2, Eye, Pencil, Menu, X, LockKeyhole,
  Mail, Clock, CheckCircle2, AlertCircle,
  Download, UserRound, EyeOff
} from "lucide-react";
import "./App.css";
import LocationPicker from "./components/LocationPicker";

const API_URL = "http://localhost:5000";

type Page =
  | "Dashboard" | "Staff" | "Rota Management"
  | "Schedules" | "Payroll" | "Reports"
  | "Notifications" | "Settings";

type Staff = {
  id: string;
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

const navItems = [
  { name: "Dashboard", icon: LayoutDashboard },
  { name: "Staff", icon: Users },
  { name: "Rota Management", icon: CalendarDays },
  { name: "Schedules", icon: CalendarRange },
  { name: "Payroll", icon: Wallet },
  { name: "Reports", icon: FileText },
  { name: "Notifications", icon: Bell },
  { name: "Settings", icon: Settings },
] as const;


type ReportType = "staff" | "attendance" | "rota" | "payroll";

function Reports() {
  const [reportType, setReportType] = useState<ReportType>("staff");
  const [month, setMonth] = useState(
    new Date().toISOString().slice(0, 7)
  );
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const reportOptions: {
    type: ReportType;
    title: string;
    description: string;
  }[] = [
    {
      type: "staff",
      title: "Staff Report",
      description: "View registered staff members and employment details.",
    },
    {
      type: "attendance",
      title: "Attendance Report",
      description: "Review staff attendance records.",
    },
    {
      type: "rota",
      title: "Rota Report",
      description: "Review scheduled shifts and assignments.",
    },
    {
      type: "payroll",
      title: "Payroll Report",
      description: "Review payroll and salary information.",
    },
  ];

  useEffect(() => {
    async function loadReport() {
      setLoading(true);
      setError("");
      setRows([]);

      const token =
        localStorage.getItem("secureforce_token") ||
        sessionStorage.getItem("secureforce_token");

      if (!token) {
        setError("Your login session has expired. Please log in again.");
        setLoading(false);
        return;
      }

      try {
        const response = await fetch(
          `${API_URL}/api/reports/${reportType}?month=${month}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load report.");
        }

        const reportRows =
          data.rows ??
          data.records ??
          data.data ??
          [];

        if (!Array.isArray(reportRows)) {
          throw new Error("Unexpected report data received.");
        }

        setRows(reportRows);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load report."
        );
      } finally {
        setLoading(false);
      }
    }

    void loadReport();
  }, [reportType, month]);

  function exportCSV() {
    if (rows.length === 0) return;

    const columns = Object.keys(rows[0]);

    const escapeCSV = (value: unknown) => {
      const text =
        value === null || value === undefined
          ? ""
          : typeof value === "object"
            ? JSON.stringify(value)
            : String(value);

      return `"${text.replace(/"/g, '""')}"`;
    };

    const csv = [
      columns.map(escapeCSV).join(","),
      ...rows.map((row) =>
        columns.map((column) => escapeCSV(row[column])).join(",")
      ),
    ].join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `secureforce-${reportType}-report-${month}.csv`;
    link.click();

    URL.revokeObjectURL(url);
  }

  const selectedReport = reportOptions.find(
    (report) => report.type === reportType
  );

  return (
    <section>
      <div className="page-heading">
        <h1>Reports</h1>
      </div>

      <div className="report-grid">
        {reportOptions.map((report) => (
          <div className="report-card" key={report.type}>
            <FileText size={27} />
            <h3>{report.title}</h3>
            <p>{report.description}</p>

            <button
              className="outline-button"
              onClick={() => setReportType(report.type)}
            >
              View Report
            </button>
          </div>
        ))}
      </div>

      <div className="toolbar" style={{ marginTop: "24px" }}>
        <strong>{selectedReport?.title}</strong>

        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
        />

        <button
          className="outline-button"
          onClick={exportCSV}
          disabled={loading || rows.length === 0}
        >
          <Download size={16} /> Export CSV
        </button>
      </div>

      {error && (
        <div className="error-message">{error}</div>
      )}

      <div className="table-card">
        {loading ? (
          <p style={{ padding: "20px" }}>Loading report...</p>
        ) : error ? null : rows.length === 0 ? (
          <p style={{ padding: "20px" }}>
            No records found for this report and selected month.
          </p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table>
              <thead>
                <tr>
                  {Object.keys(rows[0]).map((column) => (
                    <th key={column}>
                      {column
                        .replace(/_/g, " ")
                        .replace(/\b\w/g, (letter) => letter.toUpperCase())}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {rows.map((row, index) => (
                  <tr key={index}>
                    {Object.keys(rows[0]).map((column) => (
                      <td key={column}>
                        {row[column] === null ||
                        row[column] === undefined
                          ? "—"
                          : typeof row[column] === "object"
                            ? JSON.stringify(row[column])
                            : String(row[column])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {!loading && !error && (
        <p style={{ marginTop: "12px", color: "#64748b" }}>
          Total records: {rows.length}
        </p>
      )}
    </section>
  );
}


type ApiNotification = {
  notification_id: number;
  title: string;
  message: string;
  event_type: string;
  is_read: boolean;
  created_at: string;
};

function Notifications() {
  const [notifications, setNotifications] = useState<ApiNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updating, setUpdating] = useState<number | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const getToken = () =>
    localStorage.getItem("secureforce_token") ||
    sessionStorage.getItem("secureforce_token");

  async function loadNotifications() {
    setLoading(true);
    setError("");

    try {
      const token = getToken();

      if (!token) {
        throw new Error("Please log in again.");
      }

      const response = await fetch(`${API_URL}/api/notifications`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load notifications.");
      }

      setNotifications(data.notifications || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load notifications."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadNotifications();
  }, []);

  async function markAsRead(id: number) {
    setUpdating(id);
    setError("");

    try {
      const token = getToken();

      const response = await fetch(
        `${API_URL}/api/notifications/${id}/read`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to update notification.");
      }

      setNotifications((current) =>
        current.map((item) =>
          item.notification_id === id
            ? { ...item, is_read: true }
            : item
        )
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update notification."
      );
    } finally {
      setUpdating(null);
    }
  }

  async function markAllAsRead() {
    setMarkingAll(true);
    setError("");

    try {
      const token = getToken();

      const response = await fetch(
        `${API_URL}/api/notifications/read-all`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to mark notifications as read.");
      }

      setNotifications((current) =>
        current.map((item) => ({ ...item, is_read: true }))
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update notifications."
      );
    } finally {
      setMarkingAll(false);
    }
  }

  const unreadCount = notifications.filter(
    (item) => !item.is_read
  ).length;

  return (
    <section>
      <div className="page-heading">
        <h1>Notifications</h1>

        <button
          className="outline-button"
          onClick={markAllAsRead}
          disabled={markingAll || unreadCount === 0}
        >
          {markingAll ? "Updating..." : "Mark All as Read"}
        </button>
      </div>

      {error && (
        <div className="error-message">{error}</div>
      )}

      <div className="table-card notification-list">
        {loading ? (
          <p style={{ padding: "20px" }}>Loading notifications...</p>
        ) : notifications.length === 0 ? (
          <p style={{ padding: "20px" }}>
            No notifications available.
          </p>
        ) : (
          notifications.map((item) => (
            <div
              className="notification-row"
              key={item.notification_id}
              style={{
                opacity: item.is_read ? 0.65 : 1,
              }}
            >
              <Bell size={19} />

              <div style={{ flex: 1 }}>
                <strong>{item.title}</strong>
                <p>{item.message}</p>
                <small>
                  {new Date(item.created_at).toLocaleString()}
                </small>
              </div>

              {!item.is_read && (
                <button
                  className="outline-button"
                  disabled={updating === item.notification_id}
                  onClick={() => markAsRead(item.notification_id)}
                >
                  {updating === item.notification_id
                    ? "Updating..."
                    : "Mark as Read"}
                </button>
              )}
            </div>
          ))
        )}
      </div>

      <p style={{ marginTop: "12px", color: "#64748b" }}>
        {unreadCount} unread notification(s)
      </p>
    </section>
  );
}


function SettingsPanel() {
  const [systemName, setSystemName] = useState("SecureForce");
  const [organization, setOrganization] = useState("SST Security Service");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const getToken = () =>
    localStorage.getItem("secureforce_token") ||
    sessionStorage.getItem("secureforce_token");

  useEffect(() => {
    async function loadSettings() {
      const token = getToken();

      if (!token) {
        setError("Please log in again.");
        setLoading(false);
        return;
      }

      try {
        const response = await fetch(`${API_URL}/api/settings`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load settings.");
        }

        setSystemName(data.settings?.system_name || "SecureForce");
        setOrganization(
          data.settings?.organization || "SST Security Service"
        );
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Unable to load settings."
        );
      } finally {
        setLoading(false);
      }
    }

    loadSettings();
  }, []);

  async function saveSettings() {
    setError("");
    setSuccess("");

    const token = getToken();

    if (!token) {
      setError("Please log in again.");
      return;
    }

    if (!systemName.trim() || !organization.trim()) {
      setError("Please enter both the system name and organization.");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch(`${API_URL}/api/settings`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          system_name: systemName.trim(),
          organization: organization.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to save settings.");
      }

      setSystemName(data.settings.system_name);
      setOrganization(data.settings.organization);
      setSuccess("Settings saved successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save settings."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <div className="page-heading">
        <h1>Settings</h1>
      </div>

      <div className="settings-card">
        <h3>System Settings</h3>
        <p>Manage your SecureForce administration preferences.</p>

        {loading ? (
          <p>Loading settings...</p>
        ) : (
          <>
            <div className="settings-field">
              <label htmlFor="system-name">System Name</label>
              <input
                id="system-name"
                type="text"
                value={systemName}
                maxLength={100}
                onChange={(e) => setSystemName(e.target.value)}
                placeholder="Enter system name"
              />
            </div>

            <div className="settings-field">
              <label htmlFor="organization">Organization Name</label>
              <input
                id="organization"
                type="text"
                value={organization}
                maxLength={150}
                onChange={(e) => setOrganization(e.target.value)}
                placeholder="Enter organization name"
              />
            </div>

            {error && <p className="form-error">{error}</p>}
            {success && <p className="form-success">{success}</p>}

            <button
              type="button"
              className="primary-button"
              onClick={saveSettings}
              disabled={saving}
            >
              {saving ? "Saving..." : "Save Settings"}
            </button>
          </>
        )}
      </div>
    </section>
  );
}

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
  // Rota management state
  const [rota, setRota] = useState<RotaShift[]>([]);
  const [scheduleCurrentDate, setScheduleCurrentDate] = useState(
  () => new Date()
);
  const [rotaView, setRotaView] = useState<"Week" | "Month">("Week");

const [rotaCurrentDate, setRotaCurrentDate] = useState<Date>(
  () => new Date()
);
  
// Build the selected Monday-Sunday week
const scheduleDates = Array.from({ length: 7 }, (_, index) => {
  const date = new Date(scheduleCurrentDate);
  date.setHours(0, 0, 0, 0);

  const daysFromMonday = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - daysFromMonday + index);

  return date;
});

// Navigate between weeks
const changeScheduleWeek = (direction: number) => {
  setScheduleCurrentDate((current) => {
    const next = new Date(current);
    next.setDate(next.getDate() + direction * 7);
    return next;
  });
};

// Return to the current week
const goToCurrentScheduleWeek = () => {
  setScheduleCurrentDate(new Date());
};

// Build schedule rows using real rota records
const scheduleRows = Array.from(
  new Map(rota.map((shift) => [shift.staff_id, shift.full_name])).entries()
).map(([staffId, name]) => ({
  staffId,
  name,
  shifts: scheduleDates.map((date) => {
    const dateKey = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("-");

    const dayShifts = rota.filter(
      (shift) =>
        shift.staff_id === staffId &&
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

  // Calculate the selected rota date range
const rotaPeriodStart = new Date(rotaCurrentDate);
rotaPeriodStart.setHours(0, 0, 0, 0);

if (rotaView === "Week") {
  const daysFromMonday = (rotaPeriodStart.getDay() + 6) % 7;
  rotaPeriodStart.setDate(rotaPeriodStart.getDate() - daysFromMonday);
} else {
  rotaPeriodStart.setDate(1);
}

const rotaPeriodEnd = new Date(rotaPeriodStart);

if (rotaView === "Week") {
  rotaPeriodEnd.setDate(rotaPeriodEnd.getDate() + 6);
} else {
  rotaPeriodEnd.setMonth(rotaPeriodEnd.getMonth() + 1);
  rotaPeriodEnd.setDate(0);
}

function dateToKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

const rotaStartKey = dateToKey(rotaPeriodStart);
const rotaEndKey = dateToKey(rotaPeriodEnd);

// Show only shifts within the selected period
const visibleRota = rota.filter((shift) => {
  const shiftDate = String(shift.shift_date).slice(0, 10);
  return shiftDate >= rotaStartKey && shiftDate <= rotaEndKey;
});

// Move between weeks or months
function changeRotaPeriod(direction: number) {
  setRotaCurrentDate((current) => {
    const next = new Date(current);

    if (rotaView === "Week") {
      next.setDate(next.getDate() + direction * 7);
    } else {
      next.setDate(1);
      next.setMonth(next.getMonth() + direction);
    }

    return next;
  });
}

const rotaDateLabel =
  rotaView === "Week"
    ? `${rotaPeriodStart.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })} – ${rotaPeriodEnd.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })}`
    : rotaPeriodStart.toLocaleDateString("en-GB", {
        month: "long",
        year: "numeric",
      });


  // Load staff records from the backend
  useEffect(() => {
    if (!loggedIn || (page !== "Staff" && page !== "Rota Management")) return;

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
  }, [loggedIn, page]);

  useEffect(() => {
  if (
  !loggedIn ||
  (page !== "Rota Management" && page !== "Schedules")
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

  // Search staff
  const filteredStaff = staff.filter(person =>
    `${person.employeeNumber} ${person.name} ${person.phone} ${person.email}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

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
          {page === "Dashboard" && <Dashboard />}

         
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
    type="button"
    className="outline-button"
    onClick={() => changeRotaPeriod(-1)}
    title="Previous period"
  >
    <ChevronLeft size={17} />
  </button>

  <button
    type="button"
    className="outline-button"
    onClick={() => setRotaCurrentDate(new Date())}
    title="Return to current period"
  >
    <CalendarDays size={17} /> {rotaDateLabel}
  </button>

  <button
    type="button"
    className="outline-button"
    onClick={() => changeRotaPeriod(1)}
    title="Next period"
  >
    <ChevronRight size={17} />
  </button>

  <select
    value={rotaView}
    onChange={(e) =>
      setRotaView(e.target.value as "Week" | "Month")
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
                            {new Date(
                              `${shift.shift_date}T00:00:00`
                            ).toLocaleDateString()}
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
                  <button
                    type="button"
                    className="outline-button"
                    onClick={() => changeScheduleWeek(-1)}
                  >
                    Previous
                  </button>

                  <span>
                    {scheduleDates[0].toLocaleDateString("en-GB", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                    {" – "}
                    {scheduleDates[6].toLocaleDateString("en-GB", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>

                  <button
                    type="button"
                    className="outline-button"
                    onClick={goToCurrentScheduleWeek}
                  >
                    Today
                  </button>

                  <button
                    type="button"
                    className="outline-button"
                    onClick={() => changeScheduleWeek(1)}
                  >
                    Next
                  </button>

                  <button
                    type="button"
                    className="outline-button"
                    onClick={() => {
                      const headers = [
                        "Staff",
                        ...scheduleDates.map((date) =>
                          date.toLocaleDateString("en-GB")
                        ),
                      ];

                      const rows = scheduleRows.map((person) => [
                        person.name,
                        ...person.shifts.map((shift) => shift.label),
                      ]);

                      const csv = [headers, ...rows]
                        .map((row) =>
                          row
                            .map(
                              (value) =>
                                `"${String(value).replace(/"/g, '""')}"`
                            )
                            .join(",")
                        )
                        .join("\n");

                      const blob = new Blob([csv], {
                        type: "text/csv;charset=utf-8;",
                      });

                      const url = URL.createObjectURL(blob);
                      const link = document.createElement("a");

                      link.href = url;
                      link.download = `SecureForce-Schedule-${scheduleDates[0]
                        .toISOString()
                        .slice(0, 10)}.csv`;

                      document.body.appendChild(link);
                      link.click();
                      link.remove();
                      URL.revokeObjectURL(url);
                    }}
                  >
                    <Download size={16} /> Export
                  </button>
                </div>
              </div>

              {rotaError && (
                <div className="error-message">{rotaError}</div>
              )}

              <div className="table-card schedule-card">
                <table className="schedule-table">
                  <thead>
                    <tr>
                      <th>Staff</th>

                      {scheduleDates.map((date) => (
                        <th key={date.toISOString()}>
                          {date.toLocaleDateString("en-GB", {
                            weekday: "short",
                            day: "2-digit",
                          })}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {rotaLoading ? (
                      <tr>
                        <td colSpan={8}>Loading staff schedules...</td>
                      </tr>
                    ) : scheduleRows.length === 0 ? (
                      <tr>
                        <td colSpan={8}>
                          No rota shifts found for this week.
                        </td>
                      </tr>
                    ) : (
                      scheduleRows.map((person) => (
                        <tr key={person.staffId}>
                          <td className="name-cell">{person.name}</td>

                          {person.shifts.map((shift, index) => (
                            <td key={index}>
                              <span
                                className={`shift-tag ${shift.className}`}
                              >
                                {shift.label}
                              </span>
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
          {page === "Payroll" && <Payroll />}

          {/* REPORTS */}
{page === "Reports" && <Reports />}
            

          {/* NOTIFICATIONS */}
{page === "Notifications" && <Notifications />}

          {/* SETTINGS */}
{page === "Settings" && <SettingsPanel />}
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
  typeof newRota.site_latitude === "number" &&
  typeof newRota.site_longitude === "number"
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

// DASHBOARD
function Dashboard() {
  type DashboardData = {
    stats: {
      total_staff: number;
      active_staff: number;
      active_shifts_today: number;
      posts_today: number;
      open_attendance: number;
    };
    shift_overview: {
      total: number;
      completed: number;
      ongoing: number;
      upcoming: number;
      cancelled: number;
    };
    recent_activities: {
      activity: string;
      occurred_at: string;
      activity_type: string;
    }[];
  };

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadDashboard() {
      const token =
        localStorage.getItem("secureforce_token") ||
        sessionStorage.getItem("secureforce_token");

      if (!token) {
        setError("Please log in again to access the dashboard.");
        setLoading(false);
        return;
      }

      try {
        const response = await fetch(`${API_URL}/api/dashboard`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load dashboard.");
        }

        setDashboard(data);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;

        setError(
          err instanceof Error ? err.message : "Unable to load dashboard."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadDashboard();

    return () => controller.abort();
  }, []);

  const stats = dashboard?.stats;
  const overview = dashboard?.shift_overview;

  const total = Number(overview?.total || 0);
  const completed = Number(overview?.completed || 0);
  const ongoing = Number(overview?.ongoing || 0);
  const upcoming = Number(overview?.upcoming || 0);
  const cancelled = Number(overview?.cancelled || 0);

  const completedEnd = total ? (completed / total) * 100 : 0;
  const ongoingEnd = total
    ? completedEnd + (ongoing / total) * 100
    : 0;
  const upcomingEnd = total
    ? ongoingEnd + (upcoming / total) * 100
    : 0;

  const donutBackground =
    total > 0
      ? `conic-gradient(
          #2563eb 0% ${completedEnd}%,
          #16a34a ${completedEnd}% ${ongoingEnd}%,
          #eab308 ${ongoingEnd}% ${upcomingEnd}%,
          #dc2626 ${upcomingEnd}% 100%
        )`
      : "#e8edf4";

  const statCards = [
    {
      label: "Total Staff",
      value: stats?.total_staff ?? 0,
      Icon: Users,
    },
    {
      label: "Active Shifts Today",
      value: stats?.active_shifts_today ?? 0,
      Icon: Clock,
    },
    {
      label: "Posts Today",
      value: stats?.posts_today ?? 0,
      Icon: LayoutDashboard,
    },
    {
      label: "Open Attendance",
      value: stats?.open_attendance ?? 0,
      Icon: AlertCircle,
    },
  ];

  return (
    <section>
      <div className="page-heading">
        <h1>Dashboard</h1>
      </div>

      {error && <div className="error-message">{error}</div>}

      <div className="stats-grid">
        {statCards.map(({ label, value, Icon }) => (
          <div className="stat-card" key={label}>
            <div className="stat-label">{label}</div>
            <Icon size={21} />
            <div className="stat-value">
              {loading ? "..." : value}
            </div>
          </div>
        ))}
      </div>

      <div className="dashboard-grid">
        <div className="panel">
          <h3>Shift Overview (Today)</h3>

          <div className="chart-area">
            <div
              className="donut-chart"
              style={{ background: donutBackground }}
            >
              <div className="donut-hole">
                <strong>{loading ? "..." : total}</strong>
                <span>Shifts</span>
              </div>
            </div>

            <div className="chart-legend">
              <p>
                <i className="dot blue" /> Completed
                <strong>{completed}</strong>
              </p>
              <p>
                <i className="dot green" /> Ongoing
                <strong>{ongoing}</strong>
              </p>
              <p>
                <i className="dot yellow" /> Upcoming
                <strong>{upcoming}</strong>
              </p>
              <p>
                <i className="dot red" /> Cancelled
                <strong>{cancelled}</strong>
              </p>
            </div>
          </div>
        </div>

        <div className="panel">
          <h3>Recent Activities</h3>

          {loading ? (
            <p>Loading recent activities...</p>
          ) : dashboard?.recent_activities?.length ? (
            dashboard.recent_activities.map((activity, index) => (
              <div className="activity-row" key={`${activity.activity}-${index}`}>
                <CheckCircle2 size={17} />
                <span>{activity.activity}</span>
                <small>
                  {new Date(activity.occurred_at).toLocaleString("en-LK", {
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </small>
              </div>
            ))
          ) : (
            <p>No recent activities found.</p>
          )}
        </div>
      </div>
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
  
  const changePayrollYear = (direction: number) => {
  const [year, selectedMonth] = month.split("-").map(Number);

  const newYear = year + direction;

  setMonth(
    `${newYear}-${String(selectedMonth).padStart(2, "0")}`
  );
};

  return (
    <section>
      <div className="page-heading">
        <h1>Payroll Overview</h1>

        
<div className="toolbar">
  <button
    type="button"
    className="outline-button"
    onClick={() => changePayrollYear(-1)}
  >
    Previous Year
  </button>

  <input
    type="month"
    value={month}
    onChange={(event) => setMonth(event.target.value)}
  />

  <button
    type="button"
    className="outline-button"
    onClick={() => changePayrollYear(1)}
  >
    Next Year
  </button>
  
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
