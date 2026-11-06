
import { Router, Response } from "express";
import { pool } from "../db.js";
import {
  authenticateToken,
  AuthRequest,
} from "../middleware/auth.js";

const router = Router();

router.use(authenticateToken);

// Default allowed distance from the assigned duty site.
const GEOFENCE_RADIUS_METERS = 1000;

// Calculate the distance between two GPS coordinates.
function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const earthRadius = 6371000;
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return earthRadius * c;
}

// GET /api/attendance
// Admins and supervisors can view all records.
// Guards can view only their own attendance.
router.get("/", async (req, res: Response) => {
  try {
    const authReq = req as AuthRequest;
    const userId = authReq.user?.userId;
    const role = authReq.user?.role;

    if (!userId) {
      return res.status(401).json({
        message: "User authentication required.",
      });
    }

    let query = `
      SELECT
        a.*,
        r.shift_date,
        r.start_time,
        r.end_time,
        r.site_location,
        r.site_latitude,
        r.site_longitude,
        s.staff_id,
        s.employee_number,
        s.full_name
      FROM attendance_records a
      JOIN rota r ON a.rota_id = r.rota_id
      JOIN staff s ON r.staff_id = s.staff_id
    `;

    const values: number[] = [];

    if (role === "SECURITY_GUARD") {
      query += ` WHERE s.user_id = $1`;
      values.push(Number(userId));
    } else if (
      role !== "SYSTEM_ADMIN" &&
      role !== "SITE_SUPERVISOR"
    ) {
      return res.status(403).json({
        message: "You are not authorized to view attendance.",
      });
    }

    query += ` ORDER BY r.shift_date DESC, r.start_time DESC`;

    const result = await pool.query(query, values);

    return res.json({
      status: "success",
      attendance: result.rows,
    });
  } catch (error) {
    console.error("Attendance retrieval error:", error);

    return res.status(500).json({
      message: "Failed to retrieve attendance records.",
    });
  }
});

// POST /api/attendance/:rotaId/check-in
router.post("/:rotaId/check-in", async (req, res: Response) => {
  try {
    const authReq = req as AuthRequest;
    const userId = authReq.user?.userId;
    const role = authReq.user?.role;
    const rotaId = Number(req.params.rotaId);

    if (role !== "SECURITY_GUARD") {
      return res.status(403).json({
        message: "Only security guards can check in.",
      });
    }

    if (!Number.isInteger(rotaId) || rotaId <= 0) {
      return res.status(400).json({
        message: "Invalid rota ID.",
      });
    }

    const { latitude, longitude } = req.body;

// Both GPS coordinates are compulsory for check-in.
if (
  typeof latitude !== "number" ||
  !Number.isFinite(latitude) ||
  latitude < -90 ||
  latitude > 90 ||
  typeof longitude !== "number" ||
  !Number.isFinite(longitude) ||
  longitude < -180 ||
  longitude > 180
) {
  return res.status(400).json({
    message: "Valid GPS coordinates are required for check-in.",
  });
}

    const shift = await pool.query(
  `SELECT
     r.rota_id,
     r.site_location,
     r.site_latitude,
     r.site_longitude
   FROM rota r
   JOIN staff s ON r.staff_id = s.staff_id
   WHERE r.rota_id = $1
     AND s.user_id = $2
     AND UPPER(r.shift_status) <> 'CANCELLED'`,
  [rotaId, userId]
);

    if (shift.rows.length === 0) {
      return res.status(404).json({
        message: "Shift not found or not assigned to you.",
      });
    }

    const assignedShift = shift.rows[0];

// A shift must have a saved duty-site location.
if (
  assignedShift.site_latitude == null ||
  assignedShift.site_longitude == null
) {
  return res.status(400).json({
    message:
      "Duty-site GPS location has not been configured for this shift. Please contact your supervisor.",
  });
}

const siteLatitude = Number(assignedShift.site_latitude);
const siteLongitude = Number(assignedShift.site_longitude);

const distance = calculateDistance(
  siteLatitude,
  siteLongitude,
  latitude,
  longitude
);

// Reject check-in if the guard is outside the allowed radius.
if (distance > GEOFENCE_RADIUS_METERS) {
  return res.status(403).json({
    status: "error",
    message: "You are outside the permitted duty-site check-in area.",
    distance: Math.round(distance),
    allowed_radius: GEOFENCE_RADIUS_METERS,
  });
}

    const result = await pool.query(
      `INSERT INTO attendance_records (
         rota_id,
         check_in_time,
         check_in_latitude,
         check_in_longitude,
         attendance_status
       )
       VALUES ($1, NOW(), $2, $3, 'PRESENT')
       ON CONFLICT (rota_id)
       DO UPDATE SET
         check_in_time = NOW(),
         check_in_latitude = EXCLUDED.check_in_latitude,
         check_in_longitude = EXCLUDED.check_in_longitude,
         attendance_status = 'PRESENT',
         updated_at = CURRENT_TIMESTAMP
       WHERE attendance_records.check_in_time IS NULL
       RETURNING *`,
      [rotaId, latitude ?? null, longitude ?? null]
    );

    if (result.rows.length === 0) {
      return res.status(409).json({
        message: "You have already checked in for this shift.",
      });
    }

    return res.status(201).json({
      status: "success",
      message: "Check-in recorded successfully.",
      attendance: result.rows[0],
    });
  } catch (error) {
    console.error("Attendance check-in error:", error);

    return res.status(500).json({
      message: "Failed to record check-in.",
    });
  }
});

// POST /api/attendance/:rotaId/check-out
router.post("/:rotaId/check-out", async (req, res: Response) => {
  try {
    const authReq = req as AuthRequest;
    const userId = authReq.user?.userId;
    const role = authReq.user?.role;
    const rotaId = Number(req.params.rotaId);

    if (role !== "SECURITY_GUARD") {
      return res.status(403).json({
        message: "Only security guards can check out.",
      });
    }

    if (!Number.isInteger(rotaId) || rotaId <= 0) {
      return res.status(400).json({
        message: "Invalid rota ID.",
      });
    }

    const { latitude, longitude } = req.body;

    if (
      (latitude !== undefined &&
        (typeof latitude !== "number" ||
          !Number.isFinite(latitude) ||
          latitude < -90 ||
          latitude > 90)) ||
      (longitude !== undefined &&
        (typeof longitude !== "number" ||
          !Number.isFinite(longitude) ||
          longitude < -180 ||
          longitude > 180))
    ) {
      return res.status(400).json({
        message: "Invalid GPS coordinates.",
      });
    }

    const result = await pool.query(
      `UPDATE attendance_records a
       SET
         check_out_time = NOW(),
         check_out_latitude = $1,
         check_out_longitude = $2,
         updated_at = CURRENT_TIMESTAMP
       FROM rota r
       JOIN staff s ON r.staff_id = s.staff_id
       WHERE a.rota_id = r.rota_id
         AND a.rota_id = $3
         AND s.user_id = $4
         AND a.check_in_time IS NOT NULL
         AND a.check_out_time IS NULL
       RETURNING a.*`,
      [latitude ?? null, longitude ?? null, rotaId, userId]
    );

    if (result.rows.length === 0) {
      return res.status(409).json({
        message:
          "Unable to check out. Check in first or verify that you have not already checked out.",
      });
    }

    return res.json({
      status: "success",
      message: "Check-out recorded successfully.",
      attendance: result.rows[0],
    });
  } catch (error) {
    console.error("Attendance check-out error:", error);

    return res.status(500).json({
      message: "Failed to record check-out.",
    });
  }
});

export default router;
