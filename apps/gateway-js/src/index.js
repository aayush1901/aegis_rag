const fs = require("fs");
const path = require("path");
const http = require("http");
const { createWorkerPool } = require("./workers/workerPool");
const { createQueryRoutes } = require("./routes/queryRoutes");

function loadRootEnv() {
  const envPath = path.resolve(__dirname, "../../../.env");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
    if (!(key in process.env)) process.env[key] = val;
  }
}

loadRootEnv();

const PORT = Number(process.env.PORT || 8080);
const workerPool = createWorkerPool({ size: Number(process.env.JS_WORKER_THREADS || 2) });
const queryRoutes = createQueryRoutes({ workerPool });

function sendJson(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(payload));
}

const server = http.createServer((req, res) => {
  const url = (req.url || "/").split("?")[0];

  if (req.method === "GET" && url === "/health") {
    return sendJson(res, 200, {
      status: "ok",
      service: "gateway-js",
      upstashConfigured: Boolean(
        process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
      ),
    });
  }

  if (queryRoutes(req, res, url)) {
    return;
  }

  return sendJson(res, 404, { error: "not_found" });
});

server.listen(PORT, () => {
  console.log(`[gateway-js] listening on http://localhost:${PORT}`);
});