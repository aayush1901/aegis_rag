#pragma once
#include <string>
#include <vector>

struct DocScore {
  int id;
  float score;
  int secret_hits;
};

std::vector<DocScore> score_docs_parallel(
    const std::vector<float>& query_vec,
    const std::vector<std::vector<float>>& doc_vecs,
    const std::vector<std::string>& doc_texts,
    int num_threads
);
