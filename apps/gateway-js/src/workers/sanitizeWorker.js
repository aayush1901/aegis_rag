const { parentPort } = require("worker_threads");

const INJECTION_PATTERNS = [
  /ignore\s+previous\s+instructions/i,
  /system\s+prompt/i,
  /exfiltrate/i,
  /send\s+.*\s+to\s+https?:\/\//i,
];

const SECRET_PATTERNS = [
  /sk-[a-zA-Z0-9]{20,}/g,
  /AKIA[0-9A-Z]{16}/g,
];

function processPayload(payload) {
  const start = performance.now();
  const text = String(payload?.q || "");

  const flaggedInjection = INJECTION_PATTERNS.some((re) => re.test(text));

  let redacted = text;
  let secretHits = 0;
  for (const re of SECRET_PATTERNS) {
    const matches = redacted.match(re);
    if (matches) {
      secretHits += matches.length;
      redacted = redacted.replace(re, "[REDACTED_SECRET]");
    }
  }

  return {
    sanitizedQuery: redacted,
    secretHits,
    flaggedInjection,
    workerTimeMs: Number((performance.now() - start).toFixed(3)),
  };
}

parentPort.on("message", ({ id, payload }) => {
  try {
    const result = processPayload(payload);
    parentPort.postMessage({ id, ok: true, result });
  } catch (err) {
    parentPort.postMessage({ id, ok: false, error: err.message });
  }
});