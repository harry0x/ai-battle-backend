import Chat, { type IChat } from "../models/Chat.js";
import Message, { type IMessage } from "../models/Message.js";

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
 */
export async function getUserChats(
  userId: string,
  page: number = 1,
  limit: number = 20
): Promise<PaginatedChats> {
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
}

/**
 * Get paginated messages for a chat using cursor-based pagination.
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

  return message;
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

  return chat as IChat | null;
}
