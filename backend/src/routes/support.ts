import { Router, Response } from "express";
import { pool } from "../db.js";
import { authenticateToken, AuthRequest } from "../middleware/auth.js";

const router = Router();
router.use(authenticateToken);

router.post("/", async (req, res: Response) => {
  const auth = req as AuthRequest;
  const userId = auth.user?.userId;
  const subject = typeof req.body?.subject === "string" ? req.body.subject.trim() : "";
  const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
  if (!userId) return res.status(401).json({ message: "Authentication required." });
  if (subject.length < 3 || subject.length > 120 || message.length < 10 || message.length > 3000) {
    return res.status(400).json({ message: "Subject must be 3–120 characters and message 10–3,000 characters." });
  }
  try {
    const result = await pool.query(
      `INSERT INTO public.support_requests (user_id, subject, message) VALUES ($1, $2, $3)
       RETURNING request_id, status, created_at`, [userId, subject, message]
    );
    return res.status(201).json({ status: "success", message: "Support request submitted.", request: result.rows[0] });
  } catch (error) {
    console.error("Create support request error:", error);
    return res.status(500).json({ message: "Could not submit support request. Please contact your supervisor." });
  }
});

router.get("/mine", async (req, res: Response) => {
  const auth = req as AuthRequest;
  if (!auth.user?.userId) return res.status(401).json({ message: "Authentication required." });
  try {
    const result = await pool.query(
      `SELECT request_id, subject, message, status, created_at, updated_at
       FROM public.support_requests WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`, [auth.user.userId]
    );
    return res.json({ status: "success", requests: result.rows });
  } catch (error) {
    console.error("Load support requests error:", error);
    return res.status(500).json({ message: "Could not load support requests." });
  }
});

export default router;
