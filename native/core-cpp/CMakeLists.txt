cmake_minimum_required(VERSION 3.16)
project(aegis_core_cpp LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

find_package(Threads REQUIRED)

add_executable(bench_cli
  src/bench_cli.cpp
  src/engine.cpp
)
target_include_directories(bench_cli PRIVATE include)
target_link_libraries(bench_cli PRIVATE Threads::Threads)
