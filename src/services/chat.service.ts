import Chat, { type IChat } from "../models/Chat.js";
import Message, { type IMessage } from "../models/Message.js";
import { getCache, setCache, deleteCache } from "./cache.service.js";
import type mongoose from "mongoose";

const CHAT_LIST_TTL = 300; // 5 minutes
const MESSAGE_CACHE_TTL = 600; // 10 minutes

interface PaginatedChats {
  chats: IChat[];
  total: number;
  page: number;
  hasMore: boolean;
}

interface PaginatedMessages {
  messages: IMessage[];
  hasMore: boolean;
  nextCursor: string | null;
}

/**
 * Get paginated list of chats for a user.
 * Checks Redis cache first, falls back to DB.
 */
export async function getUserChats(
  userId: string,
  page: number = 1,
  limit: number = 20
): Promise<PaginatedChats> {
  const cacheKey = `user:chats:${userId}:page:${page}:limit:${limit}`;

  // Check cache
  const cached = await getCache(cacheKey);
  if (cached) {
    return JSON.parse(cached) as PaginatedChats;
  }

  const skip = (page - 1) * limit;

  const [chats, total] = await Promise.all([
    Chat.find({ userId, deletedAt: null })
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Chat.countDocuments({ userId, deletedAt: null }),
  ]);

  const result: PaginatedChats = {
    chats: chats as IChat[],
    total,
    page,
    hasMore: skip + chats.length < total,
  };

  // Cache result
  await setCache(cacheKey, JSON.stringify(result), CHAT_LIST_TTL);

  return result;
}

/**
 * Create a new chat for a user.
 */
export async function createChat(userId: string, title?: string): Promise<IChat> {
  const chat = await Chat.create({
    userId,
    title: title || "New Chat",
  });

  // Invalidate chat list cache
  await invalidateChatListCache(userId);

  return chat;
}

/**
 * Get a single chat by ID, verifying ownership.
 */
export async function getChatById(chatId: string, userId: string): Promise<IChat | null> {
  return Chat.findOne({
    _id: chatId,
    userId,
    deletedAt: null,
  }).lean() as Promise<IChat | null>;
}

/**
 * Soft delete a chat and its messages.
 */
export async function deleteChat(chatId: string, userId: string): Promise<void> {
  const chat = await Chat.findOne({ _id: chatId, userId, deletedAt: null });
  if (!chat) {
    throw Object.assign(new Error("Chat not found"), { statusCode: 404 });
  }

  const now = new Date();

  // Soft delete chat
  chat.deletedAt = now;
  await chat.save();

  // Soft delete all messages in this chat
  await Message.updateMany(
    { chatId, deletedAt: null },
    { deletedAt: now }
  );

  // Invalidate caches
  await invalidateChatListCache(userId);
  await deleteCache(`chat:messages:${chatId}`);
}

/**
 * Get paginated messages for a chat using cursor-based pagination.
 * Checks Redis cache for recent messages first.
 */
export async function getChatMessages(
  chatId: string,
  userId: string,
  cursor?: string,
  limit: number = 20
): Promise<PaginatedMessages> {
  // Verify chat ownership
  const chat = await Chat.findOne({ _id: chatId, userId, deletedAt: null }).lean();
  if (!chat) {
    throw Object.assign(new Error("Chat not found"), { statusCode: 404 });
  }

  // If no cursor, try cache first (for first page / latest messages)
  if (!cursor) {
    const cacheKey = `chat:messages:${chatId}`;
    const cached = await getCache(cacheKey);
    if (cached) {
      const cachedMessages = JSON.parse(cached) as IMessage[];
      return {
        messages: cachedMessages.slice(0, limit),
        hasMore: cachedMessages.length > limit,
        nextCursor: cachedMessages.length > limit
          ? (cachedMessages[limit - 1] as IMessage)._id.toString()
          : null,
      };
    }
  }

  // Build query
  const query: Record<string, unknown> = { chatId, deletedAt: null };
  if (cursor) {
    query._id = { $lt: cursor };
  }

  const messages = await Message.find(query)
    .sort({ createdAt: -1 })
    .limit(limit + 1) // fetch one extra to check hasMore
    .lean();

  const hasMore = messages.length > limit;
  const resultMessages = hasMore ? messages.slice(0, limit) : messages;

  // Reverse to get chronological order
  resultMessages.reverse();

  const result: PaginatedMessages = {
    messages: resultMessages as IMessage[],
    hasMore,
    nextCursor: hasMore ? (messages[limit] as IMessage)?._id?.toString() ?? null : null,
  };

  // Cache first page (last 20 messages)
  if (!cursor) {
    const cacheKey = `chat:messages:${chatId}`;
    await setCache(cacheKey, JSON.stringify(resultMessages), MESSAGE_CACHE_TTL);
  }

  return result;
}

/**
 * Add a message to a chat.
 * Updates chat title on first user message.
 */
export async function addMessage(
  chatId: string,
  userId: string,
  role: "user" | "assistant",
  content: string
): Promise<IMessage> {
  // Verify chat ownership
  const chat = await Chat.findOne({ _id: chatId, userId, deletedAt: null });
  if (!chat) {
    throw Object.assign(new Error("Chat not found"), { statusCode: 404 });
  }

  // Create message
  const message = await Message.create({
    chatId,
    userId,
    role,
    content,
    tokenCount: Math.ceil(content.length / 4), // rough token estimate
  });

  // Auto-generate title from first user message
  if (role === "user" && chat.title === "New Chat") {
    chat.title = content.substring(0, 100);
  }

  // Update chat timestamp
  chat.updatedAt = new Date();
  await chat.save();

  // Invalidate caches
  await deleteCache(`chat:messages:${chatId}`);
  await invalidateChatListCache(userId);

  return message;
}

/**
 * Invalidate the chat list cache for a user (all pages).
 */
async function invalidateChatListCache(userId: string): Promise<void> {
  // Delete known cache pages (we'll delete first 5 pages)
  const promises = [];
  for (let i = 1; i <= 5; i++) {
    promises.push(deleteCache(`user:chats:${userId}:page:${i}:limit:20`));
  }
  await Promise.all(promises);
}

/**
 * Update chat title.
 */
export async function updateChatTitle(
  chatId: string,
  userId: string,
  title: string
): Promise<IChat | null> {
  const chat = await Chat.findOneAndUpdate(
    { _id: chatId, userId, deletedAt: null },
    { title },
    { new: true }
  ).lean();

  if (chat) {
    await invalidateChatListCache(userId);
  }

  return chat as IChat | null;
}
