import type { Request, Response } from "express";
import {
  getUserChats,
  createChat,
  getChatById,
  deleteChat,
  getChatMessages,
  addMessage,
  updateChatTitle,
} from "../services/chat.service.js";
import runGraph from "../services/graph.ai.service.js";
import { sendSuccess, sendError } from "../utils/apiResponse.js";

/**
 * GET /api/chats
 * Returns paginated list of user's chats.
 */
export async function getChats(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.id;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;

    const result = await getUserChats(userId, page, limit);
    sendSuccess(res, result, "Chats retrieved successfully");
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    sendError(res, err.message, err.statusCode || 500, error);
  }
}

/**
 * POST /api/chats
 * Creates a new chat.
 */
export async function createNewChat(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.id;
    const { title } = req.body as { title?: string };

    const chat = await createChat(userId, title);
    sendSuccess(res, { chat }, "Chat created successfully", 201);
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    sendError(res, err.message, err.statusCode || 500, error);
  }
}

/**
 * GET /api/chats/:chatId
 * Returns a single chat.
 */
export async function getChat(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.id;
    const chatId = req.params.chatId as string;

    const chat = await getChatById(chatId, userId);
    if (!chat) {
      sendError(res, "Chat not found", 404);
      return;
    }

    sendSuccess(res, { chat }, "Chat retrieved successfully");
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    sendError(res, err.message, err.statusCode || 500, error);
  }
}

/**
 * DELETE /api/chats/:chatId
 * Soft deletes a chat and its messages.
 */
export async function removeChat(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.id;
    const chatId = req.params.chatId as string;

    await deleteChat(chatId, userId);
    sendSuccess(res, null, "Chat deleted successfully");
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    sendError(res, err.message, err.statusCode || 500, error);
  }
}

/**
 * PATCH /api/chats/:chatId
 * Updates chat title.
 */
export async function editChatTitle(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.id;
    const chatId = req.params.chatId as string;
    const { title } = req.body as { title: string };

    const chat = await updateChatTitle(chatId, userId, title);
    if (!chat) {
      sendError(res, "Chat not found", 404);
      return;
    }

    sendSuccess(res, { chat }, "Chat title updated");
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    sendError(res, err.message, err.statusCode || 500, error);
  }
}

/**
 * GET /api/chats/:chatId/messages
 * Returns paginated messages for a chat.
 */
export async function getMessages(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.id;
    const chatId = req.params.chatId as string;
    const cursor = req.query.cursor as string | undefined;
    const limit = parseInt(req.query.limit as string) || 20;

    const result = await getChatMessages(chatId, userId, cursor, limit);
    sendSuccess(res, result, "Messages retrieved successfully");
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    sendError(res, err.message, err.statusCode || 500, error);
  }
}

/**
 * POST /api/chats/:chatId/messages
 * Adds a user message and AI comparison response.
 */
export async function sendMessage(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.id;
    const chatId = req.params.chatId as string;
    const { content } = req.body as { content: string };

    // Save user message
    const userMessage = await addMessage(chatId, userId, "user", content);

    // Call the LangGraph AI Service
    let aiResponseText = "";
    try {
      const aiResult = await runGraph(content);

      // Format the result into a beautiful markdown string
      aiResponseText = `### 🤖 Model 1 (Mistral)
${aiResult.solution_1}

---

### 🤖 Model 2 (Cohere)
${aiResult.solution_2}

---

## ⚖️ Judge Evaluation (Gemini)

**Mistral Score:** ${aiResult.judge.solution_1_score}/10
**Cohere Score:** ${aiResult.judge.solution_2_score}/10

**Mistral Reasoning:**
${aiResult.judge.solution_1_reasoning}

**Cohere Reasoning:**
${aiResult.judge.solution_2_reasoning}

🏆 **Winner:** ${
        aiResult.judge.solution_1_score > aiResult.judge.solution_2_score
          ? "Mistral"
          : aiResult.judge.solution_2_score > aiResult.judge.solution_1_score
          ? "Cohere"
          : "Tie"
      }`;
    } catch (graphError: any) {
      console.error("Error executing LangGraph:", graphError);
      aiResponseText = `⚠️ **Error executing AI models:**\n${graphError.message || "Unknown error"}\n\nPlease check your API keys and try again.`;
    }

    // Save the assistant's formatted message
    const assistantMessage = await addMessage(
      chatId,
      userId,
      "assistant",
      aiResponseText
    );

    sendSuccess(
      res,
      { userMessage, assistantMessage },
      "Message sent successfully",
      201
    );
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    sendError(res, err.message, err.statusCode || 500, error);
  }
}
