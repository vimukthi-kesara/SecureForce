
import React, { useEffect, useState } from "react";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from "react-native";
import * as Location from "expo-location";
import * as SQLite from "expo-sqlite";
import * as Network from "expo-network";

// Change this to your laptop IPv4 address when switching between USB tethering and Wi-Fi.
const API_URL = "https://secureforce-1w63.netlify.app";
const incidentDbPromise = SQLite.openDatabaseAsync("secureforce_incidents.db");
const attendanceDbPromise = SQLite.openDatabaseAsync(
  "secureforce_attendance.db"
);

function makeReportId() {
  return `sf-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

interface User {
  user_id: number;
  full_name: string;
  email: string;
  role: string;
}

interface ApiShift {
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
}

interface ApiAttendance {
  rota_id: number;
  check_in_time: string | null;
  check_out_time: string | null;
  check_in_latitude: number | null;
  check_in_longitude: number | null;
  check_out_latitude: number | null;
  check_out_longitude: number | null;
  attendance_status: string;
}

type Screen =
  | "login"
  | "dashboard"
  | "schedule"
  | "details"
  | "clock"
  | "location"
  | "notifications"
  | "incidents"
  | "profile"
  | "settings"
  | "support"
  | "about"
  | "sos"
  | "emergencyAlerts"
  | "payroll"
  | "more";

const BLUE = "#1769C2";
const DARK_BLUE = "#0B2D50";
const LIGHT_BLUE = "#EAF3FC";

const GREEN = BLUE;
const DARK_GREEN = DARK_BLUE;
const LIGHT_GREEN = LIGHT_BLUE;

const NAVY = "#142D4E";
const BG = "#F5F7FA";
const MUTED = "#7A8795";
const BORDER = "#E4EAF1";



export default function App() {
  const [screen, setScreen] = useState<Screen>("login");
  const [deviceNow, setDeviceNow] = useState(() => new Date());

  useEffect(() => {
    const clock = setInterval(() => setDeviceNow(new Date()), 60_000);
    return () => clearInterval(clock);
  }, []);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [token, setToken] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [attendanceByRota, setAttendanceByRota] = useState<
  Record<number, ApiAttendance>
>({});
  const [pendingAttendanceByRota, setPendingAttendanceByRota] =
  useState<Record<number, "check-in" | "check-out">>({});
  const [attendanceBusy, setAttendanceBusy] = useState(false);
  const [locationMessage, setLocationMessage] = useState("");
  const [notificationsTab, setNotificationsTab] = useState("All");
  const [showPassword, setShowPassword] = useState(false);
  const [myShifts, setMyShifts] = useState<ApiShift[]>([]);
  const [shiftsLoading, setShiftsLoading] = useState(false);
  const [shiftsError, setShiftsError] = useState("");
  const [selectedShift, setSelectedShift] = useState<ApiShift | null>(null);
  const [incidentCategory, setIncidentCategory] = useState("Security");
  const [incidentDescription, setIncidentDescription] = useState("");
  const [incidentBusy, setIncidentBusy] = useState(false);
  const [incidentMessage, setIncidentMessage] = useState("");
  const [incidentRows, setIncidentRows] = useState<any[]>([]);
  const [incidentLoading, setIncidentLoading] = useState(false);
  const [profileData, setProfileData] = useState<any>(null);
  const [profileMessage, setProfileMessage] = useState("");
  const [settingsMessage, setSettingsMessage] = useState("");
  const [serverStatus, setServerStatus] = useState("Not checked");
  const [supportSubject, setSupportSubject] = useState("");
  const [supportMessage, setSupportMessage] = useState("");
  const [supportFeedback, setSupportFeedback] = useState("");
  const [supportBusy, setSupportBusy] = useState(false);
  const [sosBusy, setSosBusy] = useState(false);
  const [sosMessage, setSosMessage] = useState("");
  const [sosRows, setSosRows] = useState<any[]>([]);
  const [sosDetails, setSosDetails] = useState("");
  const [sosType, setSosType] = useState("Immediate danger");
  const [sosLoading, setSosLoading] = useState(false);
  const [myPayroll, setMyPayroll] = useState<any>(null);
  const [payrollLoading, setPayrollLoading] = useState(false);
  const [payrollError, setPayrollError] = useState("");

  
  useEffect(() => {
    if (!token) return;

    let active = true;

    const loadMyShifts = async () => {
      setShiftsLoading(true);
      setShiftsError("");

      try {
        const response = await fetch(`${API_URL}/api/rota/my-shifts`, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Could not load your shifts");
        }

        if (active) {
          setMyShifts(Array.isArray(data.shifts) ? data.shifts : []);
        }
      } catch (error) {
        if (active) {
          setShiftsError(
            error instanceof Error ? error.message : "Something went wrong"
          );
        }
      } finally {
        if (active) {
          setShiftsLoading(false);
        }
      }
    };

    loadMyShifts();

    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    if (!token) return;

    let active = true;

    const loadAttendance = async () => {
      try {
        const response = await fetch(`${API_URL}/api/attendance`, {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Could not load attendance");
        }

        if (active) {
          const records: ApiAttendance[] = Array.isArray(data.attendance)
            ? data.attendance
            : [];

          const attendanceMap: Record<number, ApiAttendance> = {};

          records.forEach((record) => {
            attendanceMap[record.rota_id] = record;
          });

          setAttendanceByRota(attendanceMap);
        }
      } catch (error) {
        console.error("Load attendance error:", error);
      }
    };

    loadAttendance();

    return () => {
      active = false;
    };
  }, [token]);


  useEffect(() => {
    if (!token) return;
    const syncPendingIncidents = async () => {
      try {
        const db = await incidentDbPromise;
        await db.execAsync(`CREATE TABLE IF NOT EXISTS pending_incidents (
          report_uuid TEXT PRIMARY KEY NOT NULL,
          category TEXT NOT NULL,
          description TEXT NOT NULL,
          latitude REAL,
          longitude REAL,
          occurred_at TEXT NOT NULL
        );`);
        const pending = await db.getAllAsync<any>("SELECT * FROM pending_incidents ORDER BY occurred_at ASC");
        for (const report of pending) {
          const response = await fetch(`${API_URL}/api/incidents`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
            body: JSON.stringify(report),
          });
          if (!response.ok) break;
          await db.runAsync("DELETE FROM pending_incidents WHERE report_uuid = ?", [report.report_uuid]);
        }
      } catch (syncError) {
        console.log("Incident offline queue will retry when connected.", syncError);
      }
    };
    syncPendingIncidents();
  }, [token, screen]);


  
  useEffect(() => {
    if (!token) return;

    let active = true;
    let syncing = false;

    const refreshPendingStatus = async (db: SQLite.SQLiteDatabase) => {
      const rows = await db.getAllAsync<any>(
        `SELECT rota_id, action FROM pending_attendance
         ORDER BY captured_at ASC`
      );

      if (!active) return;

      const pendingMap: Record<number, "check-in" | "check-out"> = {};

      for (const row of rows) {
        pendingMap[Number(row.rota_id)] = row.action;
      }

      setPendingAttendanceByRota(pendingMap);
    };

    const refreshServerAttendance = async () => {
      const response = await fetch(`${API_URL}/api/attendance`, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (!response.ok || !active) return;

      const data = await response.json();
      const records = Array.isArray(data.attendance)
        ? data.attendance
        : [];

      const attendanceMap: Record<number, ApiAttendance> = {};

      for (const record of records) {
        attendanceMap[record.rota_id] = record;
      }

      if (active) setAttendanceByRota(attendanceMap);
    };

    const syncPendingAttendance = async () => {
      if (syncing || !active) return;
      syncing = true;

      try {
        const db = await attendanceDbPromise;

        await db.execAsync(`
          CREATE TABLE IF NOT EXISTS pending_attendance (
            event_id TEXT PRIMARY KEY NOT NULL,
            rota_id INTEGER NOT NULL,
            action TEXT NOT NULL,
            captured_at TEXT NOT NULL,
            latitude REAL,
            longitude REAL
          );
        `);

        // Restore locally pending attendance after app restart.
        await refreshPendingStatus(db);

        const network = await Network.getNetworkStateAsync();

        if (
          !network.isConnected ||
          network.isInternetReachable === false
        ) {
          return;
        }

        let syncedAny = false;

        while (active) {
          const pending = await db.getFirstAsync<any>(
            `SELECT * FROM pending_attendance
             ORDER BY captured_at ASC
             LIMIT 1`
          );

          if (!pending || !active) break;

          const response = await fetch(
            `${API_URL}/api/attendance/sync`,
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ events: [pending] }),
            }
          );

          if (!response.ok) break;

          const data = await response.json();
          const result = Array.isArray(data.results)
            ? data.results[0]
            : null;

          if (
            !result ||
            result.event_id !== pending.event_id ||
            (result.status !== "success" &&
              result.status !== "duplicate")
          ) {
            console.log(
              "Attendance sync stopped. The pending event needs review.",
              result
            );
            break;
          }

          await db.runAsync(
            "DELETE FROM pending_attendance WHERE event_id = ?",
            [pending.event_id]
          );

          syncedAny = true;

          // Update local status using the remaining queued events.
          await refreshPendingStatus(db);
        }

        if (syncedAny && active) {
          await refreshServerAttendance();
        }

        console.log("Attendance sync completed.");
      } catch (syncError) {
        console.log(
          "Attendance will sync when connection returns.",
          syncError
        );
      } finally {
        syncing = false;
      }
    };

    syncPendingAttendance();

    const subscription = Network.addNetworkStateListener((state) => {
      if (state.isConnected && state.isInternetReachable !== false) {
        syncPendingAttendance();
      }
    });

    return () => {
      active = false;
      subscription.remove();
    };
  }, [token, screen]);



  const loadIncidents = async () => {
    if (!token) return;
    setIncidentLoading(true);
    try {
      const response = await fetch(`${API_URL}/api/incidents`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not load reports.");
      setIncidentRows(Array.isArray(data.incidents) ? data.incidents : []);
    } catch (loadError) {
      setIncidentMessage(loadError instanceof Error ? loadError.message : "Could not load reports.");
    } finally {
      setIncidentLoading(false);
    }
  };

  const submitIncident = async () => {
    const description = incidentDescription.trim();
    if (description.length < 10) {
      setIncidentMessage("Please describe the incident using at least 10 characters.");
      return;
    }
    setIncidentBusy(true);
    setIncidentMessage("");
    const report: any = {
      report_uuid: makeReportId(), category: incidentCategory, description,
      latitude: null, longitude: null, occurred_at: new Date().toISOString(),
    };
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status === "granted") {
        try {
          const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
          report.latitude = position.coords.latitude;
          report.longitude = position.coords.longitude;
        } catch { /* GPS is optional for incident submission. */ }
      }
      const response = await fetch(`${API_URL}/api/incidents`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(report),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Submission failed.");
      setIncidentDescription("");
      setIncidentMessage("Incident report submitted successfully.");
      await loadIncidents();
    } catch (submitError) {
      try {
        const db = await incidentDbPromise;
        await db.execAsync(`CREATE TABLE IF NOT EXISTS pending_incidents (
          report_uuid TEXT PRIMARY KEY NOT NULL, category TEXT NOT NULL, description TEXT NOT NULL,
          latitude REAL, longitude REAL, occurred_at TEXT NOT NULL
        );`);
        await db.runAsync(
          `INSERT OR REPLACE INTO pending_incidents
           (report_uuid, category, description, latitude, longitude, occurred_at) VALUES (?, ?, ?, ?, ?, ?)`,
          [report.report_uuid, report.category, report.description, report.latitude, report.longitude, report.occurred_at]
        );
        setIncidentDescription("");
        setIncidentMessage("No connection to the server. Your report is saved on this phone and will sync automatically when the server is reachable.");
      } catch (queueError) {
        setIncidentMessage(submitError instanceof Error ? submitError.message : "Could not submit or save the report.");
      }
    } finally {
      setIncidentBusy(false);
    }
  };

  const loadProfile = async () => {
    if (!token) return;
    setProfileMessage("");
    try {
      const response = await fetch(`${API_URL}/api/profile`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not load profile.");
      setProfileData(data.user);
    } catch (e) { setProfileMessage(e instanceof Error ? e.message : "Could not load profile."); }
  };

  const loadMyPayroll = async () => {
    if (!token) return;
    setPayrollLoading(true); setPayrollError("");
    try {
      const response = await fetch(`${API_URL}/api/payroll/my`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not load salary information.");
      setMyPayroll(data);
    } catch (e) { setPayrollError(e instanceof Error ? e.message : "Could not load salary information."); }
    finally { setPayrollLoading(false); }
  };

  const checkServer = async () => {
    setServerStatus("Checking...");
    try {
      const response = await fetch(`${API_URL}/api/health`);
      if (!response.ok) throw new Error("Server returned an error");
      setServerStatus("Connected");
      setSettingsMessage("SecureForce server is reachable.");
    } catch { setServerStatus("Unavailable"); setSettingsMessage("Cannot reach the server. Check the API address and network connection."); }
  };

  const submitSupportRequest = async () => {
    if (supportSubject.trim().length < 3 || supportMessage.trim().length < 10) {
      setSupportFeedback("Enter a subject and a message of at least 10 characters."); return;
    }
    setSupportBusy(true); setSupportFeedback("");
    try {
      const response = await fetch(`${API_URL}/api/support`, {
        method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ subject: supportSubject.trim(), message: supportMessage.trim() })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not send support request.");
      setSupportSubject(""); setSupportMessage("");
      setSupportFeedback(`Support request #${data.request?.request_id ?? ""} submitted successfully.`);
    } catch (e) { setSupportFeedback(e instanceof Error ? e.message : "Could not send support request."); }
    finally { setSupportBusy(false); }
  };

  const loadEmergencyAlerts = async () => {
    if (!token) return;
    setSosLoading(true);
    try {
      const endpoint = user?.role === "SECURITY_GUARD" ? "/api/emergency-alerts/mine" : "/api/emergency-alerts";
      const response = await fetch(`${API_URL}${endpoint}`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not load emergency alerts.");
      setSosRows(Array.isArray(data.alerts) ? data.alerts : []);
      setSosMessage("");
    } catch (e) { setSosMessage(e instanceof Error ? e.message : "Could not load emergency alerts."); }
    finally { setSosLoading(false); }
  };

  const confirmSOS = () => {
    Alert.alert(
      "Send emergency SOS?",
      "This will create an urgent alert for SecureForce supervisors. Send only for a real emergency. If you are in immediate danger, call local emergency services too.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Send SOS", style: "destructive", onPress: () => { void sendSOS(); } },
      ]
    );
  };

  const sendSOS = async () => {
    if (sosBusy) return;
    setSosBusy(true); setSosMessage("Getting your location and sending the emergency alert...");
    let latitude: number | null = null; let longitude: number | null = null;
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status === "granted") {
        const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        latitude = position.coords.latitude; longitude = position.coords.longitude;
      }
      const activeShift = myShifts.find((shift) => shift.shift_status?.toUpperCase() !== "CANCELLED");
      const response = await fetch(`${API_URL}/api/emergency-alerts`, {
        method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ alert_type: sosType, details: sosDetails.trim(), latitude, longitude, rota_id: activeShift?.rota_id ?? null })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "SOS could not be sent.");
      setSosDetails(""); setSosMessage(`Emergency alert #${data.alert.alert_id} was received by the SecureForce server. This does not yet mean a supervisor has acknowledged it. Keep your phone available and contact emergency services if there is immediate danger.`);
      await loadEmergencyAlerts();
    } catch (e) {
      setSosMessage(`${e instanceof Error ? e.message : "SOS failed."} If you are in immediate danger, call local emergency services or your supervisor directly. Do not rely on this app if the server is unreachable.`);
    } finally { setSosBusy(false); }
  };

  const acknowledgeSOS = async (alertId: number) => {
    try {
      const response = await fetch(`${API_URL}/api/emergency-alerts/${alertId}/acknowledge`, {
        method: "PATCH", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ note: "Acknowledged by supervisor." })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not acknowledge alert.");
      await loadEmergencyAlerts();
    } catch (e) { setSosMessage(e instanceof Error ? e.message : "Could not acknowledge alert."); }
  };

  useEffect(() => {
    if (screen !== "emergencyAlerts" || !token || user?.role === "SECURITY_GUARD") return;
    loadEmergencyAlerts();
    const poll = setInterval(loadEmergencyAlerts, 10000);
    return () => clearInterval(poll);
  }, [screen, token, user?.role]);

  const firstName = user?.full_name?.trim()?.split(/\s+/)[0] || "there";
  const greeting = deviceNow.getHours() < 12 ? "Good morning" : deviceNow.getHours() < 17 ? "Good afternoon" : "Good evening";
  const currentOrUpcomingShifts = myShifts.filter((shift) => {
    if (shift.shift_status?.toUpperCase() === "CANCELLED") return false;
    const day = String(shift.shift_date).slice(0, 10);
    const start = new Date(`${day}T${String(shift.start_time).slice(0, 8)}`);
    const end = new Date(`${day}T${String(shift.end_time).slice(0, 8)}`);
    if (end < start) end.setDate(end.getDate() + 1);
    return end.getTime() >= Date.now() && shift.shift_status?.toUpperCase() !== "COMPLETED";
  }).sort((a, b) => {
    const aTime = new Date(`${String(a.shift_date).slice(0,10)}T${String(a.start_time).slice(0,8)}`).getTime();
    const bTime = new Date(`${String(b.shift_date).slice(0,10)}T${String(b.start_time).slice(0,8)}`).getTime();
    return aTime - bTime;
  });

  const selectedAttendance = selectedShift
  ? attendanceByRota[selectedShift.rota_id]
  : undefined;

const pendingAction = selectedShift
  ? pendingAttendanceByRota[selectedShift.rota_id]
  : undefined;

const clockedIn =
  pendingAction !== undefined
    ? pendingAction === "check-in"
    : Boolean(
        selectedAttendance?.check_in_time &&
        !selectedAttendance?.check_out_time
      );

  const handleLogin = async () => {
    setError("");

    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    try {
      setLoading(true);

      const response = await fetch(`${API_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.message || "Login failed.");
        return;
      }

      setToken(data.token);
      setUser(data.user);
      setPassword("");
      setScreen("dashboard");
    } catch {
      setError(
        "Cannot connect to SecureForce server. Check your Wi-Fi connection."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    setToken("");
    setUser(null);
    setPassword("");
    setError("");
    setScreen("login");
  };

  const navigate = (next: Screen) => setScreen(next);

  
  
const completeLocation = async () => {
  if (!selectedShift) {
    setLocationMessage("Please select an assigned shift first.");
    return;
  }

  if (selectedShift.shift_status.toUpperCase() === "CANCELLED") {
    setLocationMessage("This shift has been cancelled.");
    return;
  }

  if (
    !clockedIn &&
    (selectedShift.site_latitude == null ||
      selectedShift.site_longitude == null)
  ) {
    setLocationMessage(
      "Duty-site GPS coordinates are missing. Please contact your supervisor."
    );
    return;
  }

  try {
    setAttendanceBusy(true);
    setLocationMessage("Requesting your current GPS location...");

    const permission =
      await Location.requestForegroundPermissionsAsync();

    if (permission.status !== "granted") {
      setLocationMessage(
        "Location permission is required to record attendance. Please enable it in your phone settings."
      );
      return;
    }

    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });

    const { latitude, longitude } = position.coords;
    const action = clockedIn ? "check-out" : "check-in";

    // Calculate distance between the guard and assigned site.
    let distanceMessage = "";

    if (
      selectedShift.site_latitude != null &&
      selectedShift.site_longitude != null
    ) {
      const toRadians = (degrees: number) =>
        (degrees * Math.PI) / 180;

      const earthRadius = 6371000;

      const siteLatitude = Number(selectedShift.site_latitude);
      const siteLongitude = Number(selectedShift.site_longitude);

      const latitudeDifference = toRadians(siteLatitude - latitude);
      const longitudeDifference = toRadians(siteLongitude - longitude);

      const a =
        Math.sin(latitudeDifference / 2) ** 2 +
        Math.cos(toRadians(latitude)) *
          Math.cos(toRadians(siteLatitude)) *
          Math.sin(longitudeDifference / 2) ** 2;

      const distance = Math.round(
        earthRadius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
      );

      if (distance <= 1000) {
        distanceMessage =
          `Distance to duty site: ${distance} metres. You are within the 1,000-metre permitted radius.`;
      } else {
        distanceMessage =
          `You are ${distance} metres from the duty site. The permitted distance is 1,000 metres.`;
      }

      // Prevent an out-of-range check-in, including when offline.
      if (action === "check-in" && distance > 1000) {
        setLocationMessage(
          `${distanceMessage} Please move closer to the duty site before checking in.`
        );
        return;
      }
    }

    const event = {
      event_id: makeReportId(),
      rota_id: selectedShift.rota_id,
      action,
      captured_at: new Date().toISOString(),
      latitude,
      longitude,
    };

    const db = await attendanceDbPromise;

    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS pending_attendance (
        event_id TEXT PRIMARY KEY NOT NULL,
        rota_id INTEGER NOT NULL,
        action TEXT NOT NULL,
        captured_at TEXT NOT NULL,
        latitude REAL,
        longitude REAL
      );
    `);

    const queueAttendance = async () => {
      await db.runAsync(
        `INSERT OR IGNORE INTO pending_attendance
         (event_id, rota_id, action, captured_at, latitude, longitude)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          event.event_id,
          event.rota_id,
          event.action,
          event.captured_at,
          event.latitude,
          event.longitude,
        ]
      );

      setPendingAttendanceByRota((previous) => ({
        ...previous,
        [event.rota_id]: action,
      }));

      setLocationMessage(
        `Your ${action} has been saved on this phone and is waiting to sync. It is not yet confirmed by the server.\n${distanceMessage}`
      );

      setScreen("dashboard");
    };

    // Preserve the chronological order of previously queued events.
    const existingPending = await db.getFirstAsync<{ event_id: string }>(
      `SELECT event_id FROM pending_attendance
       ORDER BY captured_at ASC
       LIMIT 1`
    );

    if (existingPending) {
      await queueAttendance();
      return;
    }

    const network = await Network.getNetworkStateAsync();

    if (
      !network.isConnected ||
      network.isInternetReachable === false
    ) {
      await queueAttendance();
      return;
    }

    let response: Response;

    try {
      response = await fetch(
        `${API_URL}/api/attendance/sync`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ events: [event] }),
        }
      );
    } catch (networkError) {
      if (networkError instanceof TypeError) {
        await queueAttendance();
        return;
      }
      throw networkError;
    }

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || "Attendance could not be synced."
      );
    }

    const result = Array.isArray(data.results)
      ? data.results.find(
          (item: any) => item.event_id === event.event_id
        )
      : null;

    if (
      !result ||
      (result.status !== "success" &&
        result.status !== "duplicate")
    ) {
      throw new Error(
        result?.message || "The server did not confirm your attendance."
      );
    }

    // Refresh attendance records after server confirmation.
    const attendanceResponse = await fetch(
      `${API_URL}/api/attendance`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      }
    );

    if (attendanceResponse.ok) {
      const attendanceData = await attendanceResponse.json();
      const records = Array.isArray(attendanceData.attendance)
        ? attendanceData.attendance
        : [];

      const attendanceMap: Record<number, ApiAttendance> = {};

      for (const record of records) {
        attendanceMap[record.rota_id] = record;
      }

      setAttendanceByRota(attendanceMap);
    }

    setLocationMessage(
      `${
        result.status === "duplicate"
          ? "This attendance event was already recorded by the server."
          : action === "check-in"
            ? "Your check-in was recorded successfully."
            : "Your check-out was recorded successfully."
      }\n${distanceMessage}`
    );

    setScreen("dashboard");
  } catch (error) {
    setLocationMessage(
      error instanceof Error
        ? error.message
        : "Unable to retrieve your location or record attendance."
    );
  } finally {
    setAttendanceBusy(false);
  }
};



const openClock = () => {
  const availableShifts = myShifts
    .filter(
      (shift) => shift.shift_status.toUpperCase() !== "CANCELLED"
    )
    .sort(
      (a, b) =>
        new Date(a.shift_date).getTime() -
        new Date(b.shift_date).getTime()
    );

  const activeShift = availableShifts.find((shift) => {
    const record = attendanceByRota[shift.rota_id];

    return record?.check_in_time && !record?.check_out_time;
  });

  const shiftToUse =
    (selectedShift &&
      selectedShift.shift_status.toUpperCase() !== "CANCELLED"
      ? selectedShift
      : null) ||
    activeShift ||
    availableShifts[0];

  if (!shiftToUse) {
    setLocationMessage("You don't have an assigned shift yet.");
    navigate("schedule");
    return;
  }

  setSelectedShift(shiftToUse);
  setLocationMessage("");
  navigate("clock");
};

  const Icon = ({
    name,
    size = 23,
    color = NAVY,
  }: {
    name: string;
    size?: number;
    color?: string;
  }) => (
    <Ionicons name={name as any} size={size} color={color} />
  );

  const Header = ({
    title,
    back,
  }: {
    title: string;
    back?: Screen;
  }) => (
    <View style={styles.header}>
      <TouchableOpacity
        style={styles.headerSide}
        onPress={() => back ? navigate(back) : navigate("dashboard")}
      >
        {back ? (
          <Icon name="arrow-back" size={23} />
        ) : (
          <View style={styles.smallLogo}>
            <Icon name="shield-checkmark" color={GREEN} size={23} />
          </View>
        )}
      </TouchableOpacity>

      <Text style={styles.headerTitle}>{title}</Text>

      <TouchableOpacity
        style={styles.headerSide}
        onPress={() => navigate("notifications")}
      >
        <Icon name="notifications-outline" size={23} />
      </TouchableOpacity>
    </View>
  );

  const PrimaryButton = ({
    title,
    onPress,
    color = GREEN,
    icon,
  }: {
    title: string;
    onPress: () => void;
    color?: string;
    icon?: string;
  }) => (
    <TouchableOpacity
      style={[styles.primaryButton, { backgroundColor: color }]}
      onPress={onPress}
      activeOpacity={0.85}
    >
      {icon && <Icon name={icon} color="#FFFFFF" size={19} />}
      <Text style={styles.primaryButtonText}>{title}</Text>
    </TouchableOpacity>
  );

  const BottomNav = () => {
    const items: {
      label: string;
      icon: string;
      activeIcon: string;
      target: Screen;
    }[] = [
      {
        label: "Home",
        icon: "home-outline",
        activeIcon: "home",
        target: "dashboard",
      },
      {
        label: "Schedule",
        icon: "calendar-outline",
        activeIcon: "calendar",
        target: "schedule",
      },
      {
        label: "Location",
        icon: "location-outline",
        activeIcon: "location",
        target: "location",
      },
      {
        label: "Notifications",
        icon: "notifications-outline",
        activeIcon: "notifications",
        target: "notifications",
      },
      {
        label: "More",
        icon: "ellipsis-horizontal",
        activeIcon: "ellipsis-horizontal",
        target: "more",
      },
    ];

    return (
      <View style={styles.bottomNav}>
        {items.map((item) => {
          const active = screen === item.target;

          return (
            <TouchableOpacity
              key={item.label}
              style={styles.navItem}
              onPress={() => navigate(item.target)}
            >
              <Icon
                name={active ? item.activeIcon : item.icon}
                size={21}
                color={active ? GREEN : MUTED}
              />
              <Text
                style={[
                  styles.navLabel,
                  active && styles.activeNavLabel,
                ]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };

  const ShiftCard = ({
  shift,
  onPress,
}: {
  shift: ApiShift;
  onPress: () => void;
}) => {
  const formatTime = (time: string) => {
    return time.substring(0, 5);
  };

  const status = shift.shift_status || "SCHEDULED";

  return (
    <TouchableOpacity
      style={styles.shiftCard}
      onPress={onPress}
      activeOpacity={0.85}
    >
      <View style={styles.rowBetween}>
        <Text style={styles.cardTitle}>
          {shift.site_location}
        </Text>

        <Text style={styles.statusBadge}>
          {status.replace(/_/g, " ")}
        </Text>
      </View>

      <Text style={styles.shiftDate}>
        {shift.employee_number}
      </Text>

      <View style={styles.shiftInfoRow}>
        <Icon name="time-outline" size={15} color={NAVY} />
        <Text style={styles.shiftInfo}>
          {formatTime(shift.start_time)} - {formatTime(shift.end_time)}
        </Text>
      </View>

      <View style={styles.shiftInfoRow}>
        <Icon name="location-outline" size={15} color={NAVY} />
        <Text style={styles.shiftInfo}>
          {shift.site_location}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

  // LOGIN
  if (screen === "login" || !token || !user) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="dark" />

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.loginContent}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.loginLogo}>
              <View style={styles.logoShield}>
                <Icon name="shield-checkmark" size={66} color={GREEN} />
              </View>

              <Text style={styles.brandName}>
                SECURE<Text style={{ color: GREEN }}>FORCE</Text>
              </Text>

              <Text style={styles.brandSubtitle}>
                Staff & Rota Automation System
              </Text>
            </View>

            <View style={styles.loginCard}>
              <Text style={styles.loginTitle}>Welcome Back</Text>
              <Text style={styles.loginDescription}>
                Please sign in to continue
              </Text>

              <Text style={styles.label}>Email</Text>

              <View style={styles.inputContainer}>
                <TextInput
                  style={styles.input}
                  placeholder="Enter your email"
                  placeholderTextColor="#A0AAA4"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={email}
                  onChangeText={setEmail}
                />
              </View>

              <Text style={styles.label}>Password</Text>

              <View style={styles.inputContainer}>
                <TextInput
                  style={styles.input}
                  placeholder="Enter your password"
                  placeholderTextColor="#A0AAA4"
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={setPassword}
                />

                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  style={styles.passwordToggle}
                >
                  <Icon
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={20}
                    color={MUTED}
                  />
                </TouchableOpacity>
              </View>

              <TouchableOpacity style={styles.forgot} onPress={() => setError("For account security, password resets must be requested from your SecureForce system administrator.")}>
                <Text style={styles.forgotText}>Forgot Password?</Text>
              </TouchableOpacity>

              {error ? (
                <Text style={styles.error}>{error}</Text>
              ) : null}

              <TouchableOpacity
                style={[
                  styles.primaryButton,
                  loading && { opacity: 0.7 },
                ]}
                onPress={handleLogin}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryButtonText}>LOGIN</Text>
                )}
              </TouchableOpacity>

              <Text style={styles.loginFooter}>
                Don't have an account? Contact Admin
              </Text>
            </View>

            <Text style={styles.loginBottom}>SST SECURITY SERVICE</Text>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // DASHBOARD
  if (screen === "dashboard") {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="dark" />
        <Header title="Dashboard" />

        <ScrollView contentContainerStyle={styles.page}>
          <View style={styles.greetingRow}>
            <View>
              <Text style={styles.greeting}>Hello, {firstName}!</Text>
              <Text style={styles.muted}>{greeting}</Text>
            </View>
            <TouchableOpacity onPress={() => navigate("notifications")}>
              <Icon name="notifications-outline" size={25} color={NAVY} />
            </TouchableOpacity>
          </View>

          <View style={styles.overviewCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.overviewTitle}>Today's Overview</Text>
              <Text style={styles.overviewDate}>
  {new Date().toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })}
</Text>
            </View>

            <View style={styles.statsRow}>
              {[
                [String(myShifts.filter((shift) => shift.shift_status.toUpperCase() !== "CANCELLED").length), "Assigned Shifts"],
                [myShifts.reduce((total, shift) => { const [sh, sm] = shift.start_time.split(":").map(Number); const [eh, em] = shift.end_time.split(":").map(Number); let mins = (eh * 60 + em) - (sh * 60 + sm); if (mins < 0) mins += 1440; return total + mins; }, 0) / 60 + "", "Scheduled Hours"],
                [String(myShifts.filter((shift) => shift.shift_status.toUpperCase() === "SCHEDULED").length), "Scheduled"],
              ].map(([number, label]) => (
                <View key={label} style={styles.stat}>
                  <Text style={styles.statNumber}>{number}</Text>
                  <Text style={styles.statLabel}>{label}</Text>
                </View>
              ))}
            </View>
          </View>

          <Text style={styles.sectionTitle}>Quick Actions</Text>

          <View style={styles.quickActions}>
            {[
              {
                icon: "calendar-outline",
                label: "My Schedule",
                target: "schedule" as Screen,
              },
              {
                icon: "time-outline",
                label: "Clock In/Out",
                target: "clock" as Screen,
              },
              {
                icon: "location-outline",
                label: "Location",
                target: "location" as Screen,
              },
              {
                icon: "notifications-outline",
                label: "Notifications",
                target: "notifications" as Screen,
              },
              {
                icon: "alert-circle-outline",
                label: "Emergency SOS",
                target: "sos" as Screen,
              },
            ].map((item) => (
              <TouchableOpacity
                key={item.label}
                style={styles.quickItem}
                onPress={() => {
                  if (item.target === "location" || item.target === "clock") setLocationMessage("");
                  if (item.target === "sos") setSosMessage("");
                  navigate(item.target);
                }}
              >
                <View style={styles.quickIconCircle}>
                  <Icon name={item.icon} size={25} color={GREEN} />
                </View>
                <Text style={styles.quickLabel}>{item.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.sectionHeadingRow}>
  <Text style={styles.sectionTitle}>Upcoming Shift</Text>

  <TouchableOpacity onPress={() => navigate("schedule")}>
    <Text style={styles.seeAll}>See All</Text>
  </TouchableOpacity>
</View>

{shiftsLoading ? (
  <ActivityIndicator size="large" color={BLUE} />
) : shiftsError ? (
  <Text style={styles.shiftInfo}>{shiftsError}</Text>
 ) : currentOrUpcomingShifts.length > 0 ? (
  <ShiftCard
    shift={currentOrUpcomingShifts[0]}
    onPress={() => {
      setSelectedShift(currentOrUpcomingShifts[0]);
      navigate("details");
    }}
  />
) : (
  <View style={styles.calendarCard}>
    <Text style={styles.shiftInfo}>No upcoming shifts assigned.</Text>
  </View>
)}
        </ScrollView>

        <BottomNav />
      </SafeAreaView>
    );
  }

  // SCHEDULE
if (screen === "schedule") {
  const shiftsByDate = myShifts.reduce<Record<string, ApiShift[]>>(
    (groups, shift) => {
      const date = shift.shift_date.substring(0, 10);

      if (!groups[date]) {
        groups[date] = [];
      }

      groups[date].push(shift);
      return groups;
    },
    {}
  );

  const sortedDates = Object.keys(shiftsByDate).sort();

  const formatDate = (date: string) => {
    const [year, month, day] = date.split("-").map(Number);

    return new Date(year, month - 1, day).toLocaleDateString("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      <Header title="My Schedule" />

      <ScrollView contentContainerStyle={styles.page}>
        <Text style={styles.sectionTitle}>My Assigned Shifts</Text>

        {shiftsLoading && (
          <View style={{ padding: 25, alignItems: "center" }}>
            <ActivityIndicator size="large" color={BLUE} />
            <Text style={{ marginTop: 10, color: MUTED }}>
              Loading your shifts...
            </Text>
          </View>
        )}

        {!shiftsLoading && shiftsError !== "" && (
          <View style={styles.calendarCard}>
            <Text style={{ color: "#D9534F" }}>
              {shiftsError}
            </Text>
          </View>
        )}

        {!shiftsLoading &&
          !shiftsError &&
          myShifts.length === 0 && (
            <View style={styles.calendarCard}>
              <Icon
                name="calendar-outline"
                size={35}
                color={MUTED}
              />

              <Text style={styles.cardTitle}>
                No Assigned Shifts
              </Text>

              <Text style={styles.shiftInfo}>
                You currently have no scheduled shifts.
              </Text>
            </View>
          )}

        {!shiftsLoading &&
          !shiftsError &&
          sortedDates.map((date) => (
            <View key={date}>
              <Text style={styles.sectionTitle}>
                {formatDate(date)}
              </Text>

              {shiftsByDate[date].map((shift) => (
                <ShiftCard
                  key={shift.rota_id}
                  shift={shift}
                  onPress={() => {
                    setSelectedShift(shift);
                    navigate("details");
                  }}
                />
              ))}
            </View>
          ))}
      </ScrollView>

      <BottomNav />
    </SafeAreaView>
  );
}
  // SHIFT DETAILS
if (screen === "details") {
  if (!selectedShift) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="dark" />
        <Header title="Shift Details" back="schedule" />

        <View style={styles.page}>
          <Text style={styles.muted}>
            Please select a shift from your schedule.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const shift = selectedShift;

  const formatDate = (date: string) => {
    const [year, month, day] = date.substring(0, 10).split("-").map(Number);

    return new Date(year, month - 1, day).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  const startTime = shift.start_time.substring(0, 5);
  const endTime = shift.end_time.substring(0, 5);

  const getDuration = () => {
    const [startHour, startMinute] = startTime.split(":").map(Number);
    const [endHour, endMinute] = endTime.split(":").map(Number);

    const start = startHour * 60 + startMinute;
    const end = endHour * 60 + endMinute;

    return ((end - start) / 60).toFixed(1);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      <Header title="Shift Details" back="schedule" />

      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.shiftBanner}>
          <Text style={styles.cardTitle}>
            {shift.site_location}
          </Text>

          <Text style={styles.statusBadge}>
            {shift.shift_status.replace(/_/g, " ")}
          </Text>
        </View>

        <View style={styles.detailsCard}>
          {[
            ["calendar-outline", "Date", formatDate(shift.shift_date)],
            [
              "time-outline",
              "Time",
              `${startTime} - ${endTime} (${getDuration()} hrs)`,
            ],
            ["location-outline", "Location", shift.site_location],
            ["briefcase-outline", "Employee ID", shift.employee_number],
            ["person-outline", "Assigned Guard", shift.full_name],
          ].map(([icon, label, value]) => (
            <View key={label} style={styles.detailRow}>
              <View style={styles.detailLabel}>
                <Icon name={icon} size={17} color={GREEN} />
                <Text style={styles.detailLabelText}>{label}</Text>
              </View>

              <Text style={styles.detailValue}>{value}</Text>
            </View>
          ))}

          <View style={styles.notesSection}>
            <Text style={styles.detailLabelText}>Shift Notes</Text>

            <Text style={styles.muted}>
              {shift.notes || "No additional instructions provided."}
            </Text>
          </View>
        </View>

        <PrimaryButton
          title="VIEW LOCATION"
          icon="location-outline"
          onPress={() => navigate("location")}
        />
      </ScrollView>
    </SafeAreaView>
  );
}
  // CLOCK IN / OUT
  if (screen === "clock") {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="dark" />
        <Header title="Clock In / Out" back="dashboard" />

        <ScrollView contentContainerStyle={styles.page}>
          <View style={styles.clockCard}>
            <View style={styles.clockCheck}>
              <Icon
                name={clockedIn ? "checkmark" : "time-outline"}
                color="#FFFFFF"
                size={29}
              />
            </View>

            <Text style={styles.clockStatus}>
              {clockedIn ? "You are currently" : "Attendance Status"}
            </Text>

            <Text style={styles.clockMain}>
              {clockedIn ? "Clocked In" : "Not Clocked In"}
            </Text>

            {clockedIn && (
              <Text style={styles.muted}>
                Since {selectedAttendance?.check_in_time ? new Date(selectedAttendance.check_in_time).toLocaleString() : "check-in recorded"}
              </Text>
            )}
          </View>

          <View style={styles.mapPlaceholder}>
            <View style={styles.mapCircle}>
              <Icon name="location" size={32} color={GREEN} />
            </View>
          </View>

          <View style={styles.locationSummary}>
  <Text style={styles.cardTitle}>
    {selectedShift?.site_location || "No shift selected"}
  </Text>
  <Text style={styles.muted}>
    {selectedShift
      ? `${selectedShift.shift_date.substring(0, 10)} · ${selectedShift.start_time.substring(0, 5)} - ${selectedShift.end_time.substring(0, 5)}`
      : "Select a shift from your schedule"}
  </Text>
</View>

          <PrimaryButton
            title={clockedIn ? "CLOCK OUT" : "CLOCK IN"}
            color={clockedIn ? "#E52E32" : GREEN}
            onPress={() => {
  setLocationMessage("");
  navigate("location");
}}
          />

          <Text style={styles.centerNote}>
            You will be automatically clocked out at the end of your shift.
          </Text>
        </ScrollView>

        <BottomNav />
      </SafeAreaView>
    );
  }

  // LOCATION VERIFICATION
  if (screen === "location") {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="dark" />
        <Header title="Location Verification" back="clock" />

        <ScrollView contentContainerStyle={styles.page}>
          <View style={styles.locationCard}>
            <View style={styles.shieldCircle}>
              <Icon name="shield-checkmark-outline" size={65} color={GREEN} />
            </View>

            <Text style={styles.locationTitle}>
  {clockedIn ? "Ready to Check Out" : "Verify Your Location"}
</Text>

<Text style={styles.muted}>
  {clockedIn
    ? "Your current attendance is active."
    : "Your phone's GPS location will be checked against your assigned duty site."}
</Text>

            <View style={styles.locationInfo}>
  <Text style={styles.cardTitle}>
    {selectedShift?.site_location || "No shift selected"}
  </Text>

  <Text style={styles.muted}>
    {selectedShift
      ? "Assigned duty site"
      : "Please select a shift first"}
  </Text>

  {locationMessage ? (
    <Text style={styles.error}>{locationMessage}</Text>
  ) : null}
</View>

            <PrimaryButton
  title={
    attendanceBusy
      ? "VERIFYING..."
      : clockedIn
        ? "CONFIRM CHECK OUT"
        : "VERIFY & CHECK IN"
  }
  onPress={completeLocation}
/>
          </View>
        </ScrollView>

        <BottomNav />
      </SafeAreaView>
    );
  }

  // NOTIFICATIONS: do not display fabricated demo notifications.
  if (screen === "notifications") {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="dark" />
        <Header title="Notifications" />
        <ScrollView contentContainerStyle={styles.page}>
          <View style={styles.incidentPanel}>
            <Icon name="notifications-outline" size={32} color={BLUE} />
            <Text style={styles.cardTitle}>Live notifications</Text>
            <Text style={styles.muted}>No live notification feed is configured for this account yet. Emergency alerts are available separately in the Emergency Alerts screen for supervisors and administrators.</Text>
          </View>
        </ScrollView>
        <BottomNav />
      </SafeAreaView>
    );
  }

  // INCIDENT REPORTING
  if (screen === "incidents") {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="dark" />
        <Header title="Incident Reports" back="more" />
        <ScrollView contentContainerStyle={styles.page}>
          <View style={styles.incidentPanel}>
            <Text style={styles.cardTitle}>Submit an incident</Text>
            <Text style={styles.muted}>Record a security, safety or site-related incident. GPS is attached when permission is available.</Text>
            <Text style={styles.incidentFieldLabel}>Incident category</Text>
            <View style={styles.incidentCategories}>
              {["Security", "Safety", "Property Damage", "Medical", "Other"].map((category) => (
                <TouchableOpacity key={category} onPress={() => setIncidentCategory(category)}
                  style={[styles.incidentCategory, incidentCategory === category && styles.incidentCategoryActive]}>
                  <Text style={[styles.incidentCategoryText, incidentCategory === category && styles.incidentCategoryTextActive]}>{category}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.incidentFieldLabel}>What happened?</Text>
            <TextInput
              style={styles.incidentInput}
              multiline
              textAlignVertical="top"
              placeholder="Describe what happened, where it happened and any immediate action taken..."
              placeholderTextColor={MUTED}
              value={incidentDescription}
              onChangeText={setIncidentDescription}
              maxLength={5000}
            />
            <Text style={styles.incidentHint}>{incidentDescription.length}/5000 characters (minimum 10)</Text>
            {incidentMessage ? <Text style={styles.incidentMessage}>{incidentMessage}</Text> : null}
            <PrimaryButton title={incidentBusy ? "SUBMITTING..." : "SUBMIT INCIDENT REPORT"} onPress={submitIncident} />
            <Text style={styles.incidentHint}>If mobile data or Wi-Fi is unavailable, the report is saved locally and sync is retried when you reopen this screen or sign in again.</Text>
          </View>
          <View style={styles.sectionHeadingRow}>
            <Text style={styles.sectionTitle}>Submitted reports</Text>
            <TouchableOpacity onPress={loadIncidents}><Text style={styles.seeAll}>Refresh</Text></TouchableOpacity>
          </View>
          {incidentLoading ? <ActivityIndicator color={BLUE} /> : null}
          {incidentRows.map((item) => (
            <View key={String(item.incident_id)} style={styles.incidentReportCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>{item.category}</Text>
                <Text style={styles.incidentStatus}>{item.status}</Text>
              </View>
              <Text style={styles.notificationBody}>{item.description}</Text>
              <Text style={styles.incidentHint}>{item.occurred_at ? new Date(item.occurred_at).toLocaleString() : ""}</Text>
            </View>
          ))}
          {!incidentLoading && incidentRows.length === 0 ? <Text style={styles.muted}>No submitted reports found yet.</Text> : null}
        </ScrollView>
        <BottomNav />
      </SafeAreaView>
    );
  }

  // MY SALARY - private to the authenticated guard.
  if (screen === "payroll") {
    const money = (value: unknown) => `LKR ${Number(value || 0).toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    return <SafeAreaView style={styles.container}><StatusBar style="dark" /><Header title="My Salary" back="more" />
      <ScrollView contentContainerStyle={styles.page}>
        {payrollError ? <View style={styles.incidentPanel}><Text style={styles.error}>{payrollError}</Text></View> : null}
        {payrollLoading ? <ActivityIndicator color={BLUE} /> : null}
        {myPayroll?.staff ? <View style={styles.incidentPanel}>
          <Text style={styles.cardTitle}>{myPayroll.staff.full_name}</Text>
          <Text style={styles.muted}>Employee No: {myPayroll.staff.employee_number}</Text>
          <Text style={styles.sectionTitle}>Salary profile</Text>
          {myPayroll.staff.monthly_basic_salary == null ? <Text style={styles.muted}>No salary profile has been configured for your account yet. Please contact payroll administration.</Text> : <>
            <Text style={styles.cardTitle}>{money(myPayroll.staff.monthly_basic_salary)} / month</Text>
            <Text style={styles.muted}>Shift allowance rate: {money(myPayroll.staff.shift_allowance_rate)} per shift</Text>
            <Text style={styles.muted}>Overtime rate: {money(myPayroll.staff.overtime_hourly_rate)} per hour</Text>
          </>}
        </View> : null}
        <Text style={styles.sectionTitle}>Payroll history</Text>
        {(myPayroll?.payroll_history || []).map((item: any, index: number) => <View key={`${item.payroll_month}-${index}`} style={styles.incidentReportCard}>
          <View style={styles.rowBetween}><Text style={styles.cardTitle}>{new Date(`${String(item.payroll_month).slice(0,7)}-01T00:00:00`).toLocaleDateString(undefined,{month:"long",year:"numeric"})}</Text><Text style={styles.incidentStatus}>{item.payroll_status}</Text></View>
          <Text style={styles.muted}>Basic salary: {money(item.basic_salary)}</Text>
          <Text style={styles.muted}>Allowances: {money(Number(item.shift_allowance)+Number(item.overtime_pay)+Number(item.other_allowances))}</Text>
          <Text style={styles.muted}>Deductions: {money(item.deductions)}</Text>
          <Text style={styles.cardTitle}>Net pay: {money(item.net_pay)}</Text>
        </View>)}
        {!payrollLoading && myPayroll && (myPayroll.payroll_history || []).length === 0 ? <Text style={styles.muted}>No payroll runs have been recorded for your account yet.</Text> : null}
        <PrimaryButton title="REFRESH SALARY INFORMATION" onPress={loadMyPayroll} />
        <Text style={styles.incidentHint}>Only approved/recorded payroll data is shown here. A draft payroll run is not proof of payment.</Text>
      </ScrollView><BottomNav /></SafeAreaView>;
  }

  // MY PROFILE - loaded from authenticated backend account.
  if (screen === "profile") {
    return <SafeAreaView style={styles.container}><StatusBar style="dark" /><Header title="My Profile" back="more" />
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.incidentPanel}>
          {profileMessage ? <Text style={styles.error}>{profileMessage}</Text> : null}
          {!profileData ? <ActivityIndicator color={BLUE} /> : <>
            <Text style={styles.cardTitle}>{profileData.full_name}</Text>
            <Text style={styles.muted}>Email: {profileData.email}</Text>
            <Text style={styles.muted}>Role: {profileData.role}</Text>
            <Text style={styles.muted}>Account: {profileData.is_active ? "Active" : "Inactive"}</Text>
            <Text style={styles.muted}>Created: {profileData.created_at ? new Date(profileData.created_at).toLocaleDateString() : "Not available"}</Text>
          </>}
          <PrimaryButton title="REFRESH PROFILE" onPress={loadProfile} />
        </View>
      </ScrollView><BottomNav /></SafeAreaView>;
  }

  // SETTINGS - real server connectivity and device permission checks.
  if (screen === "settings") {
    return <SafeAreaView style={styles.container}><StatusBar style="dark" /><Header title="Settings" back="more" />
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.incidentPanel}>
          <Text style={styles.cardTitle}>Connection</Text>
          <Text style={styles.muted}>API server: {API_URL}</Text>
          <Text style={styles.muted}>Status: {serverStatus}</Text>
          <PrimaryButton title="TEST SERVER CONNECTION" onPress={checkServer} />
          <Text style={styles.cardTitle}>Location permission</Text>
          <PrimaryButton title="CHECK LOCATION PERMISSION" color={DARK_BLUE} onPress={async () => {
            const permission = await Location.getForegroundPermissionsAsync();
            setSettingsMessage(permission.granted ? "Location permission is enabled." : "Location permission is not enabled. Use the phone's app settings to allow location access.");
          }} />
          {settingsMessage ? <Text style={styles.incidentMessage}>{settingsMessage}</Text> : null}
          <Text style={styles.incidentHint}>System-wide settings such as organisation details are managed by authorised administrators in the web application.</Text>
        </View>
      </ScrollView><BottomNav /></SafeAreaView>;
  }

  // HELP & SUPPORT - support requests are stored by the backend.
  if (screen === "support") {
    return <SafeAreaView style={styles.container}><StatusBar style="dark" /><Header title="Help & Support" back="more" />
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.incidentPanel}>
          <Text style={styles.cardTitle}>Contact SecureForce support</Text>
          <Text style={styles.muted}>Describe the issue and submit a support request. Your account details will be attached automatically.</Text>
          <Text style={styles.incidentFieldLabel}>Subject</Text>
          <TextInput style={styles.incidentInput} value={supportSubject} onChangeText={setSupportSubject} placeholder="e.g. Unable to check in" placeholderTextColor={MUTED} maxLength={120} />
          <Text style={styles.incidentFieldLabel}>Message</Text>
          <TextInput style={[styles.incidentInput, { minHeight: 130 }]} multiline textAlignVertical="top" value={supportMessage} onChangeText={setSupportMessage} placeholder="Explain the problem..." placeholderTextColor={MUTED} maxLength={3000} />
          {supportFeedback ? <Text style={styles.incidentMessage}>{supportFeedback}</Text> : null}
          <PrimaryButton title={supportBusy ? "SENDING..." : "SUBMIT SUPPORT REQUEST"} onPress={submitSupportRequest} />
        </View>
      </ScrollView><BottomNav /></SafeAreaView>;
  }

  // ABOUT - product information, not fabricated operational records.
  if (screen === "about") {
    return <SafeAreaView style={styles.container}><StatusBar style="dark" /><Header title="About SecureForce" back="more" />
      <ScrollView contentContainerStyle={styles.page}><View style={styles.incidentPanel}>
        <Icon name="shield-checkmark" size={42} color={BLUE} />
        <Text style={styles.cardTitle}>SecureForce</Text>
        <Text style={styles.muted}>Staff and Rota Automation System for SST Security Service.</Text>
        <Text style={styles.muted}>SecureForce supports staff scheduling, GPS-assisted attendance, incident reporting and emergency alert workflows.</Text>
        <Text style={styles.muted}>Version: 1.0.0</Text>
      </View></ScrollView><BottomNav /></SafeAreaView>;
  }

  // GUARD SOS / SUPERVISOR EMERGENCY ALERTS.
  if (screen === "sos") {
    return <SafeAreaView style={styles.container}><StatusBar style="dark" /><Header title="Emergency SOS" back="more" />
      <ScrollView contentContainerStyle={styles.page}>
        <View style={[styles.incidentPanel, { borderColor: "#FCA5A5", borderWidth: 1 }]}>
          <Text style={[styles.cardTitle, { color: "#B91C1C" }]}>Request immediate backup</Text>
          <Text style={styles.muted}>Use only for urgent threats such as gunfire, assault, intrusion or a serious medical emergency. If safe, move to cover and contact local emergency services as well.</Text>
          <Text style={styles.incidentFieldLabel}>Emergency type</Text>
          { ["Immediate danger", "Gunfire / weapon threat", "Assault / physical attack", "Medical emergency", "Other urgent threat"].map((v) => <TouchableOpacity key={v} onPress={() => setSosType(v)} style={[styles.incidentCategory, sosType === v && { backgroundColor: "#FEE2E2", borderColor: "#DC2626" }]}><Text style={styles.incidentCategoryText}>{sosType === v ? "✓ " : ""}{v}</Text></TouchableOpacity>)}
          <Text style={styles.incidentFieldLabel}>Additional details (optional)</Text>
          <TextInput style={styles.incidentInput} value={sosDetails} onChangeText={setSosDetails} placeholder="Brief details, if safe to type..." placeholderTextColor={MUTED} multiline maxLength={1000} />
          <Text style={styles.incidentHint}>Your account identity, current time and GPS location (if available) will be sent. Do not delay seeking safety to fill this in.</Text>
          {sosMessage ? <Text style={styles.incidentMessage}>{sosMessage}</Text> : null}
          <PrimaryButton title={sosBusy ? "SENDING ALERT..." : "SEND EMERGENCY SOS"} color="#B91C1C" icon="alert-circle" onPress={confirmSOS} />
          <PrimaryButton title="VIEW MY ALERT STATUS" color={DARK_BLUE} onPress={loadEmergencyAlerts} />
          {sosRows.map((a) => <View key={String(a.alert_id)} style={styles.incidentReportCard}><Text style={styles.cardTitle}>Alert #{a.alert_id} · {a.status}</Text><Text style={styles.muted}>{a.alert_type} · {new Date(a.created_at).toLocaleString()}</Text>{a.acknowledged_at ? <Text style={styles.incidentMessage}>Acknowledged at {new Date(a.acknowledged_at).toLocaleString()}</Text> : <Text style={styles.incidentHint}>Awaiting supervisor acknowledgement.</Text>}</View>)}
        </View>
      </ScrollView><BottomNav /></SafeAreaView>;
  }

  if (screen === "emergencyAlerts") {
    return <SafeAreaView style={styles.container}><StatusBar style="dark" /><Header title="Emergency Alerts" back="more" />
      <ScrollView contentContainerStyle={styles.page}>
        <Text style={styles.muted}>This screen refreshes every 10 seconds while open. Keep it open during duty. Push notifications are not configured yet.</Text>
        <PrimaryButton title="REFRESH ALERTS" onPress={loadEmergencyAlerts} />
        {sosMessage ? <Text style={styles.error}>{sosMessage}</Text> : null}
        {sosLoading ? <ActivityIndicator color={BLUE} /> : null}
        {sosRows.map((a) => <View key={String(a.alert_id)} style={styles.incidentReportCard}>
          <Text style={[styles.cardTitle, { color: a.status === "ACKNOWLEDGED" ? "#166534" : "#B91C1C" }]}>SOS #{a.alert_id} · {a.status}</Text>
          <Text style={styles.notificationBody}>{a.guard_name} · {a.alert_type}</Text>
          <Text style={styles.muted}>{a.site_location || "Site not supplied"} · {new Date(a.created_at).toLocaleString()}</Text>
          {a.details ? <Text style={styles.notificationBody}>{a.details}</Text> : null}
          {a.latitude != null && a.longitude != null ? <Text style={styles.incidentHint}>GPS: {a.latitude}, {a.longitude}</Text> : <Text style={styles.incidentHint}>GPS unavailable</Text>}
          {a.status !== "ACKNOWLEDGED" ? <PrimaryButton title="ACKNOWLEDGE ALERT" color={DARK_BLUE} onPress={() => acknowledgeSOS(a.alert_id)} /> : <Text style={styles.incidentMessage}>Acknowledged by {a.acknowledged_by || "supervisor"}</Text>}
        </View>)}
        {!sosLoading && sosRows.length === 0 ? <Text style={styles.muted}>No emergency alerts recorded.</Text> : null}
      </ScrollView><BottomNav /></SafeAreaView>;
  }

  // MORE
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      <Header title="More" />

      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.profileCard}>
          <View style={styles.profileIcon}>
            <Icon name="person" color={GREEN} size={32} />
          </View>
          <Text style={styles.cardTitle}>{user.full_name}</Text>
          <Text style={styles.muted}>{user.email}</Text>
          <Text style={styles.roleBadge}>{user.role}</Text>
        </View>

        {([
          ...(user?.role === "SECURITY_GUARD" ? [["wallet-outline", "My Salary", "payroll"] as [string, string, Screen]] : []),
          ["alert-circle-outline", "Incident Reports", "incidents"],
          ["alert-circle-outline", user?.role === "SECURITY_GUARD" ? "Emergency SOS" : "Emergency Alerts", user?.role === "SECURITY_GUARD" ? "sos" : "emergencyAlerts"],
          ["person-outline", "My Profile", "profile"],
          ["settings-outline", "Settings", "settings"],
          ["help-circle-outline", "Help & Support", "support"],
          ["information-circle-outline", "About SecureForce", "about"],
        ] as [string, string, Screen][]).map(([icon, label, target]) => (
          <TouchableOpacity key={label} style={styles.moreItem} onPress={() => {
            if (target === "incidents") { setIncidentMessage(""); setIncidentRows([]); navigate("incidents"); loadIncidents(); }
            else if (target === "payroll") { setMyPayroll(null); navigate("payroll"); loadMyPayroll(); }
            else if (target === "profile") { setProfileData(null); navigate("profile"); loadProfile(); }
            else if (target === "settings") { setSettingsMessage(""); setServerStatus("Not checked"); navigate("settings"); }
            else if (target === "support") { setSupportFeedback(""); navigate("support"); }
            else if (target === "emergencyAlerts") { setSosMessage(""); navigate("emergencyAlerts"); loadEmergencyAlerts(); }
            else if (target === "sos") { setSosMessage(""); navigate("sos"); loadEmergencyAlerts(); }
            else navigate("about");
          }}>
            <Icon name={icon} size={21} color={target === "sos" || target === "emergencyAlerts" ? "#B91C1C" : GREEN} />
            <Text style={styles.moreLabel}>{label}</Text>
            <Icon name="chevron-forward" size={19} color={MUTED} />
          </TouchableOpacity>
        ))}

        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleLogout}
        >
          <Icon name="log-out-outline" size={20} color="#DC2626" />
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>
      </ScrollView>

      <BottomNav />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BG,
  },

  loginContent: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 25,
  },

  loginLogo: {
    alignItems: "center",
    marginBottom: 35,
  },

  logoShield: {
    width: 90,
    height: 90,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },

  brandName: {
    fontSize: 24,
    fontWeight: "900",
    color: NAVY,
    letterSpacing: 0.5,
  },

  brandSubtitle: {
    fontSize: 11,
    color: MUTED,
    marginTop: 6,
  },

  loginCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 13,
    padding: 23,
    elevation: 3,
  },

  loginTitle: {
    fontSize: 23,
    fontWeight: "bold",
    color: NAVY,
  },

  loginDescription: {
    fontSize: 12,
    color: MUTED,
    marginTop: 6,
    marginBottom: 27,
  },

  label: {
    color: NAVY,
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 7,
  },

  inputContainer: {
    height: 47,
    borderWidth: 1,
    borderColor: "#DCE4DE",
    borderRadius: 7,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 19,
    backgroundColor: "#FFFFFF",
  },

  input: {
    flex: 1,
    height: "100%",
    paddingHorizontal: 12,
    color: NAVY,
    fontSize: 13,
  },

  passwordToggle: {
    paddingHorizontal: 12,
  },

  forgot: {
    alignSelf: "flex-end",
    marginBottom: 15,
  },

  forgotText: {
    color: GREEN,
    fontSize: 11,
    fontWeight: "600",
  },

  primaryButton: {
    backgroundColor: GREEN,
    height: 48,
    borderRadius: 7,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    gap: 9,
    marginTop: 13,
  },

  primaryButtonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 13,
    letterSpacing: 0.4,
  },

  error: {
    color: "#DC2626",
    fontSize: 12,
    marginBottom: 10,
  },

  loginFooter: {
    color: MUTED,
    fontSize: 11,
    textAlign: "center",
    marginTop: 22,
  },

  loginBottom: {
    textAlign: "center",
    color: MUTED,
    fontSize: 10,
    marginTop: 28,
    letterSpacing: 1.2,
  },

  header: {
    height: 57,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 17,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },

  headerSide: {
    width: 40,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },

  smallLogo: {
    alignItems: "center",
  },

  headerTitle: {
    fontSize: 16,
    color: NAVY,
    fontWeight: "bold",
  },

  notificationDot: {
    position: "absolute",
    right: 5,
    top: 1,
    width: 7,
    height: 7,
    borderRadius: 5,
    backgroundColor: GREEN,
  },

  page: {
    padding: 17,
    paddingBottom: 30,
  },

  greetingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },

  greeting: {
    fontSize: 21,
    fontWeight: "bold",
    color: NAVY,
  },

  muted: {
    color: MUTED,
    fontSize: 11,
    lineHeight: 18,
    marginTop: 5,
  },

  overviewCard: {
    backgroundColor: GREEN,
    borderRadius: 12,
    padding: 17,
    marginBottom: 5,
  },

  overviewTitle: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "bold",
  },

  overviewDate: {
    color: "#E1F4E8",
    fontSize: 9,
  },

  statsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 17,
    gap: 8,
  },

  stat: {
    flex: 1,
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 8,
    paddingVertical: 13,
  },

  statNumber: {
    color: NAVY,
    fontSize: 23,
    fontWeight: "bold",
  },

  statLabel: {
    color: MUTED,
    fontSize: 9,
    marginTop: 5,
  },

  sectionTitle: {
    color: NAVY,
    fontSize: 15,
    fontWeight: "bold",
    marginTop: 22,
    marginBottom: 12,
  },

  quickActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
  },

  quickItem: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: "center",
    elevation: 1,
  },

  quickIconCircle: {
    width: 43,
    height: 43,
    backgroundColor: LIGHT_GREEN,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },

  quickLabel: {
    fontSize: 9,
    color: NAVY,
    fontWeight: "600",
    textAlign: "center",
  },

  sectionHeadingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  seeAll: {
    color: GREEN,
    fontSize: 11,
    fontWeight: "bold",
  },

  shiftCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 11,
    padding: 15,
    marginBottom: 12,
    elevation: 1,
  },

  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  cardTitle: {
    color: NAVY,
    fontSize: 13,
    fontWeight: "bold",
  },

  statusBadge: {
    color: GREEN,
    backgroundColor: LIGHT_GREEN,
    fontSize: 9,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
    overflow: "hidden",
  },

  shiftDate: {
    color: MUTED,
    fontSize: 10,
    marginTop: 10,
  },

  shiftInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 8,
  },

  shiftInfo: {
    color: NAVY,
    fontSize: 11,
  },

  startsSoon: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 5,
    marginTop: -5,
    marginBottom: 12,
  },

  startsSoonText: {
    color: GREEN,
    fontSize: 10,
    fontWeight: "600",
  },

  bottomNav: {
    height: 62,
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: BORDER,
    justifyContent: "space-around",
    alignItems: "center",
  },

  navItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },

  navLabel: {
    fontSize: 8,
    color: MUTED,
  },

  activeNavLabel: {
    color: GREEN,
    fontWeight: "bold",
  },

  calendarCard: {
    backgroundColor: "#FFFFFF",
    padding: 14,
    borderRadius: 11,
  },

  calendarHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
    paddingHorizontal: 8,
  },

  calendarMonth: {
    color: NAVY,
    fontSize: 13,
    fontWeight: "bold",
  },

  calendarRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginVertical: 7,
  },

  calendarDay: {
    width: "14%",
    textAlign: "center",
    color: MUTED,
    fontSize: 9,
    fontWeight: "bold",
  },

  calendarCell: {
    width: "14%",
    alignItems: "center",
    justifyContent: "center",
  },

  calendarDate: {
    width: 27,
    height: 27,
    textAlign: "center",
    textAlignVertical: "center",
    color: NAVY,
    fontSize: 11,
    overflow: "hidden",
    borderRadius: 15,
    lineHeight: 27,
  },

  selectedDate: {
    backgroundColor: GREEN,
    color: "#FFFFFF",
    fontWeight: "bold",
  },

  shiftBanner: {
    backgroundColor: LIGHT_GREEN,
    borderRadius: 10,
    padding: 17,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 15,
  },

  detailsCard: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 15,
    borderRadius: 11,
  },

  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    gap: 8,
  },

  detailLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  detailLabelText: {
    color: MUTED,
    fontSize: 11,
  },

  detailValue: {
    color: NAVY,
    fontSize: 10,
    fontWeight: "600",
    textAlign: "right",
    flexShrink: 1,
  },

  notesSection: {
    paddingVertical: 16,
  },

  clockCard: {
    backgroundColor: LIGHT_GREEN,
    padding: 22,
    borderRadius: 12,
    alignItems: "center",
  },

  clockCheck: {
    width: 43,
    height: 43,
    borderRadius: 24,
    backgroundColor: GREEN,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 13,
  },

  clockStatus: {
    color: NAVY,
    fontSize: 14,
    fontWeight: "bold",
  },

  clockMain: {
    color: GREEN,
    fontSize: 21,
    fontWeight: "bold",
    marginTop: 5,
  },

  mapPlaceholder: {
    height: 190,
    backgroundColor: "#E8F0E9",
    marginTop: 18,
    borderRadius: 11,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },

  mapCircle: {
    width: 85,
    height: 85,
    backgroundColor: "#C8E8D1",
    borderRadius: 50,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#A2D5B2",
  },

  locationSummary: {
    backgroundColor: "#FFFFFF",
    padding: 14,
    borderRadius: 9,
    marginBottom: 8,
  },

  centerNote: {
    textAlign: "center",
    color: MUTED,
    fontSize: 10,
    lineHeight: 17,
    marginTop: 15,
  },

  locationCard: {
    backgroundColor: "#FFFFFF",
    padding: 22,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 25,
  },

  shieldCircle: {
    width: 110,
    height: 110,
    borderRadius: 60,
    backgroundColor: LIGHT_GREEN,
    justifyContent: "center",
    alignItems: "center",
  },

  locationTitle: {
    fontSize: 19,
    fontWeight: "bold",
    color: GREEN,
    marginTop: 19,
  },

  locationInfo: {
    width: "100%",
    alignItems: "center",
    marginTop: 26,
    marginBottom: 18,
  },

  accuracyText: {
    color: GREEN,
    fontSize: 12,
    marginTop: 6,
    fontWeight: "600",
  },

  tabs: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    borderRadius: 8,
    padding: 4,
    marginBottom: 16,
  },

  tab: {
    flex: 1,
    padding: 10,
    alignItems: "center",
    borderRadius: 6,
  },

  activeTab: {
    backgroundColor: LIGHT_GREEN,
    borderBottomWidth: 2,
    borderBottomColor: GREEN,
  },

  tabText: {
    color: MUTED,
    fontSize: 11,
  },

  activeTabText: {
    color: GREEN,
    fontWeight: "bold",
  },

  notificationCard: {
    backgroundColor: "#FFFFFF",
    padding: 14,
    borderRadius: 10,
    marginBottom: 10,
    flexDirection: "row",
    gap: 12,
    elevation: 1,
  },

  notificationIcon: {
    width: 38,
    height: 38,
    borderRadius: 20,
    backgroundColor: LIGHT_GREEN,
    alignItems: "center",
    justifyContent: "center",
  },

  notificationTime: {
    color: MUTED,
    fontSize: 9,
  },

  notificationBody: {
    color: NAVY,
    fontSize: 10,
    lineHeight: 16,
    marginTop: 7,
  },

  profileCard: {
    backgroundColor: "#FFFFFF",
    padding: 22,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 18,
  },

  profileIcon: {
    width: 65,
    height: 65,
    backgroundColor: LIGHT_GREEN,
    borderRadius: 35,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },

  roleBadge: {
    color: GREEN,
    backgroundColor: LIGHT_GREEN,
    fontSize: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    marginTop: 12,
    overflow: "hidden",
  },

  moreItem: {
    backgroundColor: "#FFFFFF",
    padding: 16,
    borderRadius: 9,
    marginBottom: 9,
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
  },

  moreLabel: {
    color: NAVY,
    fontSize: 12,
    flex: 1,
  },

  logoutButton: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 9,
    padding: 17,
    marginTop: 15,
  },

  logoutText: {
    color: "#DC2626",
    fontWeight: "bold",
    fontSize: 12,
  },
  incidentPanel: { backgroundColor: "#FFFFFF", borderRadius: 14, padding: 16, marginBottom: 20, gap: 10 },
  incidentFieldLabel: { color: NAVY, fontWeight: "700", fontSize: 13, marginTop: 8 },
  incidentCategories: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  incidentCategory: { borderWidth: 1, borderColor: BORDER, borderRadius: 18, paddingVertical: 8, paddingHorizontal: 11 },
  incidentCategoryActive: { backgroundColor: LIGHT_BLUE, borderColor: BLUE },
  incidentCategoryText: { color: NAVY, fontSize: 11 },
  incidentCategoryTextActive: { color: BLUE, fontWeight: "700" },
  incidentInput: { minHeight: 125, borderWidth: 1, borderColor: BORDER, borderRadius: 10, padding: 12, color: NAVY, fontSize: 13 },
  incidentHint: { color: MUTED, fontSize: 10, lineHeight: 15 },
  incidentMessage: { color: BLUE, fontSize: 12, lineHeight: 18 },
  incidentReportCard: { backgroundColor: "#FFFFFF", padding: 14, borderRadius: 11, marginBottom: 10, gap: 8 },
  incidentStatus: { color: BLUE, fontSize: 10, fontWeight: "700" },
});
