
import { useEffect, useState } from "react";
import {
  ShieldCheck, LayoutDashboard, Users, CalendarDays,
  CalendarRange, Wallet, FileText, Bell, Settings,
  LogOut, Search, Plus, ChevronLeft, ChevronRight,
  Trash2, Eye, Menu, X, LockKeyhole,
  Mail, Clock, CheckCircle2, AlertCircle,
  Download, UserRound, EyeOff
} from "lucide-react";
import "./App.css";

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


const scheduleRows = [
  ["Kasun Fernando", ["Morning", "Evening", "Off", "Morning", "Evening", "Off", "Off"]],
  ["Dinesh Kumara", ["Evening", "Night", "Off", "Evening", "Night", "Off", "Off"]],
  ["Suresh Kumar", ["Off", "Morning", "Morning", "Evening", "Off", "Morning", "Off"]],
  ["Arjun Rajan", ["Night", "Off", "Evening", "Night", "Off", "Evening", "Off"]],
  ["Chamari Silva", ["Morning", "Off", "Off", "Morning", "Evening", "Off", "Morning"]],
];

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

  const [newStaff, setNewStaff] = useState({
    employee_number: "",
    full_name: "",
    phone: "",
    email: "",
    address: "",
  });
  // Rota management state
  const [rota, setRota] = useState<RotaShift[]>([]);
  const [rotaLoading, setRotaLoading] = useState(false);
  const [rotaSaving, setRotaSaving] = useState(false);
  const [rotaError, setRotaError] = useState("");
  const [showCreateRota, setShowCreateRota] = useState(false);

  const [newRota, setNewRota] = useState({
    staff_id: "",
    shift_date: "",
    start_time: "",
    end_time: "",
    site_location: "",
    notes: "",
  });


  // Load staff records from the backend
  useEffect(() => {
    if (!loggedIn || page !== "Staff") return;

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
  if (!loggedIn || page !== "Rota Management") return;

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

    // Reload rota so the new shift includes the employee's name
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
                    {filteredStaff.map(person => (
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
                            title="View staff details"
                            onClick={() =>
                              window.alert(
                                `Employee ID: ${person.employeeNumber}\n` +
                                `Name: ${person.name}\n` +
                                `Phone: ${person.phone || "Not provided"}\n` +
                                `Email: ${person.email || "Not provided"}\n` +
                                `Address: ${person.address || "Not provided"}\n` +
                                `Status: ${person.status}`
                              )
                            }
                          >
                            <Eye size={16} />
                          </button>

                          <button
                            title="Deactivate staff"
                            disabled={person.status === "Inactive"}
                            onClick={() => deactivateStaff(person.id)}
                          >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}

                    {staffLoading && (
                      <tr>
                        <td colSpan={6} className="empty-state">
                          Loading staff records...
                        </td>
                      </tr>
                    )}

                    {!staffLoading && filteredStaff.length === 0 && (
                      <tr>
                        <td colSpan={6} className="empty-state">
                          No staff members found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="pagination">
                <button>1</button>
                <button>2</button>
                <button>3</button>
                <button><ChevronRight size={16} /></button>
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
    setShowCreateRota(true);
  }}
>
  <Plus size={17} /> Create Rota
</button>
              </div>

              <div className="toolbar">
                <button className="outline-button">
                  <ChevronLeft size={17} />
                </button>
                <button className="outline-button">
                  <CalendarDays size={17} /> May 20 – May 26, 2026
                </button>
                <button className="outline-button">
                  <ChevronRight size={17} />
                </button>
                <select>
                  <option>Week</option>
                  <option>Month</option>
                </select>
              </div>

              <div className="table-card">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Shift</th>
                      <th>Time</th>
                      <th>Post</th>
                      <th>Assigned Staff</th>
                    </tr>
                  </thead>
                  <tbody>
                   {rotaLoading ? (
                    <tr>
                     <td colSpan={5}>Loading shifts...</td>
                    </tr>
                   ) : rotaError ? (
                    <tr>
                     <td colSpan={5}>{rotaError}</td>
                    </tr>
                   ) : rota.length === 0 ? (
                    <tr>
                     <td colSpan={5}>No shifts scheduled yet.</td>
                    </tr>
                   ) : (
                     rota.map((shift) => (
                    <tr key={shift.rota_id}>
                      <td>
                        {new Date(`${shift.shift_date}T00:00:00`).toLocaleDateString()}
                      </td>
                      <td>{shift.shift_status}</td>
                      <td>{shift.start_time.slice(0, 5)} - {shift.end_time.slice(0, 5)}</td>
                      <td>{shift.site_location}</td>
                      <td>{shift.full_name}</td>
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
                  <select>
                    <option>May 2026</option>
                    <option>June 2026</option>
                  </select>
                  <select>
                    <option>Week</option>
                    <option>Month</option>
                  </select>
                  <button className="outline-button">
                    <Download size={16} /> Export
                  </button>
                </div>
              </div>

              <div className="table-card schedule-card">
                <table className="schedule-table">
                  <thead>
                    <tr>
                      <th>Staff</th>
                      {["Mon 20", "Tue 21", "Wed 22", "Thu 23", "Fri 24", "Sat 25", "Sun 26"].map(d => (
                        <th key={d}>{d}</th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {scheduleRows.map(([name, shifts]) => (
                      <tr key={name as string}>
                        <td className="name-cell">{name}</td>

                        {(shifts as string[]).map((shift, i) => (
                          <td key={i}>
                            <span className={`shift-tag ${shift.toLowerCase()}`}>
                              {shift === "Off" ? "Off" : `${shift} Shift`}
                            </span>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* PAYROLL */}
          {page === "Payroll" && <Payroll />}

          {/* REPORTS */}
          {page === "Reports" && (
            <section>
              <div className="page-heading">
                <h1>Reports</h1>
              </div>

              <div className="report-grid">
                {["Staff Report", "Attendance Report", "Rota Report", "Payroll Report"].map(item => (
                  <div className="report-card" key={item}>
                    <FileText size={27} />
                    <h3>{item}</h3>
                    <p>View and export {item.toLowerCase()}.</p>
                    <button className="outline-button">
                      <Download size={16} /> Export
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
              </div>

              <div className="table-card notification-list">
                {[
                  "New shift assigned to Kasun Fernando",
                  "Schedule updated for May 26",
                  "System backup completed"
                ].map((item, i) => (
                  <div className="notification-row" key={i}>
                    <Bell size={19} />
                    <div>
                      <strong>{item}</strong>
                      <p>{i + 1} hour ago</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* SETTINGS */}
          {page === "Settings" && (
            <section>
              <div className="page-heading">
                <h1>Settings</h1>
              </div>

              <div className="settings-card">
                <h3>System Settings</h3>
                <p>Manage your SecureForce administration preferences.</p>

                <label>System Name</label>
                <input defaultValue="SecureForce" />

                <label>Organization</label>
                <input defaultValue="SST Security Service" />

                <button className="primary-button">Save Settings</button>
              </div>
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
            onSubmit={addStaff}
            onClick={e => e.stopPropagation()}
          >
            <div className="modal-heading">
              <h2>Add Staff Member</h2>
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
              {staffSaving ? "SAVING..." : "Add Staff"}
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
      onSubmit={addRota}
      onClick={e => e.stopPropagation()}
    >
      <div className="modal-heading">
        <h2>Create New Shift</h2>
        <button
          type="button"
          onClick={() => setShowCreateRota(false)}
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

      <label>Site Location</label>
      <input
        required
        value={newRota.site_location}
        onChange={e =>
          setNewRota({
            ...newRota,
            site_location: e.target.value
          })
        }
        placeholder="Enter site location"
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
        {rotaSaving ? "SAVING..." : "Create Shift"}
      </button>
    </form>
  </div>
)}
  </div>
  );
}

// DASHBOARD
function Dashboard() {
  return (
    <section>
      <div className="page-heading">
        <h1>Dashboard</h1>
      </div>

      <div className="stats-grid">
        {[
          ["Total Staff", "52", Users],
          ["Active Shifts Today", "16", Clock],
          ["Posts", "12", LayoutDashboard],
          ["Pending Requests", "5", AlertCircle],
        ].map(([label, value, Icon]) => {
          const I = Icon as typeof Users;

          return (
            <div className="stat-card" key={label as string}>
              <div className="stat-label">{label as string}</div>
              <I size={21} />
              <div className="stat-value">{value as string}</div>
            </div>
          );
        })}
      </div>

      <div className="dashboard-grid">
        <div className="panel">
          <h3>Shift Overview (Today)</h3>

          <div className="chart-area">
            <div className="donut-chart">
              <div className="donut-hole">
                <strong>20</strong>
                <span>Shifts</span>
              </div>
            </div>

            <div className="chart-legend">
              <p><i className="dot blue" /> Completed <strong>8</strong></p>
              <p><i className="dot green" /> Ongoing <strong>6</strong></p>
              <p><i className="dot yellow" /> Upcoming <strong>4</strong></p>
              <p><i className="dot red" /> Cancelled <strong>2</strong></p>
            </div>
          </div>
        </div>

        <div className="panel">
          <h3>Recent Activities</h3>

          {[
            "Kasun Fernando clocked in at Main Gate",
            "New shift assigned to Suresh Kumar",
            "Schedule updated for May 26",
            "System backup completed",
          ].map((activity, i) => (
            <div className="activity-row" key={i}>
              <CheckCircle2 size={17} />
              <span>{activity}</span>
              <small>{["14:20", "13:15", "Yesterday", "May 19"][i]}</small>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// PAYROLL
function Payroll() {
  const payroll = [
    ["SF001", "Kasun Fernando", "130,000", "15,000", "5,000", "140,000"],
    ["SF002", "Suresh Kumar", "115,000", "15,000", "6,000", "124,000"],
    ["SF003", "Dinesh Kumara", "130,000", "20,000", "7,000", "143,000"],
    ["SF004", "Arjun Rajan", "125,000", "15,000", "6,000", "134,000"],
    ["SF005", "Chamari Silva", "110,000", "10,000", "5,000", "115,000"],
  ];

  return (
    <section>
      <div className="page-heading">
        <h1>Payroll Overview</h1>

        <div className="toolbar">
          <select>
            <option>May 2026</option>
            <option>June 2026</option>
          </select>
          <button className="primary-button">Generate Payroll</button>
        </div>
      </div>

      <div className="payroll-stats">
        {[
          ["Total Payroll", "Rs. 1,245,000"],
          ["Total Allowances", "Rs. 185,000"],
          ["Total Deductions", "Rs. 78,000"],
          ["Net Payable", "Rs. 1,352,000"]
        ].map(([label, value]) => (
          <div className="stat-card" key={label}>
            <span className="stat-label">{label}</span>
            <strong className="money">{value}</strong>
          </div>
        ))}
      </div>

      <div className="table-card">
        <h3 className="table-title">Payroll Summary</h3>

        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Staff Name</th>
              <th>Basic Salary</th>
              <th>Allowances</th>
              <th>Deductions</th>
              <th>Net Pay</th>
            </tr>
          </thead>

          <tbody>
            {payroll.map(row => (
              <tr key={row[0]}>
                {row.map((cell, i) => (
                  <td key={i}>
                    {i >= 2 ? `Rs. ${cell}` : cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default App;
