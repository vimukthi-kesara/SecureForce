
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { pool } from "./db.js";
import authRoutes from "./routes/auth.js";
import { authenticateToken, authorizeRoles } from "./middleware/auth.js";
import staffRoutes from "./routes/staff.js";
import userRoutes from "./routes/users.js";
import rotaRoutes from "./routes/rota.js";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT ?? 5000);

app.use(cors());
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/staff", staffRoutes);
app.use("/api/users", userRoutes);
app.use("/api/rota", rotaRoutes);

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
    console.error("Database connection failed:", error);
    res.status(500).json({
      status: "Error",
      message: "Database connection failed. Check server logs.",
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


