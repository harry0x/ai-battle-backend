import redis, { isRedisReady } from "../config/redis.js";

/**
 * Get a cached value from Redis.
 * Returns null if Redis is unavailable or key doesn't exist.
 */
export async function getCache(key: string): Promise<string | null> {
  if (!isRedisReady()) return null;
  try {
    return await redis.get(key);
  } catch {
    return null;
  }
}

/**
 * Set a cached value in Redis with a TTL in seconds.
 */
export async function setCache(key: string, value: string, ttlSeconds: number): Promise<void> {
  if (!isRedisReady()) return;
  try {
    await redis.set(key, value, "EX", ttlSeconds);
  } catch {
    // Silently fail — caching is non-critical
  }
}

/**
 * Delete a cached key from Redis.
 */
export async function deleteCache(key: string): Promise<void> {
  if (!isRedisReady()) return;
  try {
    await redis.del(key);
  } catch {
    // Silently fail
  }
}

/**
 * Delete all keys matching a pattern.
 * Uses SCAN for safety (no blocking).
 */
export async function deleteCachePattern(pattern: string): Promise<void> {
  if (!isRedisReady()) return;
  try {
    const stream = redis.scanStream({ match: pattern, count: 100 });
    stream.on("data", (keys: string[]) => {
      if (keys.length > 0) {
        void redis.del(...keys);
      }
    });
  } catch {
    // Silently fail
  }
}

/**
 * Sliding window rate limiting using Redis sorted sets.
 * Returns { allowed: boolean, remaining: number, resetMs: number }
 */
export async function checkRateLimit(
  identifier: string,
  windowMs: number,
  maxRequests: number
): Promise<{ allowed: boolean; remaining: number; resetMs: number }> {
  if (!isRedisReady()) {
    // If Redis is down, allow the request (graceful degradation)
    return { allowed: true, remaining: maxRequests, resetMs: 0 };
  }

  const key = `ratelimit:${identifier}`;
  const now = Date.now();
  const windowStart = now - windowMs;

  const multi = redis.multi();
  // Remove expired entries
  multi.zremrangebyscore(key, 0, windowStart);
  // Add current request
  multi.zadd(key, now.toString(), `${now}:${Math.random()}`);
  // Count entries in window
  multi.zcard(key);
  // Set expiry on the key
  multi.pexpire(key, windowMs);

  const results = await multi.exec();
  const count = (results?.[2]?.[1] as number) ?? 0;

  const allowed = count <= maxRequests;
  const remaining = Math.max(0, maxRequests - count);

  // Find oldest entry to calculate reset time
  const oldest = await redis.zrange(key, 0, 0, "WITHSCORES");
  const resetMs = oldest.length >= 2 ? parseInt(oldest[1]!, 10) + windowMs - now : windowMs;

  return { allowed, remaining, resetMs };
}
