import mongoose, { type Document, Schema, type Model } from "mongoose";

export interface IChat extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  title: string;
  deletedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const chatSchema = new Schema<IChat>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    title: {
      type: String,
      default: "New Chat",
      trim: true,
      maxlength: [200, "Title must be at most 200 characters"],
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

// Compound index for paginated queries by user
chatSchema.index({ userId: 1, createdAt: -1 });
// Filter out soft-deleted chats efficiently
chatSchema.index({ deletedAt: 1 });

const Chat: Model<IChat> = mongoose.model<IChat>("Chat", chatSchema);
export default Chat;
