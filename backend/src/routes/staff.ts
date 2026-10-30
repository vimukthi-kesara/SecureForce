
import { Router } from "express";
import { pool } from "../db.js";
import {
    authenticateToken,
    authorizeRoles
} from "../middleware/auth.js";

const router = Router();

// View all staff members
router.get(
    "/",
    authenticateToken,
    authorizeRoles("SITE_SUPERVISOR", "SYSTEM_ADMIN"),
    async (_req, res) => {
        try {
            const result = await pool.query(
                `SELECT * FROM public.staff
                 ORDER BY staff_id ASC`
            );

            return res.status(200).json({
                status: "success",
                count: result.rows.length,
                staff: result.rows
            });

        } catch (error) {
            console.error("View staff error:", error);

            return res.status(500).json({
                status: "error",
                message: "Internal server error"
            });
        }
    }
);

// Add a new staff member
router.post(
    "/",
    authenticateToken,
    authorizeRoles("SITE_SUPERVISOR", "SYSTEM_ADMIN"),
    async (req, res) => {
        try {
            const {
                employee_number,
                full_name,
                phone,
                email,
                address
            } = req.body;

            if (!employee_number || !full_name) {
                return res.status(400).json({
                    status: "error",
                    message: "Employee number and full name are required"
                });
            }

            const result = await pool.query(
                `INSERT INTO staff
                (employee_number, full_name, phone, email, address)
                VALUES ($1, $2, $3, $4, $5)
                RETURNING *`,
                [
                    employee_number.trim(),
                    full_name.trim(),
                    phone || null,
                    email?.trim().toLowerCase() || null,
                    address || null
                ]
            );

            return res.status(201).json({
                status: "success",
                message: "Staff member added successfully",
                staff: result.rows[0]
            });

        } catch (error: any) {
            if (error.code === "23505") {
                return res.status(409).json({
                    status: "error",
                    message: "Employee number already exists"
                });
            }

            console.error("Add staff error:", error);

            return res.status(500).json({
                status: "error",
                message: "Internal server error"
            });
        }
    }
);
// Update a staff member
router.put(
    "/:id",
    authenticateToken,
    authorizeRoles("SITE_SUPERVISOR", "SYSTEM_ADMIN"),
    async (req, res) => {
        try {
            const { id } = req.params;
            const {
                employee_number,
                full_name,
                phone,
                email,
                address,
                employment_status
            } = req.body;

            const result = await pool.query(
                `UPDATE public.staff
                 SET employee_number = COALESCE($1, employee_number),
                     full_name = COALESCE($2, full_name),
                     phone = COALESCE($3, phone),
                     email = COALESCE($4, email),
                     address = COALESCE($5, address),
                     employment_status = COALESCE($6, employment_status)
                 WHERE staff_id = $7
                 RETURNING *`,
                [
                    employee_number,
                    full_name,
                    phone,
                    email,
                    address,
                    employment_status,
                    id
                ]
            );

            if (result.rows.length === 0) {
                return res.status(404).json({
                    status: "error",
                    message: "Staff member not found"
                });
            }

            return res.status(200).json({
                status: "success",
                message: "Staff member updated successfully",
                staff: result.rows[0]
            });

        } catch (error) {
            console.error("Update staff error:", error);

            return res.status(500).json({
                status: "error",
                message: "Internal server error"
            });
        }
    }
);
// Remove a staff member (soft delete)
router.delete(
    "/:id",
    authenticateToken,
    authorizeRoles("SITE_SUPERVISOR", "SYSTEM_ADMIN"),
    async (req, res) => {
        try {
            const { id } = req.params;

            const result = await pool.query(
                `UPDATE public.staff
                 SET employment_status = 'INACTIVE'
                 WHERE staff_id = $1
                 RETURNING *`,
                [id]
            );

            if (result.rows.length === 0) {
                return res.status(404).json({
                    status: "error",
                    message: "Staff member not found"
                });
            }

            return res.status(200).json({
                status: "success",
                message: "Staff member removed successfully",
                staff: result.rows[0]
            });

        } catch (error) {
            console.error("Remove staff error:", error);

            return res.status(500).json({
                status: "error",
                message: "Internal server error"
            });
        }
    }
);

export default router;
