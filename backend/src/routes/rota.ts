
import { Router } from "express";
import { pool } from "../db.js";
import {
  authenticateToken,
  authorizeRoles
} from "../middleware/auth.js";
import type { AuthRequest } from "../middleware/auth.js";

const router = Router();

const allowedRoles = ["SITE_SUPERVISOR", "SYSTEM_ADMIN"];

// Validate same-day shift times.
function isValidTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value);
}

function isValidShiftTime(start: string, end: string): boolean {
  return (
    isValidTime(start) &&
    isValidTime(end) &&
    start > "" &&
    end > "" &&
    toSeconds(end) > toSeconds(start)
  );
}

function toSeconds(value: string): number {
  const parts = value.split(":").map(Number);
  return parts[0] * 3600 + parts[1] * 60 + (parts[2] || 0);
}

function isValidCoordinates(
  latitude: number | null,
  longitude: number | null
): boolean {
  if (latitude === null && longitude === null) {
    return true;
  }

  return (
    latitude !== null &&
    longitude !== null &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

// Check whether a staff member already has an overlapping active shift.
async function hasOverlappingShift(
  staffId: number,
  shiftDate: string,
  startTime: string,
  endTime: string,
  excludeRotaId?: number
): Promise<boolean> {
  const result = await pool.query(
    `SELECT rota_id
     FROM public.rota
     WHERE staff_id = $1
       AND shift_date = $2
       AND UPPER(COALESCE(shift_status, 'SCHEDULED')) <> 'CANCELLED'
       AND start_time < $4::time
       AND end_time > $3::time
       AND ($5::integer IS NULL OR rota_id <> $5)
     LIMIT 1`,
    [staffId, shiftDate, startTime, endTime, excludeRotaId ?? null]
  );

  return result.rows.length > 0;
}
// GET shifts assigned to the logged-in security guard
router.get(
  "/my-shifts",
  authenticateToken,
  authorizeRoles("SECURITY_GUARD"),
  async (req, res) => {
    try {
      const userId = (req as AuthRequest).user?.userId;

      if (!userId) {
        return res.status(401).json({
          status: "error",
          message: "User authentication information is missing"
        });
      }

      const result = await pool.query(
        `SELECT
          r.rota_id,
          r.staff_id,
          s.employee_number,
          s.full_name,
          r.shift_date,
          r.start_time,
          r.end_time,
          r.site_location,
          r.site_latitude,
          r.site_longitude,
          r.shift_status,
          r.notes
         FROM public.rota r
         INNER JOIN public.staff s
           ON r.staff_id = s.staff_id
         WHERE s.user_id = $1
         ORDER BY r.shift_date ASC, r.start_time ASC
         LIMIT 100`,
        [userId]
      );

      return res.status(200).json({
        status: "success",
        count: result.rows.length,
        shifts: result.rows
      });
    } catch (error) {
      console.error("Get guard shifts error:", error);

      return res.status(500).json({
        status: "error",
        message: "Could not retrieve your assigned shifts"
      });
    }
  }
);

// GET all rota shifts
router.get(
  "/",
  authenticateToken,
  authorizeRoles(...allowedRoles),
  async (_req, res) => {
    try {
      const result = await pool.query(`
        SELECT
          r.rota_id,
          r.staff_id,
          s.employee_number,
          s.full_name,
          r.shift_date,
          r.start_time,
          r.end_time,
          r.site_location,
          r.site_latitude,
          r.site_longitude,
          r.shift_status,
          r.notes,
          r.created_at
        FROM public.rota r
        JOIN public.staff s ON r.staff_id = s.staff_id
        ORDER BY r.shift_date DESC, r.start_time ASC
      `);

      return res.status(200).json({
        status: "success",
        count: result.rows.length,
        rota: result.rows
      });
    } catch (error) {
      console.error("View rota error:", error);
      return res.status(500).json({
        status: "error",
        message: "Could not retrieve rota shifts"
      });
    }
  }
);

// POST create a shift
router.post(
  "/",
  authenticateToken,
  authorizeRoles(...allowedRoles),
  async (req, res) => {
    try {
      const {
        staff_id,
        shift_date,
        start_time,
        end_time,
        site_location,
        site_latitude,
        site_longitude,
        notes
      } = req.body;

      if (
        !staff_id ||
        !shift_date ||
        !start_time ||
        !end_time ||
        !site_location?.trim()
      ) {
        return res.status(400).json({
          status: "error",
          message: "Staff, date, start time, end time and site location are required"
        });
      }

      const staffId = Number(staff_id);
      const siteLatitude =
  site_latitude == null || site_latitude === ""
    ? null
    : Number(site_latitude);

const siteLongitude =
  site_longitude == null || site_longitude === ""
    ? null
    : Number(site_longitude);

if (!isValidCoordinates(siteLatitude, siteLongitude)) {
  return res.status(400).json({
    status: "error",
    message: "Please provide valid latitude and longitude coordinates."
  });
}

      if (!Number.isInteger(staffId) || staffId <= 0) {
        return res.status(400).json({
          status: "error",
          message: "Invalid staff ID"
        });
      }

      if (!isValidShiftTime(start_time, end_time)) {
        return res.status(400).json({
          status: "error",
          message: "Invalid shift time. End time must be later than start time."
        });
      }

      const staffResult = await pool.query(
        `SELECT staff_id FROM public.staff
         WHERE staff_id = $1
           AND UPPER(employment_status) <> 'INACTIVE'`,
        [staffId]
      );

      if (staffResult.rows.length === 0) {
        return res.status(404).json({
          status: "error",
          message: "Active staff member not found"
        });
      }

      const overlap = await hasOverlappingShift(
        staffId,
        shift_date,
        start_time,
        end_time
      );

      if (overlap) {
        return res.status(409).json({
          status: "error",
          message: "This staff member already has an overlapping shift."
        });
      }

      const result = await pool.query(
  `INSERT INTO public.rota
    (
      staff_id,
      shift_date,
      start_time,
      end_time,
      site_location,
      site_latitude,
      site_longitude,
      notes
    )
   VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
   RETURNING *`,
  [
    staffId,
    shift_date,
    start_time,
    end_time,
    site_location.trim(),
    siteLatitude,
    siteLongitude,
    notes?.trim() || null
  ]
);

      return res.status(201).json({
        status: "success",
        message: "Shift created successfully",
        rota: result.rows[0]
      });
    } catch (error: any) {
      if (error.code === "23503") {
        return res.status(400).json({
          status: "error",
          message: "Invalid staff member"
        });
      }

      console.error("Create rota error:", error);
      return res.status(500).json({
        status: "error",
        message: "Could not create shift"
      });
    }
  }
);

// PUT update a shift
router.put(
  "/:id",
  authenticateToken,
  authorizeRoles(...allowedRoles),
  async (req, res) => {
    try {
      const rotaId = Number(req.params.id);

      if (!Number.isInteger(rotaId) || rotaId <= 0) {
        return res.status(400).json({
          status: "error",
          message: "Invalid shift ID"
        });
      }

      // Retrieve the existing shift so partial updates are supported.
      const existingResult = await pool.query(
        `SELECT * FROM public.rota WHERE rota_id = $1`,
        [rotaId]
      );

      if (existingResult.rows.length === 0) {
        return res.status(404).json({
          status: "error",
          message: "Shift not found"
        });
      }

      const existing = existingResult.rows[0];

      const staffId = Number(req.body.staff_id ?? existing.staff_id);
      const shiftDate = req.body.shift_date ?? existing.shift_date;
      const startTime = req.body.start_time ?? existing.start_time;
      const endTime = req.body.end_time ?? existing.end_time;
      const siteLocation =
        req.body.site_location === undefined
          ? existing.site_location
          : req.body.site_location?.trim();
      const siteLatitude =
  req.body.site_latitude === undefined
    ? existing.site_latitude ?? null
    : req.body.site_latitude == null || req.body.site_latitude === ""
      ? null
      : Number(req.body.site_latitude);

const siteLongitude =
  req.body.site_longitude === undefined
    ? existing.site_longitude ?? null
    : req.body.site_longitude == null || req.body.site_longitude === ""
      ? null
      : Number(req.body.site_longitude);

      const shiftStatus = req.body.shift_status ?? existing.shift_status;
      const notes =
        req.body.notes === undefined
          ? existing.notes
          : req.body.notes?.trim() || null;

      if (
        !Number.isInteger(staffId) ||
        staffId <= 0 ||
        !shiftDate ||
        !startTime ||
        !endTime ||
        !siteLocation ||
        !isValidCoordinates(siteLatitude, siteLongitude)
      ) {
        return res.status(400).json({
          status: "error",
          message: "Please supply valid shift details."
        });
      }

      if (!isValidShiftTime(startTime, endTime)) {
        return res.status(400).json({
          status: "error",
          message: "Invalid shift time. End time must be later than start time."
        });
      }

      const staffResult = await pool.query(
        `SELECT staff_id FROM public.staff
         WHERE staff_id = $1
           AND UPPER(employment_status) <> 'INACTIVE'`,
        [staffId]
      );

      if (staffResult.rows.length === 0) {
        return res.status(404).json({
          status: "error",
          message: "Active staff member not found"
        });
      }

      if (String(shiftStatus).toUpperCase() !== "CANCELLED") {
        const overlap = await hasOverlappingShift(
          staffId,
          shiftDate,
          startTime,
          endTime,
          rotaId
        );

        if (overlap) {
          return res.status(409).json({
            status: "error",
            message: "This staff member already has an overlapping shift."
          });
        }
      }

      const result = await pool.query(
  `UPDATE public.rota
   SET
     staff_id = $1,
     shift_date = $2,
     start_time = $3,
     end_time = $4,
     site_location = $5,
     site_latitude = $6,
     site_longitude = $7,
     shift_status = $8,
     notes = $9
   WHERE rota_id = $10
   RETURNING *`,
  [
    staffId,
    shiftDate,
    startTime,
    endTime,
    siteLocation,
    siteLatitude,
    siteLongitude,
    shiftStatus,
    notes,
    rotaId
  ]
);

      return res.status(200).json({
        status: "success",
        message: "Shift updated successfully",
        rota: result.rows[0]
      });
    } catch (error) {
      console.error("Update rota error:", error);
      return res.status(500).json({
        status: "error",
        message: "Could not update shift. Check the supplied details."
      });
    }
  }
);

// DELETE endpoint: cancel a shift, preserving its record
router.delete(
  "/:id",
  authenticateToken,
  authorizeRoles(...allowedRoles),
  async (req, res) => {
    try {
      const result = await pool.query(
        `UPDATE public.rota
         SET shift_status = 'CANCELLED'
         WHERE rota_id = $1
         RETURNING *`,
        [req.params.id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          status: "error",
          message: "Shift not found"
        });
      }

      return res.status(200).json({
        status: "success",
        message: "Shift cancelled successfully",
        rota: result.rows[0]
      });
    } catch (error) {
      console.error("Cancel rota error:", error);
      return res.status(500).json({
        status: "error",
        message: "Could not cancel shift"
      });
    }
  }
);

export default router;
