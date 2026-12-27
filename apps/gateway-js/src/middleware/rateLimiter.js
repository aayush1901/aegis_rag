const { createUpstashStore } = require("../store/redisStore");

const buckets = new Map();

function createRateLimiter({
  windowMs = Number(process.env.RATE_LIMIT_WINDOW_MS || 60000),
  maxRequests = Number(process.env.RATE_LIMIT_MAX_REQUESTS || 60),
  store = createUpstashStore(),
  failClosed = false,
} = {}) {
  return async function rateLimiter(req, res, next) {
    const key =
      req.headers["x-api-key"] ||
      req.ip ||
      req.socket?.remoteAddress ||
      "anonymous";

    try {
      if (store.enabled) {
        const { count, resetInMs } = await store.hitRateLimit(key, windowMs);
        const remaining = Math.max(maxRequests - count, 0);

        res.setHeader("X-RateLimit-Limit", String(maxRequests));
        res.setHeader("X-RateLimit-Remaining", String(remaining));

        if (count > maxRequests) {
          const retryAfterSec = Math.max(Math.ceil(resetInMs / 1000), 1);
          res.setHeader("Retry-After", String(retryAfterSec));
          return res.status(429).json({
            error: "rate_limit_exceeded",
            source: "upstash",
            retryAfterSec,
          });
        }
        return next();
      }
    } catch (err) {
      console.error("[rateLimiter] upstash failed, using memory fallback:", err.message);
      if (failClosed) {
        return res.status(503).json({ error: "rate_limiter_unavailable" });
      }
    }

    const now = Date.now();
    const current = buckets.get(key);

    if (!current || now - current.windowStart >= windowMs) {
      buckets.set(key, { windowStart: now, count: 1 });
      res.setHeader("X-RateLimit-Limit", String(maxRequests));
      res.setHeader("X-RateLimit-Remaining", String(maxRequests - 1));
      return next();
    }

    if (current.count >= maxRequests) {
      const retryAfterSec = Math.ceil((current.windowStart + windowMs - now) / 1000);
      res.setHeader("Retry-After", String(retryAfterSec));
      res.setHeader("X-RateLimit-Limit", String(maxRequests));
      res.setHeader("X-RateLimit-Remaining", "0");
      return res.status(429).json({
        error: "rate_limit_exceeded",
        source: "memory-fallback",
        retryAfterSec,
      });
    }

    current.count += 1;
    res.setHeader("X-RateLimit-Limit", String(maxRequests));
    res.setHeader("X-RateLimit-Remaining", String(maxRequests - current.count));
    return next();
  };
}

module.exports = { createRateLimiter };