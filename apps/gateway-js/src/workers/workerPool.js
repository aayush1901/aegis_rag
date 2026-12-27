const path = require("path");
const { Worker } = require("worker_threads");

function createWorkerPool({ size = 2 } = {}) {
  const workerPath = path.join(__dirname, "sanitizeWorker.js");
  const workers = [];
  const pending = new Map();
  let nextId = 1;
  let cursor = 0;

  for (let i = 0; i < size; i++) {
    const worker = new Worker(workerPath);
    worker.on("message", ({ id, ok, result, error }) => {
      const task = pending.get(id);
      if (!task) return;
      pending.delete(id);
      if (ok) task.resolve(result);
      else task.reject(new Error(error));
    });
    workers.push(worker);
  }

  function run(payload) {
    return new Promise((resolve, reject) => {
      const id = nextId++;
      const worker = workers[cursor % workers.length];
      cursor += 1;
      pending.set(id, { resolve, reject });
      worker.postMessage({ id, payload });
    });
  }

  async function close() {
    await Promise.all(workers.map((w) => w.terminate()));
  }

  return { run, close };
}

module.exports = { createWorkerPool };