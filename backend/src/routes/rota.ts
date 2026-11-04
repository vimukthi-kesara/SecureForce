import { Router } from "express";
import { pool } from "../db.js";
import {
  authenticateToken,
  authorizeRoles
} from "../middleware/auth.js";

const router = Router();

const allowedRoles = ["SITE_SUPERVISOR", "SYSTEM_ADMIN"];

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

      const staffResult = await pool.query(
        `SELECT staff_id FROM public.staff
         WHERE staff_id = $1 AND employment_status <> 'INACTIVE'`,
        [staff_id]
      );

      if (staffResult.rows.length === 0) {
        return res.status(404).json({
          status: "error",
          message: "Active staff member not found"
        });
      }

      const result = await pool.query(
        `INSERT INTO public.rota
          (staff_id, shift_date, start_time, end_time, site_location, notes)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [
          staff_id,
          shift_date,
          start_time,
          end_time,
          site_location.trim(),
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
      const { id } = req.params;
      const {
        staff_id,
        shift_date,
        start_time,
        end_time,
        site_location,
        shift_status,
        notes
      } = req.body;

      const result = await pool.query(
        `UPDATE public.rota
         SET
           staff_id = COALESCE($1, staff_id),
           shift_date = COALESCE($2, shift_date),
           start_time = COALESCE($3, start_time),
           end_time = COALESCE($4, end_time),
           site_location = COALESCE($5, site_location),
           shift_status = COALESCE($6, shift_status),
           notes = COALESCE($7, notes)
         WHERE rota_id = $8
         RETURNING *`,
        [
          staff_id ?? null,
          shift_date ?? null,
          start_time ?? null,
          end_time ?? null,
          site_location?.trim() || null,
          shift_status ?? null,
          notes ?? null,
          id
        ]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          status: "error",
          message: "Shift not found"
        });
      }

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