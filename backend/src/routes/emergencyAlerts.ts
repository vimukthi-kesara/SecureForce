import { Router, Response } from "express";
import { pool } from "../db.js";
import { authenticateToken, AuthRequest } from "../middleware/auth.js";

const router = Router();
router.use(authenticateToken);

router.post("/", async (req, res: Response) => {
  const auth = req as AuthRequest;
  const userId = auth.user?.userId;
  if (!userId) return res.status(401).json({ message: "Authentication required." });
  const role = auth.user?.role;
  if (role !== "SECURITY_GUARD" && role !== "SITE_SUPERVISOR" && role !== "SYSTEM_ADMIN") {
    return res.status(403).json({ message: "You are not authorised to send an emergency alert." });
  }
  const { alert_type, details, latitude, longitude, rota_id } = req.body ?? {};
  const allowedTypes = ["Immediate danger", "Gunfire / weapon threat", "Assault / physical attack", "Medical emergency", "Other urgent threat"];
  if (!allowedTypes.includes(alert_type)) return res.status(400).json({ message: "Select a valid emergency type." });
  if (typeof details !== "undefined" && (typeof details !== "string" || details.length > 1000)) {
    return res.status(400).json({ message: "Emergency details must be 1,000 characters or fewer." });
  }
  const lat = latitude == null ? null : Number(latitude);
  const lon = longitude == null ? null : Number(longitude);
  if ((lat == null) !== (lon == null) || (lat != null && (!Number.isFinite(lat) || lat < -90 || lat > 90)) || (lon != null && (!Number.isFinite(lon) || lon < -180 || lon > 180))) {
    return res.status(400).json({ message: "GPS coordinates are invalid." });
  }
  try {
    let siteLocation: string | null = null;
    const rotaId = Number.isInteger(Number(rota_id)) && Number(rota_id) > 0 ? Number(rota_id) : null;
    if (rotaId) {
      const shift = await pool.query(
        `SELECT r.site_location FROM public.rota r
         JOIN public.staff s ON s.staff_id = r.staff_id
         JOIN public.users u ON LOWER(u.email) = LOWER(s.email)
         WHERE r.rota_id = $1 AND u.user_id = $2`, [rotaId, userId]
      );
      siteLocation = shift.rows[0]?.site_location ?? null;
    }
    const result = await pool.query(
      `INSERT INTO public.emergency_alerts (user_id, rota_id, alert_type, details, latitude, longitude, site_location)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING alert_id, status, created_at`,
      [userId, rotaId, alert_type, typeof details === "string" ? details.trim() : "", lat, lon, siteLocation]
    );
    return res.status(201).json({ status: "success", message: "Emergency alert received by SecureForce server.", alert: result.rows[0] });
  } catch (error) {
    console.error("Create emergency alert error:", error);
    return res.status(500).json({ message: "Could not record the emergency alert. Contact your supervisor or local emergency services directly." });
  }
});

router.get("/mine", async (req, res: Response) => {
  const auth = req as AuthRequest;
  if (!auth.user?.userId) return res.status(401).json({ message: "Authentication required." });
  try {
    const result = await pool.query(
      `SELECT alert_id, alert_type, details, latitude, longitude, site_location, status, created_at, acknowledged_at
       FROM public.emergency_alerts WHERE user_id = $1 ORDER BY created_at DESC LIMIT 30`, [auth.user.userId]
    );
    return res.json({ status: "success", alerts: result.rows });
  } catch (error) {
    console.error("Load own emergency alerts error:", error);
    return res.status(500).json({ message: "Could not load emergency alert history." });
  }
});

router.get("/", async (req, res: Response) => {
  const auth = req as AuthRequest;
  if (!auth.user?.userId) return res.status(401).json({ message: "Authentication required." });
  if (auth.user.role !== "SITE_SUPERVISOR" && auth.user.role !== "SYSTEM_ADMIN") {
    return res.status(403).json({ message: "Only supervisors and administrators can view all emergency alerts." });
  }
  try {
    const result = await pool.query(
      `SELECT e.alert_id, e.alert_type, e.details, e.latitude, e.longitude, e.site_location, e.status, e.created_at,
              e.acknowledged_at, u.full_name AS guard_name, a.full_name AS acknowledged_by
       FROM public.emergency_alerts e
       JOIN public.users u ON u.user_id = e.user_id
       LEFT JOIN public.users a ON a.user_id = e.acknowledged_by
       ORDER BY CASE WHEN e.status = 'PENDING' THEN 0 ELSE 1 END, e.created_at DESC LIMIT 100`
    );
    return res.json({ status: "success", alerts: result.rows });
  } catch (error) {
    console.error("Load emergency alerts error:", error);
    return res.status(500).json({ message: "Could not load emergency alerts." });
  }
});

router.patch("/:id/acknowledge", async (req, res: Response) => {
  const auth = req as AuthRequest;
  if (!auth.user?.userId) return res.status(401).json({ message: "Authentication required." });
  if (auth.user.role !== "SITE_SUPERVISOR" && auth.user.role !== "SYSTEM_ADMIN") {
    return res.status(403).json({ message: "Only supervisors and administrators can acknowledge emergency alerts." });
  }
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ message: "Invalid alert ID." });
  try {
    const result = await pool.query(
      `UPDATE public.emergency_alerts SET status = 'ACKNOWLEDGED', acknowledged_by = $2, acknowledged_at = NOW()
       WHERE alert_id = $1 AND status = 'PENDING'
       RETURNING alert_id, status, acknowledged_at`, [id, auth.user.userId]
    );
    if (!result.rows.length) return res.status(404).json({ message: "Pending alert not found. It may already have been acknowledged." });
    return res.json({ status: "success", alert: result.rows[0] });
  } catch (error) {
    console.error("Acknowledge emergency alert error:", error);
    return res.status(500).json({ message: "Could not acknowledge emergency alert." });
  }
});

export default router;
