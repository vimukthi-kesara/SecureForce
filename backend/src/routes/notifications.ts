import { Router, Response } from "express";
import { pool } from "../db.js";
import { authenticateToken, authorizeRoles } from "../middleware/auth.js";

const router = Router();
router.use(authenticateToken, authorizeRoles("SYSTEM_ADMIN", "SITE_SUPERVISOR"));

router.get("/", async (_req, res: Response) => {
  try {
    const result = await pool.query(`
      SELECT notification_id, title, message, event_type,
             related_entity, related_id, is_read, created_at
      FROM public.notifications
      ORDER BY created_at DESC, notification_id DESC
      LIMIT 100
    `);
    return res.json({ status: "success", count: result.rows.length, notifications: result.rows });
  } catch (error) {
    console.error("Load notifications error:", error);
    return res.status(500).json({ status: "error", message: "Unable to load notifications." });
  }
});

router.patch("/read-all", async (_req, res: Response) => {
  try {
    const result = await pool.query(`
      UPDATE public.notifications SET is_read = TRUE
      WHERE is_read = FALSE
      RETURNING notification_id
    `);
    return res.json({ status: "success", updated: result.rowCount ?? 0 });
  } catch (error) {
    console.error("Mark all notifications read error:", error);
    return res.status(500).json({ status: "error", message: "Unable to update notifications." });
  }
});

router.patch("/:id/read", async (req, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ status: "error", message: "Invalid notification ID." });
  }
  try {
    const result = await pool.query(`
      UPDATE public.notifications SET is_read = TRUE
      WHERE notification_id = $1
      RETURNING notification_id, is_read
    `, [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ status: "error", message: "Notification not found." });
    }
    return res.json({ status: "success", notification: result.rows[0] });
  } catch (error) {
    console.error("Mark notification read error:", error);
    return res.status(500).json({ status: "error", message: "Unable to update notification." });
  }
});

export default router;
