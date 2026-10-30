
import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export interface AuthRequest extends Request {
    user?: {
        userId: number;
        role: string;
    };
}

export const authenticateToken = (
    req: AuthRequest,
    res: Response,
    next: NextFunction
) => {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(" ")[1];

    if (!token) {
        return res.status(401).json({
            status: "error",
            message: "Authentication token required"
        });
    }

    const jwtSecret = process.env.JWT_SECRET;

    if (!jwtSecret) {
        return res.status(500).json({
            status: "error",
            message: "Server authentication configuration error"
        });
    }

    try {
        const decoded = jwt.verify(token, jwtSecret) as {
            userId: number;
            role: string;
        };

        req.user = {
            userId: decoded.userId,
            role: decoded.role
        };

        next();
    } catch {
        return res.status(403).json({
            status: "error",
            message: "Invalid or expired token"
        });
    }
};

export const authorizeRoles = (...allowedRoles: string[]) => {
    return (req: AuthRequest, res: Response, next: NextFunction) => {
        if (!req.user || !allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                status: "error",
                message: "You do not have permission to access this resource"
            });
        }

        next();
    };
};
