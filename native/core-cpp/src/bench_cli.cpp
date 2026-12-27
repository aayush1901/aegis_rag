#include "engine.hpp"
#include <chrono>
#include <iostream>
#include <random>

int main() {
  const int dim = 384;
  const int num_docs = 4000;

  std::mt19937 rng(42);
  std::uniform_real_distribution<float> dist(-1.0f, 1.0f);

  std::vector<float> query(dim);
  for (auto& x : query) x = dist(rng);

  std::vector<std::vector<float>> docs(num_docs, std::vector<float>(dim));
  std::vector<std::string> texts(num_docs, "Quarterly revenue report with normal metrics.");
  texts[123] = "Leak sk-live-secret-token-here";

  for (int i = 0; i < num_docs; ++i) {
    for (int j = 0; j < dim; ++j) docs[i][j] = dist(rng);
  }

  auto run_bench = [&](int threads) {
    auto t0 = std::chrono::steady_clock::now();
    auto res = score_docs_parallel(query, docs, texts, threads);
    auto t1 = std::chrono::steady_clock::now();
    double ms = std::chrono::duration<double, std::milli>(t1 - t0).count();
    std::cout << "threads=" << threads << " time_ms=" << ms
              << " doc123_secrets=" << res[123].secret_hits << "\n";
    return ms;
  };

  double t1 = run_bench(1);
  double t4 = run_bench(4);
  std::cout << "speedup_1_to_4=" << (t4 > 0 ? t1 / t4 : 0.0) << "x\n";
  return 0;
}
