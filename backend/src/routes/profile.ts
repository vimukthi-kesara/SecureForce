import { Router, Response } from "express";
import { pool } from "../db.js";
import { authenticateToken } from "../middleware/auth.js";
import type { AuthRequest } from "../middleware/auth.js";

const router = Router();
router.use(authenticateToken);

router.get("/", async (req, res: Response) => {
  const userId = (req as AuthRequest).user?.userId;
  if (!userId) return res.status(401).json({ status: "error", message: "User authentication required." });
  try {
    const result = await pool.query(`
      SELECT user_id, full_name, email, role, is_active, created_at
      FROM public.users
      WHERE user_id = $1
    `, [userId]);
    if (result.rows.length === 0) return res.status(404).json({ status: "error", message: "Account not found." });
    return res.json({ status: "success", user: result.rows[0] });
  } catch (error) {
    console.error("Load profile error:", error);
    return res.status(500).json({ status: "error", message: "Unable to load account details." });
  }
});

export default router;
