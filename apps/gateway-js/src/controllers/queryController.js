const { createRagClient } = require("../services/ragClient");

function createQueryController({ workerPool, ragClient = createRagClient() }) {
  return async function handleQuery(req, res) {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });

    req.on("end", async () => {
      let parsed;
      try {
        parsed = JSON.parse(body || "{}");
      } catch (err) {
        return res.status(400).json({ error: "invalid_json", detail: err.message });
      }

      try {
        const workerResult = await workerPool.run(parsed);

        if (workerResult.secretHits > 0) {
          return res.status(403).json({
            status: "blocked_secret_detected",
            securityContext: {
              untrusted: true,
              quarantined: true,
              toolsAllowed: false,
            },
            workerResult,
          });
        }

        const securityContext = workerResult.flaggedInjection
          ? { untrusted: true, quarantined: true, toolsAllowed: false }
          : { untrusted: false, quarantined: false, toolsAllowed: true };

        const httpStatus = workerResult.flaggedInjection ? 202 : 200;
        const statusLabel = workerResult.flaggedInjection
          ? "quarantined_untrusted"
          : "allowed";

        const agentResponse = await ragClient.askAgent({
          query: workerResult.sanitizedQuery,
          securityContext,
          requestedTool: parsed.requestedTool || null,
        });

        return res.status(httpStatus).json({
          status: statusLabel,
          forwardToRag: true,
          securityContext,
          workerResult,
          agentResponse,
        });
      } catch (err) {
        return res.status(502).json({ error: "downstream_rag_failed", detail: err.message });
      }
    });
  };
}

module.exports = { createQueryController };