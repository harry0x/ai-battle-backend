import mongoose from "mongoose";
import env from "./env.js";

/**
 * Connect to MongoDB using mongoose.
 * Configures connection event listeners for logging.
 */
export async function connectDB(): Promise<void> {
  try {
    mongoose.connection.on("connected", () => {
      console.log("✅ MongoDB connected successfully");
    });

    mongoose.connection.on("error", (err) => {
      console.error("❌ MongoDB connection error:", err);
    });

    mongoose.connection.on("disconnected", () => {
      console.log("⚠️  MongoDB disconnected");
    });

    await mongoose.connect(env.MONGO_URI, {
      dbName: "ai_battle",
    });
  } catch (error) {
    console.error("❌ Failed to connect to MongoDB:", error);
    process.exit(1);
  }
}

export default mongoose;
