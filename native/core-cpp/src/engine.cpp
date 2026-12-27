#include "engine.hpp"
#include <algorithm>
#include <cmath>
#include <thread>

namespace {
float cosine_similarity(const std::vector<float>& a, const std::vector<float>& b) {
  float dot = 0.0f, na = 0.0f, nb = 0.0f;
  const size_t n = std::min(a.size(), b.size());
  for (size_t i = 0; i < n; ++i) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na == 0.0f || nb == 0.0f) return 0.0f;
  return dot / (std::sqrt(na) * std::sqrt(nb));
}

int count_secret_markers(const std::string& text) {
  int hits = 0;
  const std::vector<std::string> markers = {"sk-", "AKIA", "BEGIN PRIVATE KEY"};
  for (const auto& m : markers) {
    size_t pos = 0;
    while ((pos = text.find(m, pos)) != std::string::npos) {
      ++hits;
      pos += m.size();
    }
  }
  return hits;
}
} // namespace

std::vector<DocScore> score_docs_parallel(
    const std::vector<float>& query_vec,
    const std::vector<std::vector<float>>& doc_vecs,
    const std::vector<std::string>& doc_texts,
    int num_threads
) {
  const size_t n = doc_vecs.size();
  std::vector<DocScore> results(n);
  if (n == 0) return results;

  const int threads = std::max(1, num_threads);
  std::vector<std::thread> pool;
  pool.reserve(threads);

  const size_t chunk = (n + threads - 1) / threads;
  for (int t = 0; t < threads; ++t) {
    const size_t start = t * chunk;
    const size_t end = std::min(n, start + chunk);
    if (start >= end) break;

    pool.emplace_back([&, start, end]() {
      for (size_t i = start; i < end; ++i) {
        const float sim = cosine_similarity(query_vec, doc_vecs[i]);
        const int hits = (i < doc_texts.size()) ? count_secret_markers(doc_texts[i]) : 0;
        results[i] = DocScore{static_cast<int>(i), sim, hits};
      }
    });
  }

  for (auto& th : pool) th.join();
  return results;
}
