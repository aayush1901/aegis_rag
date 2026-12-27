const fs = require("fs");
const path = require("path");
const http = require("http");
const { createRateLimiter } = require("./middleware/rateLimiter");
const { createWorkerPool } = require("./workers/workerPool");
const workerPool = createWorkerPool({ size: 2 });

// POST /query ke andar body end hone par:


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
const rateLimiter = createRateLimiter();

function sendJson(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(payload));
}

function adaptExpressLike(req, res, next) {
  const headers = {};
  res.setHeader = (k, v) => {
    headers[k.toLowerCase()] = v;
  };
  res.status = (code) => {
    res.writeHead(code, { "Content-Type": "application/json", ...headers });
    return {
      json: (obj) => res.end(JSON.stringify(obj)),
    };
  };
  rateLimiter(req, res, () => {
    for (const [k, v] of Object.entries(headers)) {
      res.setHeader(k, v);
    }
    next();
  });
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

  if (req.method === "POST" && url === "/query") {
    return adaptExpressLike(req, res, () => {
      let body = "";
      
      req.on("data", (chunk) => {
        body += chunk;
      });
      req.on("end", async () => {
  try {
    const parsed = JSON.parse(body || "{}");
    const check = await workerPool.run(parsed);
    sendJson(res, 200, {
      status: "ok",
      workerResult: check,
    });
  } catch (err) {
    sendJson(res, 400, { error: "invalid_json", detail: err.message });
  }
});
    });
  }

  return sendJson(res, 404, { error: "not_found" });
});

server.listen(PORT, () => {
  console.log(`[gateway-js] listening on http://localhost:${PORT}`);
});