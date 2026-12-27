import { Router, Response } from "express";
import { pool } from "../db.js";
import { authenticateToken, AuthRequest } from "../middleware/auth.js";

const router = Router();
router.use(authenticateToken);

// Guards can view their own reports; supervisors and administrators can view all.
router.get("/", async (req, res: Response) => {
  try {
    const authReq = req as AuthRequest;
    const userId = authReq.user?.userId;
    const role = authReq.user?.role;
    if (!userId) return res.status(401).json({ message: "Authentication required." });
    let result;
    if (role === "SECURITY_GUARD") {
      result = await pool.query(
        `SELECT incident_id, report_uuid, category, description, latitude, longitude,
                occurred_at, status, created_at
         FROM incident_reports WHERE user_id = $1 ORDER BY created_at DESC`, [userId]
      );
    } else if (role === "SYSTEM_ADMIN" || role === "SITE_SUPERVISOR") {
      result = await pool.query(
        `SELECT i.incident_id, i.report_uuid, i.category, i.description, i.latitude,
                i.longitude, i.occurred_at, i.status, i.created_at, u.full_name AS reported_by
         FROM incident_reports i LEFT JOIN users u ON u.user_id = i.user_id
         ORDER BY i.created_at DESC`
      );
    } else {
      return res.status(403).json({ message: "You are not authorized to view incident reports." });
    }
    return res.json({ status: "success", incidents: result.rows });
  } catch (error) {
    console.error("Incident retrieval error:", error);
    return res.status(500).json({ message: "Failed to retrieve incident reports. Ensure the incident_reports database migration has been applied." });
  }
});

router.post("/", async (req, res: Response) => {
  try {
    const authReq = req as AuthRequest;
    const userId = authReq.user?.userId;
    const role = authReq.user?.role;
    if (!userId) return res.status(401).json({ message: "Authentication required." });
    if (role !== "SECURITY_GUARD" && role !== "SITE_SUPERVISOR" && role !== "SYSTEM_ADMIN") {
      return res.status(403).json({ message: "You are not authorized to submit incident reports." });
    }
    const { report_uuid, category, description, latitude, longitude, occurred_at } = req.body ?? {};
    if (typeof description !== "string" || description.trim().length < 10) {
      return res.status(400).json({ message: "Please provide an incident description of at least 10 characters." });
    }
    if (description.length > 5000) return res.status(400).json({ message: "Description must be 5,000 characters or fewer." });
    const allowedCategories = ["Security", "Safety", "Property Damage", "Medical", "Other"];
    if (!allowedCategories.includes(category)) return res.status(400).json({ message: "Select a valid incident category." });
    const uuid = typeof report_uuid === "string" && report_uuid.length <= 100
      ? report_uuid : `${userId}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const lat = latitude == null ? null : Number(latitude);
    const lon = longitude == null ? null : Number(longitude);
    if ((lat == null) !== (lon == null) || (lat != null && (!Number.isFinite(lat) || lat < -90 || lat > 90)) || (lon != null && (!Number.isFinite(lon) || lon < -180 || lon > 180))) {
      return res.status(400).json({ message: "GPS coordinates are invalid." });
    }
    const happenedAt = occurred_at ? new Date(occurred_at) : new Date();
    if (Number.isNaN(happenedAt.getTime())) return res.status(400).json({ message: "Incident date and time are invalid." });

    const inserted = await pool.query(
      `INSERT INTO incident_reports (report_uuid, user_id, category, description, latitude, longitude, occurred_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (report_uuid) DO NOTHING
       RETURNING incident_id, report_uuid, category, description, latitude, longitude, occurred_at, status, created_at`,
      [uuid, userId, category, description.trim(), lat, lon, happenedAt]
    );
    if (inserted.rows.length) return res.status(201).json({ status: "success", message: "Incident report submitted.", incident: inserted.rows[0] });
    const existing = await pool.query(
      `SELECT incident_id, report_uuid, category, description, latitude, longitude, occurred_at, status, created_at
       FROM incident_reports WHERE report_uuid = $1 AND user_id = $2`, [uuid, userId]
    );
    if (!existing.rows.length) return res.status(409).json({ message: "This report reference already exists." });
    return res.json({ status: "success", message: "Incident report was already received.", incident: existing.rows[0], duplicate: true });
  } catch (error) {
    console.error("Incident submission error:", error);
    return res.status(500).json({ message: "Failed to submit incident report. Ensure the incident_reports database migration has been applied." });
  }
});

export default router;
