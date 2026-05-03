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

import { compiledGraph } from "../services/graph.ai.service.js";

/**
 * POST /api/chats/:chatId/messages
 * Adds a user message and streams AI comparison response via SSE.
 */
export async function sendMessage(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.id;
    const chatId = req.params.chatId as string;
    const { content } = req.body as { content: string };

    // Set SSE headers
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    // Save user message
    const userMessage = await addMessage(chatId, userId, "user", content);
    res.write(`data: ${JSON.stringify({ type: "user_message", message: userMessage })}\n\n`);

    let mistralText = "";
    let cohereText = "";
    let judgeData = null;

    try {
      const stream = await compiledGraph.streamEvents({ problem: content }, { version: "v2" });

      for await (const event of stream) {
        if (event.event === "on_chat_model_stream") {
          const chunk = event.data.chunk?.content;
          if (!chunk || typeof chunk !== 'string') continue;
          
          if (event.name === "ChatMistralAI") {
            mistralText += chunk;
            res.write(`data: ${JSON.stringify({ type: "mistral_chunk", chunk })}\n\n`);
          } else if (event.name === "ChatCohere") {
            cohereText += chunk;
            res.write(`data: ${JSON.stringify({ type: "cohere_chunk", chunk })}\n\n`);
          }
        } else if (event.event === "on_chain_end" && event.name === "judge_node") {
          judgeData = event.data.output?.judge;
          if (judgeData) {
            res.write(`data: ${JSON.stringify({ type: "judge_result", data: judgeData })}\n\n`);
          }
        }
      }

      // Format the final result
      const finalJson = JSON.stringify({
        mistral: mistralText,
        cohere: cohereText,
        judge: {
          mistralScore: judgeData?.solution_1_score || 0,
          cohereScore: judgeData?.solution_2_score || 0,
          mistralReasoning: judgeData?.solution_1_reasoning || "",
          cohereReasoning: judgeData?.solution_2_reasoning || "",
          winner: (judgeData?.solution_1_score || 0) > (judgeData?.solution_2_score || 0) 
            ? "Mistral" 
            : (judgeData?.solution_2_score || 0) > (judgeData?.solution_1_score || 0)
            ? "Cohere"
            : "Tie"
        }
      });

      // Save the assistant's formatted message
      const assistantMessage = await addMessage(
        chatId,
        userId,
        "assistant",
        finalJson
      );

      res.write(`data: ${JSON.stringify({ type: "done", message: assistantMessage })}\n\n`);
    } catch (graphError: any) {
      console.error("Error executing LangGraph:", graphError);
      res.write(`data: ${JSON.stringify({ type: "error", message: graphError.message || "Unknown error" })}\n\n`);
    }

    res.end();
  } catch (error) {
    console.error("Error in sendMessage:", error);
    if (!res.headersSent) {
      const err = error as Error & { statusCode?: number };
      sendError(res, err.message, err.statusCode || 500, error);
    } else {
      res.write(`data: ${JSON.stringify({ type: "error", message: "Internal server error" })}\n\n`);
      res.end();
    }
  }
}

/**
 * POST /api/chats/guest/stream
 * Streams AI comparison response via SSE without saving to DB.
 */
export async function streamGuestMessage(req: Request, res: Response): Promise<void> {
  try {
    const { content } = req.body as { content: string };

    // Set SSE headers
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    res.write(`data: ${JSON.stringify({ type: "user_message" })}\n\n`);

    let mistralText = "";
    let cohereText = "";
    let judgeData = null;

    try {
      const stream = await compiledGraph.streamEvents({ problem: content }, { version: "v2" });

      for await (const event of stream) {
        if (event.event === "on_chat_model_stream") {
          const chunk = event.data.chunk?.content;
          if (!chunk || typeof chunk !== 'string') continue;
          
          if (event.name === "ChatMistralAI") {
            mistralText += chunk;
            res.write(`data: ${JSON.stringify({ type: "mistral_chunk", chunk })}\n\n`);
          } else if (event.name === "ChatCohere") {
            cohereText += chunk;
            res.write(`data: ${JSON.stringify({ type: "cohere_chunk", chunk })}\n\n`);
          }
        } else if (event.event === "on_chain_end" && event.name === "judge_node") {
          judgeData = event.data.output?.judge;
          if (judgeData) {
            res.write(`data: ${JSON.stringify({ type: "judge_result", data: judgeData })}\n\n`);
          }
        }
      }

      res.write(`data: ${JSON.stringify({ type: "done" })}\n\n`);
    } catch (graphError: any) {
      console.error("Error executing LangGraph:", graphError);
      res.write(`data: ${JSON.stringify({ type: "error", message: graphError.message || "Unknown error" })}\n\n`);
    }

    res.end();
  } catch (error) {
    console.error("Error in streamGuestMessage:", error);
    if (!res.headersSent) {
      const err = error as Error & { statusCode?: number };
      sendError(res, err.message, err.statusCode || 500, error);
    } else {
      res.write(`data: ${JSON.stringify({ type: "error", message: "Internal server error" })}\n\n`);
      res.end();
    }
  }
}
