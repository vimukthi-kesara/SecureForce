import { Router, Response } from "express";
import { pool } from "../db.js";
import { authenticateToken, authorizeRoles } from "../middleware/auth.js";

const router = Router();
router.use(authenticateToken, authorizeRoles("SITE_SUPERVISOR", "SYSTEM_ADMIN"));

// GET /api/dashboard - live operational summary for the current database date.
router.get("/", async (_req, res: Response) => {
  try {
    const [staffResult, shiftResult, activityResult] = await Promise.all([
      pool.query(`
        SELECT
          COUNT(*)::integer AS total_staff,
          COUNT(*) FILTER (
            WHERE UPPER(COALESCE(employment_status, 'ACTIVE')) <> 'INACTIVE'
          )::integer AS active_staff
        FROM public.staff
      `),
      pool.query(`
        SELECT
          COUNT(*) FILTER (
            WHERE UPPER(COALESCE(r.shift_status, 'SCHEDULED')) <> 'CANCELLED'
          )::integer AS active_shifts_today,
          COUNT(DISTINCT NULLIF(BTRIM(r.site_location), '')) FILTER (
            WHERE UPPER(COALESCE(r.shift_status, 'SCHEDULED')) <> 'CANCELLED'
          )::integer AS posts_today,
          COUNT(*)::integer AS total_shifts,
          COUNT(*) FILTER (
            WHERE UPPER(COALESCE(r.shift_status, 'SCHEDULED')) = 'CANCELLED'
          )::integer AS cancelled,
          COUNT(*) FILTER (
            WHERE UPPER(COALESCE(r.shift_status, 'SCHEDULED')) <> 'CANCELLED'
              AND a.check_out_time IS NOT NULL
          )::integer AS completed,
          COUNT(*) FILTER (
            WHERE UPPER(COALESCE(r.shift_status, 'SCHEDULED')) <> 'CANCELLED'
              AND a.check_in_time IS NOT NULL
              AND a.check_out_time IS NULL
          )::integer AS ongoing,
          COUNT(*) FILTER (
            WHERE UPPER(COALESCE(r.shift_status, 'SCHEDULED')) <> 'CANCELLED'
              AND a.check_in_time IS NULL
          )::integer AS upcoming,
          COUNT(*) FILTER (
            WHERE a.check_in_time IS NOT NULL AND a.check_out_time IS NULL
          )::integer AS open_attendance
        FROM public.rota r
        LEFT JOIN public.attendance_records a ON a.rota_id = r.rota_id
        WHERE r.shift_date = CURRENT_DATE
      `),
      pool.query(`
        SELECT activity, occurred_at, activity_type
        FROM (
          SELECT
            'Checked in: ' || s.full_name || ' at ' || COALESCE(r.site_location, 'assigned site') AS activity,
            a.check_in_time AS occurred_at,
            'ATTENDANCE'::text AS activity_type
          FROM public.attendance_records a
          JOIN public.rota r ON r.rota_id = a.rota_id
          JOIN public.staff s ON s.staff_id = r.staff_id
          WHERE a.check_in_time IS NOT NULL

          UNION ALL

          SELECT
            'Checked out: ' || s.full_name || ' from ' || COALESCE(r.site_location, 'assigned site') AS activity,
            a.check_out_time AS occurred_at,
            'ATTENDANCE'::text AS activity_type
          FROM public.attendance_records a
          JOIN public.rota r ON r.rota_id = a.rota_id
          JOIN public.staff s ON s.staff_id = r.staff_id
          WHERE a.check_out_time IS NOT NULL

          UNION ALL

          SELECT
            'Shift scheduled for ' || s.full_name || ' at ' || COALESCE(r.site_location, 'assigned site') AS activity,
            r.created_at AS occurred_at,
            'ROTA'::text AS activity_type
          FROM public.rota r
          JOIN public.staff s ON s.staff_id = r.staff_id
          WHERE r.created_at IS NOT NULL
        ) recent
        WHERE occurred_at IS NOT NULL
        ORDER BY occurred_at DESC
        LIMIT 8
      `),
    ]);

    const shifts = shiftResult.rows[0] ?? {};
    return res.json({
      status: "success",
      stats: {
        total_staff: Number(staffResult.rows[0]?.total_staff ?? 0),
        active_staff: Number(staffResult.rows[0]?.active_staff ?? 0),
        active_shifts_today: Number(shifts.active_shifts_today ?? 0),
        posts_today: Number(shifts.posts_today ?? 0),
        open_attendance: Number(shifts.open_attendance ?? 0),
      },
      shift_overview: {
        total: Number(shifts.total_shifts ?? 0),
        completed: Number(shifts.completed ?? 0),
        ongoing: Number(shifts.ongoing ?? 0),
        upcoming: Number(shifts.upcoming ?? 0),
        cancelled: Number(shifts.cancelled ?? 0),
      },
      recent_activities: activityResult.rows,
    });
  } catch (error) {
    console.error("Dashboard summary error:", error);
    return res.status(500).json({ status: "error", message: "Unable to load dashboard data." });
  }
});

export default router;
