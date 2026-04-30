import app from "./src/app.js";
import { connectDB } from "./src/config/db.js";
import { connectRedis } from "./src/config/redis.js";
import env from "./src/config/env.js";

async function startServer(): Promise<void> {
  // Connect to MongoDB
  await connectDB();

  // Connect to Redis (non-blocking — app works without it)
  await connectRedis();

  // Start Express server
  app.listen(env.PORT, () => {
    console.log(`🚀 Server running on port ${env.PORT} [${env.NODE_ENV}]`);
  });
}

startServer().catch((err) => {
  console.error("❌ Failed to start server:", err);
  process.exit(1);
});
