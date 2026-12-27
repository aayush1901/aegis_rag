const { createRateLimiter } = require("../middleware/rateLimiter");
const { createQueryController } = require("../controllers/queryController");

function createQueryRoutes({ workerPool, rateLimiter = createRateLimiter() }) {
  const handleQuery = createQueryController({ workerPool });

  return function matchQueryRoute(req, res, url) {
    if (req.method !== "POST" || url !== "/query") {
      return false;
    }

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

    Promise.resolve(
      rateLimiter(req, res, () => {
        for (const [k, v] of Object.entries(headers)) {
          res.setHeader(k, v);
        }
        handleQuery(req, res);
      })
    ).catch((err) => {
      res.status(500).json({ error: "rate_limiter_error", detail: err.message });
    });

    return true;
  };
}

module.exports = { createQueryRoutes };