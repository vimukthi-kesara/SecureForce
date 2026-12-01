
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { pool } from "./db.js";
import authRoutes from "./routes/auth.js";
import { authenticateToken, authorizeRoles } from "./middleware/auth.js";
import staffRoutes from "./routes/staff.js";
import userRoutes from "./routes/users.js";
import rotaRoutes from "./routes/rota.js";
import payrollRoutes from "./routes/payroll.js";
import attendanceRoutes from "./routes/attendance.js";
import dashboardRoutes from "./routes/dashboard.js";
import reportsRoutes from "./routes/reports.js";
import notificationsRoutes from "./routes/notifications.js";
import settingsRoutes from "./routes/settings.js";
import profileRoutes from "./routes/profile.js";
import emergencyAlertsRoutes from "./routes/emergencyAlerts.js";
import supportRoutes from "./routes/support.js";
import incidentsRoutes from "./routes/incidents.js";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT ?? 5000);

app.use(cors());
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/staff", staffRoutes);
app.use("/api/users", userRoutes);
app.use("/api/rota", rotaRoutes);
app.use("/api/payroll", payrollRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/reports", reportsRoutes);
app.use("/api/notifications", notificationsRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/emergency-alerts", emergencyAlertsRoutes);
app.use("/api/support", supportRoutes);
app.use("/api/incidents", incidentsRoutes);

app.get("/", (_req, res) => {
  res.json({ message: "SecureForce API is running!" });
});

app.get("/api/health", (_req, res) => {
  res.json({
    status: "OK",
    project: "SecureForce",
  });
});

app.get("/api/db-test", async (_req, res) => {
  try {
    const result = await pool.query("SELECT NOW() AS current_time");
    res.json({
      status: "Connected",
      database: "secureforce_db",
      time: result.rows[0].current_time,
    });
  } catch (error) {
  const detail =
    error instanceof Error ? error.message : String(error);

  console.error("Database connection failed:", detail);

  res.status(500).json({
    status: "Error",
    message: detail,
  });
}
});

// Test authenticated access
app.get(
    "/api/protected",
    authenticateToken,
    (req, res) => {
        res.json({
            status: "success",
            message: "Authenticated access granted"
        });
    }
);

// Security Guard access
app.get(
    "/api/guard-test",
    authenticateToken,
    authorizeRoles("SECURITY_GUARD"),
    (req, res) => {
        res.json({
            status: "success",
            message: "Security Guard access granted"
        });
    }
);

// System Admin access
app.get(
    "/api/admin-test",
    authenticateToken,
    authorizeRoles("SYSTEM_ADMIN"),
    (req, res) => {
        res.json({
            status: "success",
            message: "System Admin access granted"
        });
    }
);

app.listen(PORT, () => {
  console.log(`SecureForce API running at http://localhost:${PORT}`);
});


