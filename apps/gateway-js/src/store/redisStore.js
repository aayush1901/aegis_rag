function createUpstashStore({
  url = process.env.UPSTASH_REDIS_REST_URL,
  token = process.env.UPSTASH_REDIS_REST_TOKEN,
} = {}) {
  const enabled = Boolean(url && token);

  async function hitRateLimit(key, windowMs) {
    if (!enabled) return null;

    const redisKey = `rl:${key}`;
    const res = await fetch(`${url}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["PTTL", redisKey],
      ]),
    });

    if (!res.ok) {
      throw new Error(`Upstash HTTP ${res.status}`);
    }

    const data = await res.json();
    const count = Number(data?.[0]?.result ?? 1);
    let ttlMs = Number(data?.[1]?.result ?? -1);

    if (ttlMs < 0) {
      await fetch(`${url}/expire/${encodeURIComponent(redisKey)}/${Math.ceil(windowMs / 1000)}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      ttlMs = windowMs;
    }

    return { count, resetInMs: Math.max(ttlMs, 0) };
  }

  return { enabled, hitRateLimit };
}

module.exports = { createUpstashStore };