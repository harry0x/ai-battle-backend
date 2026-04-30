import { Router } from "express";
import { z } from "zod";
import { register, login, refresh, logout, getMe } from "../controllers/auth.controller.js";
import { validateBody } from "../middleware/validate.middleware.js";
import { authMiddleware } from "../middleware/auth.middleware.js";
import { asyncWrapper } from "../utils/asyncWrapper.js";

const router = Router();

// Validation schemas
const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(50),
  email: z.string().email("Invalid email format"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/\d/, "Password must contain at least one number")
    .regex(/[!@#$%^&*(),.?":{}|<>]/, "Password must contain at least one special character"),
});

const loginSchema = z.object({
  email: z.string().email("Invalid email format"),
  password: z.string().min(1, "Password is required"),
});

// Routes
router.post("/register", validateBody(registerSchema), asyncWrapper(register));
router.post("/login", validateBody(loginSchema), asyncWrapper(login));
router.post("/refresh", asyncWrapper(refresh));
router.post("/logout", authMiddleware, asyncWrapper(logout));
router.get("/me", authMiddleware, asyncWrapper(getMe));

export default router;
