import { Router } from "express";
import { z } from "zod";
import {
  getChats,
  createNewChat,
  getChat,
  removeChat,
  editChatTitle,
  getMessages,
  sendMessage,
  streamGuestMessage,
} from "../controllers/chat.controller.js";
import { authMiddleware } from "../middleware/auth.middleware.js";
import { validateBody } from "../middleware/validate.middleware.js";
import { asyncWrapper } from "../utils/asyncWrapper.js";

const router = Router();

// Validation schemas
const createChatSchema = z.object({
  title: z.string().max(200).optional(),
});

const updateTitleSchema = z.object({
  title: z.string().min(1, "Title is required").max(200),
});

const sendMessageSchema = z.object({
  content: z.string().min(1, "Message content is required"),
});

// Guest route (no authentication required)
router.post("/guest/stream", validateBody(sendMessageSchema), asyncWrapper(streamGuestMessage));

// All subsequent chat routes require authentication
router.use(authMiddleware);

// Chat routes
router.get("/", asyncWrapper(getChats));
router.post("/", validateBody(createChatSchema), asyncWrapper(createNewChat));
router.get("/:chatId", asyncWrapper(getChat));
router.patch("/:chatId", validateBody(updateTitleSchema), asyncWrapper(editChatTitle));
router.delete("/:chatId", asyncWrapper(removeChat));

// Message routes (nested under chat)
router.get("/:chatId/messages", asyncWrapper(getMessages));
router.post("/:chatId/messages", validateBody(sendMessageSchema), asyncWrapper(sendMessage));

export default router;
