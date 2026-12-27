function createRagClient({
  baseUrl = process.env.RAG_AGENT_URL || "http://localhost:8000",
  timeoutMs = Number(process.env.RAG_AGENT_TIMEOUT_MS || 5000),
} = {}) {
  async function askAgent({ query, securityContext, requestedTool = null }) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(`${baseUrl}/agent/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, securityContext, requestedTool }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`rag-agent HTTP ${res.status}: ${text}`);
      }

      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  return { askAgent };
}

module.exports = { createRagClient };