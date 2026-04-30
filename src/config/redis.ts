import Redis from "ioredis";
import env from "./env.js";

/**
 * Redis client instance configured from environment variables.
 * Handles connection errors gracefully — if Redis is unavailable,
 * the app continues running but caching/rate-limiting degrade.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const RedisConstructor = Redis as any;
const redis = new RedisConstructor({
  host: env.REDIS_HOST,
  port: env.REDIS_PORT,
  password: env.REDIS_PASSWORD || undefined,
  maxRetriesPerRequest: 3,
  retryStrategy(times: number) {
    if (times > 3) {
      console.warn("⚠️  Redis: max retries reached, giving up");
      return null; // stop retrying
    }
    return Math.min(times * 200, 2000);
  },
  lazyConnect: true,
});

redis.on("connect", () => {
  console.log("✅ Redis connected successfully");
});

redis.on("error", (err: Error) => {
  console.warn("⚠️  Redis connection error (non-fatal):", err.message);
});

/**
 * Attempt to connect to Redis. If it fails, log a warning
 * and continue — the app will function without caching.
 */
export async function connectRedis(): Promise<void> {
  try {
    await redis.connect();
  } catch {
    console.warn("⚠️  Redis unavailable — running without cache/rate-limiting");
  }
}

/**
 * Check if Redis is currently connected and responsive.
 */
export function isRedisReady(): boolean {
  return redis.status === "ready";
}

export default redis;
