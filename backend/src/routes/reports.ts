import { Router, Response } from "express";
import { pool } from "../db.js";
import { authenticateToken, authorizeRoles } from "../middleware/auth.js";

const router = Router();
router.use(authenticateToken, authorizeRoles("SITE_SUPERVISOR", "SYSTEM_ADMIN"));

function validMonth(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return false;
  const [year, month] = value.split("-").map(Number);
  return year >= 2000 && year <= 2100 && month >= 1 && month <= 12;
}

// GET /api/reports/:type?month=YYYY-MM
router.get("/:type", async (req, res: Response) => {
  const type = String(req.params.type).toLowerCase();
  const requestedMonth = req.query.month;
  const month = requestedMonth === undefined
    ? new Date().toISOString().slice(0, 7)
    : requestedMonth;

  if (!validMonth(month)) {
    return res.status(400).json({ status: "error", message: "Month must use YYYY-MM format." });
  }

  try {
    let title: string;
    let rows: any[] = [];

    if (type === "staff") {
      title = "Staff Report";
      const result = await pool.query(`
        SELECT staff_id, employee_number, full_name, phone, email, address,
               employment_status, created_at
        FROM public.staff
        ORDER BY employee_number ASC
      `);
      rows = result.rows;
    } else if (type === "attendance") {
      title = "Attendance Report";
      const result = await pool.query(`
        SELECT a.attendance_id, s.employee_number, s.full_name,
               r.shift_date, r.site_location, r.start_time, r.end_time,
               a.check_in_time, a.check_out_time, a.attendance_status,
               a.notes,
               CASE
                 WHEN a.check_in_time IS NOT NULL AND a.check_out_time IS NOT NULL
                 THEN ROUND((EXTRACT(EPOCH FROM (a.check_out_time - a.check_in_time)) / 3600)::numeric, 2)
                 ELSE NULL
               END AS hours_worked
        FROM public.attendance_records a
        JOIN public.rota r ON r.rota_id = a.rota_id
        JOIN public.staff s ON s.staff_id = r.staff_id
        WHERE TO_CHAR(r.shift_date, 'YYYY-MM') = $1
        ORDER BY r.shift_date DESC, r.start_time DESC
      `, [month]);
      rows = result.rows;
    } else if (type === "rota") {
      title = "Rota Report";
      const result = await pool.query(`
        SELECT r.rota_id, s.employee_number, s.full_name,
               r.shift_date, r.start_time, r.end_time, r.site_location,
               r.shift_status, r.notes
        FROM public.rota r
        JOIN public.staff s ON s.staff_id = r.staff_id
        WHERE TO_CHAR(r.shift_date, 'YYYY-MM') = $1
        ORDER BY r.shift_date ASC, r.start_time ASC
      `, [month]);
      rows = result.rows;
    } else if (type === "payroll") {
      title = "Payroll Report";
      const result = await pool.query(`
        SELECT pr.payroll_month, pr.payroll_status, pr.generated_at,
               s.employee_number, s.full_name,
               pi.basic_salary, pi.shift_count, pi.shift_allowance,
               pi.overtime_hours, pi.overtime_pay, pi.other_allowances,
               pi.deductions, pi.gross_pay, pi.net_pay
        FROM public.payroll_items pi
        JOIN public.payroll_runs pr ON pr.payroll_run_id = pi.payroll_run_id
        JOIN public.staff s ON s.staff_id = pi.staff_id
        WHERE TO_CHAR(pr.payroll_month, 'YYYY-MM') = $1
        ORDER BY s.employee_number ASC
      `, [month]);
      rows = result.rows;
    } else {
      return res.status(404).json({ status: "error", message: "Unknown report type." });
    }

    return res.json({
      status: "success",
      report_type: type,
      title,
      month,
      generated_at: new Date().toISOString(),
      count: rows.length,
      rows,
    });
  } catch (error) {
    console.error(`${type} report error:`, error);
    return res.status(500).json({ status: "error", message: "Unable to generate the requested report." });
  }
});

export default router;
