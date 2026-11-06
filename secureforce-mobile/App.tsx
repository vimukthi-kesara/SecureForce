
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
} from "react-native";
import * as Location from "expo-location";

const API_URL = "http://192.168.8.121:5000";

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

const shifts = [
  {
    title: "Evening Shift",
    date: "May 20, 2024",
    time: "14:00 - 22:00",
    location: "Main Gate",
  },
  {
    title: "Night Shift",
    date: "May 21, 2024",
    time: "22:00 - 06:00",
    location: "Warehouse Gate",
  },
];

export default function App() {
  const [screen, setScreen] = useState<Screen>("login");
  const [email, setEmail] = useState("guard@secureforce.com");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [token, setToken] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [attendanceByRota, setAttendanceByRota] = useState<
  Record<number, ApiAttendance>
>({});
  const [attendanceBusy, setAttendanceBusy] = useState(false);
  const [locationMessage, setLocationMessage] = useState("");
  const [notificationsTab, setNotificationsTab] = useState("All");
  const [showPassword, setShowPassword] = useState(false);
  const [myShifts, setMyShifts] = useState<ApiShift[]>([]);
  const [shiftsLoading, setShiftsLoading] = useState(false);
  const [shiftsError, setShiftsError] = useState("");
  const [selectedShift, setSelectedShift] = useState<ApiShift | null>(null);

  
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


  const firstName = user?.full_name?.split(" ")[0] || "John";

  const selectedAttendance = selectedShift
  ? attendanceByRota[selectedShift.rota_id]
  : undefined;

const clockedIn = Boolean(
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

    const response = await fetch(
      `${API_URL}/api/attendance/${selectedShift.rota_id}/${action}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          latitude,
          longitude,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
  let errorMessage =
    data.message || "Attendance could not be recorded.";

  if (
    action === "check-in" &&
    data.distance !== undefined &&
    data.allowed_radius !== undefined
  ) {
    errorMessage +=
      `\n\nYour distance: ${data.distance} metres` +
      `\nPermitted radius: ${data.allowed_radius} metres`;
  }

  throw new Error(errorMessage);
}

    if (data.attendance) {
      setAttendanceByRota((current) => ({
        ...current,
        [selectedShift.rota_id]: data.attendance,
      }));
    }

    setLocationMessage(
      action === "check-in"
        ? "Your check-in was recorded successfully."
        : "Your check-out was recorded successfully."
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
        <View style={styles.notificationDot} />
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

              <TouchableOpacity style={styles.forgot}>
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
              <Text style={styles.muted}>Good morning</Text>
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
                ["1", "Shift Today"],
                ["8.0", "Hours"],
                ["0", "Pending Tasks"],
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
            ].map((item) => (
              <TouchableOpacity
                key={item.label}
                style={styles.quickItem}
                onPress={() => {
  setLocationMessage("");
  navigate("location");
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
) : myShifts.filter(
    (shift) =>
      shift.shift_status.toUpperCase() !== "CANCELLED"
  ).length > 0 ? (
  <ShiftCard
    shift={
      myShifts
        .filter(
          (shift) =>
            shift.shift_status.toUpperCase() !== "CANCELLED"
        )
        .sort(
          (a, b) =>
            new Date(a.shift_date).getTime() -
            new Date(b.shift_date).getTime()
        )[0]
    }
    onPress={() => {
      const upcoming = myShifts
        .filter(
          (shift) =>
            shift.shift_status.toUpperCase() !== "CANCELLED"
        )
        .sort(
          (a, b) =>
            new Date(a.shift_date).getTime() -
            new Date(b.shift_date).getTime()
        )[0];

      setSelectedShift(upcoming);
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
                Since 14:02 · May 20, 2024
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

  // NOTIFICATIONS
  if (screen === "notifications") {
    const notifications = [
      {
        icon: "calendar-outline",
        title: "Shift Reminder",
        body: "Your Evening Shift starts at 14:00 today.",
        time: "10:00 AM",
        category: "Unread",
      },
      {
        icon: "notifications-outline",
        title: "New Announcement",
        body: "Team meeting on May 22 at 10:00 AM.",
        time: "Yesterday",
        category: "Unread",
      },
      {
        icon: "calendar-outline",
        title: "Schedule Update",
        body: "Your schedule for May 25 has been updated.",
        time: "May 18",
        category: "Read",
      },
      {
        icon: "settings-outline",
        title: "System Notification",
        body: "Please update your profile information.",
        time: "May 15",
        category: "Read",
      },
    ];

    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="dark" />
        <Header title="Notifications" />

        <ScrollView contentContainerStyle={styles.page}>
          <View style={styles.tabs}>
            {["All", "Unread", "Read"].map((tab) => (
              <TouchableOpacity
                key={tab}
                style={[
                  styles.tab,
                  notificationsTab === tab && styles.activeTab,
                ]}
                onPress={() => setNotificationsTab(tab)}
              >
                <Text
                  style={[
                    styles.tabText,
                    notificationsTab === tab && styles.activeTabText,
                  ]}
                >
                  {tab}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {notifications
            .filter(
              (item) =>
                notificationsTab === "All" ||
                item.category === notificationsTab
            )
            .map((item) => (
              <View key={item.title} style={styles.notificationCard}>
                <View style={styles.notificationIcon}>
                  <Icon name={item.icon} size={22} color={GREEN} />
                </View>

                <View style={{ flex: 1 }}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardTitle}>{item.title}</Text>
                    <Text style={styles.notificationTime}>{item.time}</Text>
                  </View>

                  <Text style={styles.notificationBody}>
                    {item.body}
                  </Text>
                </View>
              </View>
            ))}
        </ScrollView>

        <BottomNav />
      </SafeAreaView>
    );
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

        {[
          ["person-outline", "My Profile"],
          ["settings-outline", "Settings"],
          ["help-circle-outline", "Help & Support"],
          ["information-circle-outline", "About SecureForce"],
        ].map(([icon, label]) => (
          <TouchableOpacity key={label} style={styles.moreItem}>
            <Icon name={icon} size={21} color={GREEN} />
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
});
