import { Router, Response } from "express";
import { pool } from "../db.js";
import { authenticateToken, authorizeRoles } from "../middleware/auth.js";
import type { AuthRequest } from "../middleware/auth.js";

const router = Router();
router.use(authenticateToken, authorizeRoles("SYSTEM_ADMIN"));

router.get("/", async (_req, res: Response) => {
  try {
    const result = await pool.query(`
      SELECT setting_key, setting_value
      FROM public.system_settings
      WHERE setting_key IN ('system_name', 'organization')
    `);
    const values = Object.fromEntries(result.rows.map((row) => [row.setting_key, row.setting_value]));
    return res.json({
      status: "success",
      settings: {
        system_name: values.system_name ?? "SecureForce",
        organization: values.organization ?? "SST Security Service",
      },
    });
  } catch (error) {
    console.error("Load settings error:", error);
    return res.status(500).json({ status: "error", message: "Unable to load system settings." });
  }
});

router.put("/", async (req, res: Response) => {
  const systemName = typeof req.body.system_name === "string" ? req.body.system_name.trim() : "";
  const organization = typeof req.body.organization === "string" ? req.body.organization.trim() : "";
  if (!systemName || !organization || systemName.length > 100 || organization.length > 150) {
    return res.status(400).json({ status: "error", message: "Enter a system name and organization (within the allowed length)." });
  }

  const authReq = req as AuthRequest;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const [key, value] of [["system_name", systemName], ["organization", organization]]) {
      await client.query(`
        INSERT INTO public.system_settings (setting_key, setting_value, updated_by)
        VALUES ($1, $2, $3)
        ON CONFLICT (setting_key) DO UPDATE
        SET setting_value = EXCLUDED.setting_value,
            updated_by = EXCLUDED.updated_by,
            updated_at = CURRENT_TIMESTAMP
      `, [key, value, authReq.user?.userId ?? null]);
    }
    await client.query("COMMIT");
    return res.json({ status: "success", message: "Settings saved successfully.", settings: { system_name: systemName, organization } });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Save settings error:", error);
    return res.status(500).json({ status: "error", message: "Unable to save system settings." });
  } finally {
    client.release();
  }
});

export default router;
