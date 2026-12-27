import { Router } from "express";
import { pool } from "../db.js";
import bcrypt from "bcrypt";
import {
    authenticateToken,
    authorizeRoles
} from "../middleware/auth.js";

const router = Router();


// Create a user account and link it to an existing staff member
router.post(
    "/",
    authenticateToken,
    authorizeRoles("SYSTEM_ADMIN"),
    async (req, res) => {
        const { staff_id, password, role } = req.body;

        const staffId = Number(staff_id);
        const allowedRoles = ["SECURITY_GUARD", "SITE_SUPERVISOR"];

        if (!Number.isInteger(staffId) || staffId <= 0) {
            return res.status(400).json({
                status: "error",
                message: "A valid staff ID is required"
            });
        }

        if (typeof password !== "string" || password.length < 8) {
            return res.status(400).json({
                status: "error",
                message: "Password must contain at least 8 characters"
            });
        }

        if (!allowedRoles.includes(role)) {
            return res.status(400).json({
                status: "error",
                message: "Invalid user role"
            });
        }

        let client;

        try {
            client = await pool.connect();
            await client.query("BEGIN");

            const staffResult = await client.query(
                `SELECT staff_id, full_name, email,
                        employment_status, user_id
                 FROM public.staff
                 WHERE staff_id = $1
                 FOR UPDATE`,
                [staffId]
            );

            if (staffResult.rows.length === 0) {
                await client.query("ROLLBACK");
                return res.status(404).json({
                    status: "error",
                    message: "Staff member not found"
                });
            }

            const staff = staffResult.rows[0];

            if (staff.employment_status?.toUpperCase() !== "ACTIVE") {
                await client.query("ROLLBACK");
                return res.status(400).json({
                    status: "error",
                    message: "Staff member is inactive"
                });
            }

            if (staff.user_id !== null) {
                await client.query("ROLLBACK");
                return res.status(409).json({
                    status: "error",
                    message: "Staff member already has a user account"
                });
            }

            if (!staff.email?.trim()) {
                await client.query("ROLLBACK");
                return res.status(400).json({
                    status: "error",
                    message: "Staff member must have an email address"
                });
            }

            const email = staff.email.trim().toLowerCase();
            const passwordHash = await bcrypt.hash(password, 10);

            const userResult = await client.query(
                `INSERT INTO public.users
                 (full_name, email, password_hash, role)
                 VALUES ($1, $2, $3, $4)
                 RETURNING user_id, full_name, email, role, is_active`,
                [staff.full_name, email, passwordHash, role]
            );

            const newUser = userResult.rows[0];

            await client.query(
                `UPDATE public.staff
                 SET user_id = $1
                 WHERE staff_id = $2`,
                [newUser.user_id, staffId]
            );

            await client.query("COMMIT");

            return res.status(201).json({
                status: "success",
                message: "User account created and linked successfully",
                user: newUser
            });

        } catch (error: any) {
            if (client) {
                await client.query("ROLLBACK").catch(() => {});
            }

            if (error.code === "23505") {
                return res.status(409).json({
                    status: "error",
                    message: "This email already has an account"
                });
            }

            console.error("Create user error:", error);

            return res.status(500).json({
                status: "error",
                message: "Internal server error"
            });

        } finally {
            client?.release();
        }
    }
);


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