function createQueryController({ workerPool }) {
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

        // Hard block if raw secrets were detected in input query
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

        // Quarantine + downstream untrusted flag on prompt-injection signal
        if (workerResult.flaggedInjection) {
          return res.status(202).json({
            status: "quarantined_untrusted",
            forwardToRag: true,
            securityContext: {
              untrusted: true,
              quarantined: true,
              toolsAllowed: false,
            },
            workerResult,
          });
        }

        return res.status(200).json({
          status: "allowed",
          forwardToRag: true,
          securityContext: {
            untrusted: false,
            quarantined: false,
            toolsAllowed: true,
          },
          workerResult,
        });
      } catch (err) {
        return res.status(500).json({ error: "worker_failed", detail: err.message });
      }
    });
  };
}

module.exports = { createQueryController };