import app from "./src/app.js";
import { connectDB } from "./src/config/db.js";
import env from "./src/config/env.js";

async function startServer() {
  try {
    // 1. Connect to Database
    await connectDB();

    // 2. Start Express Server
    const port = env.PORT || 5001;
    app.listen(port, () => {
      console.log(`🚀 Server running on port ${port} in ${env.NODE_ENV} mode`);
    });
  } catch (error) {
    console.error("❌ Failed to start server:", error);
    process.exit(1);
  }
}

startServer();
