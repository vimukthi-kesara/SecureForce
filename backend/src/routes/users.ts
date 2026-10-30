import { Router } from "express";
import { pool } from "../db.js";
import {
    authenticateToken,
    authorizeRoles
} from "../middleware/auth.js";

const router = Router();

// View all user accounts
router.get(
    "/",
    authenticateToken,
    authorizeRoles("SYSTEM_ADMIN"),
    async (_req, res) => {
        try {
            const result = await pool.query(
                `SELECT user_id, full_name, email, role,
                        is_active, created_at
                 FROM public.users
                 ORDER BY user_id ASC`
            );

            return res.status(200).json({
                status: "success",
                count: result.rows.length,
                users: result.rows
            });
        } catch (error) {
            console.error("View users error:", error);
            return res.status(500).json({
                status: "error",
                message: "Internal server error"
            });
        }
    }
);
// Activate or deactivate a user account
router.patch(
    "/:id/status",
    authenticateToken,
    authorizeRoles("SYSTEM_ADMIN"),
    async (req, res) => {
        try {
            const { id } = req.params;
            const { is_active } = req.body;

            if (typeof is_active !== "boolean") {
                return res.status(400).json({
                    status: "error",
                    message: "is_active must be true or false"
                });
            }

            const result = await pool.query(
                `UPDATE public.users
                 SET is_active = $1
                 WHERE user_id = $2
                 RETURNING user_id, full_name, email,
                           role, is_active`,
                [is_active, id]
            );

            if (result.rows.length === 0) {
                return res.status(404).json({
                    status: "error",
                    message: "User not found"
                });
            }

            return res.status(200).json({
                status: "success",
                message: "User account status updated",
                user: result.rows[0]
            });

        } catch (error) {
            console.error("Update user status error:", error);
            return res.status(500).json({
                status: "error",
                message: "Internal server error"
            });
        }
    }
);

export default router;