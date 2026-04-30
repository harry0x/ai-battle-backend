import mongoose, { type Document, Schema, type Model } from "mongoose";

export type MessageRole = "user" | "assistant";

export interface IMessage extends Document {
  _id: mongoose.Types.ObjectId;
  chatId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  role: MessageRole;
  content: string;
  tokenCount?: number;
  deletedAt?: Date | null;
  createdAt: Date;
}

const messageSchema = new Schema<IMessage>(
  {
    chatId: {
      type: Schema.Types.ObjectId,
      ref: "Chat",
      required: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    role: {
      type: String,
      enum: ["user", "assistant"],
      required: true,
    },
    content: {
      type: String,
      required: [true, "Message content is required"],
    },
    tokenCount: {
      type: Number,
      default: 0,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for efficient message retrieval per chat
messageSchema.index({ chatId: 1, createdAt: 1 });
messageSchema.index({ deletedAt: 1 });

const Message: Model<IMessage> = mongoose.model<IMessage>("Message", messageSchema);
export default Message;
