
import { Router, Request, Response } from "express";
import { pool } from "../db.js";
import { authenticateToken, authorizeRoles } from "../middleware/auth.js";

const router = Router();

router.use(authenticateToken);

function validNumber(value: unknown): number | null {
  const number = Number(value);

  if (
    value === undefined ||
    value === null ||
    value === "" ||
    !Number.isFinite(number) ||
    number < 0
  ) {
    return null;
  }

  return number;
}

function validMonth(value: unknown): string | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}$/.test(value)) {
    return null;
  }

  const [year, month] = value.split("-").map(Number);

  if (month < 1 || month > 12 || year < 2000 || year > 2100) {
    return null;
  }

  return `${value}-01`;
}

// GET: A signed-in guard can view only their own salary profile and payroll history.
router.get("/my", async (req: Request, res: Response) => {
  const auth = req as Request & { user?: { userId: number; role: string } };
  const userId = auth.user?.userId;
  if (!userId) return res.status(401).json({ message: "Authentication required" });
  if (auth.user?.role !== "SECURITY_GUARD") return res.status(403).json({ message: "This view is available to security guards only" });
  try {
    const staffResult = await pool.query(
      `SELECT s.staff_id, s.employee_number, s.full_name, s.employment_status,
              sp.monthly_basic_salary, sp.shift_allowance_rate, sp.overtime_hourly_rate
       FROM public.users u
       JOIN public.staff s ON LOWER(s.email) = LOWER(u.email)
       LEFT JOIN public.salary_profiles sp ON sp.staff_id = s.staff_id
       WHERE u.user_id = $1 LIMIT 1`, [userId]
    );
    if (!staffResult.rows.length) return res.status(404).json({ message: "Your staff record is not linked to this login. Please contact an administrator." });
    const staff = staffResult.rows[0];
    const historyResult = await pool.query(
      `SELECT pr.payroll_month, pr.payroll_status, pi.basic_salary, pi.shift_count,
              pi.shift_allowance, pi.overtime_hours, pi.overtime_pay,
              pi.other_allowances, pi.deductions, pi.gross_pay, pi.net_pay
       FROM public.payroll_items pi
       JOIN public.payroll_runs pr ON pr.payroll_run_id = pi.payroll_run_id
       WHERE pi.staff_id = $1 ORDER BY pr.payroll_month DESC LIMIT 24`, [staff.staff_id]
    );
    return res.json({ status: "success", staff, payroll_history: historyResult.rows });
  } catch (error) {
    console.error("Load own payroll error:", error);
    return res.status(500).json({ message: "Unable to retrieve your salary information" });
  }
});

// GET: View employee salary profiles
router.get("/profiles", authorizeRoles("SYSTEM_ADMIN"), async (_req: Request, res: Response) => {
  try {
    const result = await pool.query(`
      SELECT
        s.staff_id,
        s.employee_number,
        s.full_name,
        s.employment_status,
        sp.salary_profile_id,
        COALESCE(sp.monthly_basic_salary, 0) AS monthly_basic_salary,
        COALESCE(sp.shift_allowance_rate, 0) AS shift_allowance_rate,
        COALESCE(sp.overtime_hourly_rate, 0) AS overtime_hourly_rate,
        sp.effective_from
      FROM staff s
      LEFT JOIN salary_profiles sp ON sp.staff_id = s.staff_id
      WHERE LOWER(s.employment_status) = 'active'
      ORDER BY s.full_name
    `);

    res.json({ status: "success", profiles: result.rows });
  } catch (error) {
    console.error("Get salary profiles error:", error);
    res.status(500).json({ message: "Unable to retrieve salary profiles" });
  }
});

// PUT: Create or update an employee salary profile
router.put("/profiles/:staffId", authorizeRoles("SYSTEM_ADMIN"), async (req: Request, res: Response) => {
  const staffId = Number(req.params.staffId);
  const {
    monthly_basic_salary,
    shift_allowance_rate,
    overtime_hourly_rate,
  } = req.body;

  const basicSalary = validNumber(monthly_basic_salary);
  const shiftRate = validNumber(shift_allowance_rate);
  const overtimeRate = validNumber(overtime_hourly_rate);

  if (
    !Number.isInteger(staffId) ||
    staffId <= 0 ||
    basicSalary === null ||
    shiftRate === null ||
    overtimeRate === null
  ) {
    return res.status(400).json({
      message: "Enter a valid staff ID and non-negative salary amounts",
    });
  }

  try {
    const staffResult = await pool.query(
      `SELECT staff_id FROM staff
       WHERE staff_id = $1 AND LOWER(employment_status) = 'active'`,
      [staffId]
    );

    if (staffResult.rows.length === 0) {
      return res.status(404).json({ message: "Active staff member not found" });
    }

    const result = await pool.query(
      `
      INSERT INTO salary_profiles (
        staff_id,
        monthly_basic_salary,
        shift_allowance_rate,
        overtime_hourly_rate,
        updated_at
      )
      VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
      ON CONFLICT (staff_id)
      DO UPDATE SET
        monthly_basic_salary = EXCLUDED.monthly_basic_salary,
        shift_allowance_rate = EXCLUDED.shift_allowance_rate,
        overtime_hourly_rate = EXCLUDED.overtime_hourly_rate,
        updated_at = CURRENT_TIMESTAMP
      RETURNING *
      `,
      [staffId, basicSalary, shiftRate, overtimeRate]
    );

    res.json({
      status: "success",
      message: "Salary profile saved successfully",
      profile: result.rows[0],
    });
  } catch (error) {
    console.error("Save salary profile error:", error);
    res.status(500).json({ message: "Unable to save salary profile" });
  }
});

// GET: Retrieve a monthly payroll summary
router.get("/", authorizeRoles("SYSTEM_ADMIN"), async (req: Request, res: Response) => {
  const requestedMonth =
    typeof req.query.month === "string"
      ? req.query.month
      : new Date().toISOString().slice(0, 7);

  const payrollMonth = validMonth(requestedMonth);

  if (!payrollMonth) {
    return res.status(400).json({
      message: "Month must use YYYY-MM format",
    });
  }

  try {
    const runResult = await pool.query(
      `SELECT * FROM payroll_runs WHERE payroll_month = $1`,
      [payrollMonth]
    );

    if (runResult.rows.length === 0) {
      return res.json({
        status: "success",
        payroll: null,
        items: [],
        totals: {
          basic_salary: 0,
          allowances: 0,
          deductions: 0,
          net_pay: 0,
        },
      });
    }

    const run = runResult.rows[0];

    const itemsResult = await pool.query(
      `
      SELECT
        pi.*,
        s.employee_number,
        s.full_name
      FROM payroll_items pi
      JOIN staff s ON s.staff_id = pi.staff_id
      WHERE pi.payroll_run_id = $1
      ORDER BY s.full_name
      `,
      [run.payroll_run_id]
    );

    const totals = itemsResult.rows.reduce(
      (sum, item) => ({
        basic_salary: sum.basic_salary + Number(item.basic_salary),
        allowances:
          sum.allowances +
          Number(item.shift_allowance) +
          Number(item.overtime_pay) +
          Number(item.other_allowances),
        deductions: sum.deductions + Number(item.deductions),
        net_pay: sum.net_pay + Number(item.net_pay),
      }),
      {
        basic_salary: 0,
        allowances: 0,
        deductions: 0,
        net_pay: 0,
      }
    );

    res.json({
      status: "success",
      payroll: run,
      items: itemsResult.rows,
      totals,
    });
  } catch (error) {
    console.error("Get payroll error:", error);
    res.status(500).json({ message: "Unable to retrieve payroll" });
  }
});

// POST: Generate a monthly payroll run
router.post("/generate", authorizeRoles("SYSTEM_ADMIN"), async (req: Request, res: Response) => {
  const payrollMonth = validMonth(req.body.payroll_month);
  const adjustments = req.body.adjustments ?? [];

  if (!payrollMonth) {
    return res.status(400).json({
      message: "Provide payroll_month in YYYY-MM format",
    });
  }

  if (!Array.isArray(adjustments)) {
    return res.status(400).json({
      message: "Adjustments must be an array",
    });
  }

  const adjustmentMap = new Map<number, {
    shift_count: number;
    overtime_hours: number;
    other_allowances: number;
    deductions: number;
  }>();

  for (const adjustment of adjustments) {
    const staffId = Number(adjustment.staff_id);
    const shiftCount = validNumber(adjustment.shift_count ?? 0);
    const overtimeHours = validNumber(adjustment.overtime_hours ?? 0);
    const otherAllowances = validNumber(adjustment.other_allowances ?? 0);
    const deductions = validNumber(adjustment.deductions ?? 0);

    if (
      !Number.isInteger(staffId) ||
      staffId <= 0 ||
      !Number.isInteger(shiftCount) ||
      shiftCount === null ||
      overtimeHours === null ||
      otherAllowances === null ||
      deductions === null ||
      adjustmentMap.has(staffId)
    ) {
      return res.status(400).json({
        message: "One or more employee payroll adjustments are invalid",
      });
    }

    adjustmentMap.set(staffId, {
      shift_count: shiftCount,
      overtime_hours: overtimeHours,
      other_allowances: otherAllowances,
      deductions,
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const staffResult = await client.query(`
      SELECT
        s.staff_id,
        s.full_name,
        sp.monthly_basic_salary,
        sp.shift_allowance_rate,
        sp.overtime_hourly_rate
      FROM staff s
      LEFT JOIN salary_profiles sp ON sp.staff_id = s.staff_id
      WHERE LOWER(s.employment_status) = 'active'
      ORDER BY s.staff_id
      FOR UPDATE OF s
    `);

    if (staffResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        message: "There are no active staff members to process",
      });
    }

    const missingProfiles = staffResult.rows
      .filter((staff) => staff.monthly_basic_salary === null)
      .map((staff) => staff.full_name);

    if (missingProfiles.length > 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        message: "Salary profiles are missing for some active staff",
        staff: missingProfiles,
      });
    }

    const activeStaffIds = new Set(
      staffResult.rows.map((staff) => Number(staff.staff_id))
    );

    const unknownStaff = [...adjustmentMap.keys()].filter(
      (id) => !activeStaffIds.has(id)
    );

    if (unknownStaff.length > 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        message: "Adjustments contain unknown or inactive staff IDs",
        staff_ids: unknownStaff,
      });
    }

    const runResult = await client.query(
      `
      INSERT INTO payroll_runs (payroll_month, payroll_status)
      VALUES ($1, 'DRAFT')
      ON CONFLICT (payroll_month) DO NOTHING
      RETURNING payroll_run_id
      `,
      [payrollMonth]
    );

    if (runResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        message: "Payroll has already been generated for this month",
      });
    }

    const payrollRunId = runResult.rows[0].payroll_run_id;

    for (const staff of staffResult.rows) {
      const staffId = Number(staff.staff_id);
      const adjustment = adjustmentMap.get(staffId) ?? {
        shift_count: 0,
        overtime_hours: 0,
        other_allowances: 0,
        deductions: 0,
      };

      const basicSalary = Number(staff.monthly_basic_salary);
      const shiftAllowance =
        adjustment.shift_count * Number(staff.shift_allowance_rate);
      const overtimePay =
        adjustment.overtime_hours * Number(staff.overtime_hourly_rate);

      const grossPay =
        basicSalary +
        shiftAllowance +
        overtimePay +
        adjustment.other_allowances;

      const netPay = grossPay - adjustment.deductions;

      if (netPay < 0) {
        throw new Error(
          `Deductions exceed gross pay for ${staff.full_name}`
        );
      }

      await client.query(
        `
        INSERT INTO payroll_items (
          payroll_run_id,
          staff_id,
          basic_salary,
          shift_count,
          shift_allowance,
          overtime_hours,
          overtime_pay,
          other_allowances,
          deductions,
          gross_pay,
          net_pay
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        `,
        [
          payrollRunId,
          staffId,
          basicSalary,
          adjustment.shift_count,
          shiftAllowance,
          adjustment.overtime_hours,
          overtimePay,
          adjustment.other_allowances,
          adjustment.deductions,
          grossPay,
          netPay,
        ]
      );
    }

    await client.query("COMMIT");

    res.status(201).json({
      status: "success",
      message: "Monthly payroll generated successfully",
      payroll_run_id: payrollRunId,
      payroll_month: payrollMonth,
      staff_processed: staffResult.rows.length,
      payroll_status: "DRAFT",
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Generate payroll error:", error);

    res.status(400).json({
      message:
        error instanceof Error
          ? error.message
          : "Unable to generate payroll",
    });
  } finally {
    client.release();
  }
});

export default router;
