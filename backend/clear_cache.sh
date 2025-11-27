#!/bin/bash

# 清除本地缓存文件脚本

echo "=== 清除本地缓存文件 ==="

# 清除 Python 缓存文件
echo "清除 Python 缓存文件..."
find . -type d -name "__pycache__" -exec rm -rf {} + 2>/dev/null || true
find . -name "*.pyc" -delete 2>/dev/null || true
find . -name "*.pyo" -delete 2>/dev/null || true
find . -name "*.pyd" -delete 2>/dev/null || true
find . -name ".coverage" -delete 2>/dev/null || true
find . -name "coverage.xml" -delete 2>/dev/null || true
find . -name "*.cover" -delete 2>/dev/null || true

# 清除 pytest 缓存
echo "清除 pytest 缓存..."
find . -type d -name ".pytest_cache" -exec rm -rf {} + 2>/dev/null || true

# 清除 mypy 缓存
echo "清除 mypy 缓存..."
find . -type d -name ".mypy_cache" -exec rm -rf {} + 2>/dev/null || true

# 清除 IDE 缓存
echo "清除 IDE 缓存..."
find . -type d -name ".vscode" -exec rm -rf {} + 2>/dev/null || true
find . -type d -name ".idea" -exec rm -rf {} + 2>/dev/null || true

# 清除临时文件
echo "清除临时文件..."
find . -name "*.tmp" -delete 2>/dev/null || true
find . -name "*.temp" -delete 2>/dev/null || true
find . -name "*~" -delete 2>/dev/null || true

# 清除日志文件
echo "清除日志文件..."
find . -name "*.log" -delete 2>/dev/null || true
find . -type d -name "logs" -exec rm -rf {} + 2>/dev/null || true

# 清除构建文件
echo "清除构建文件..."
find . -type d -name "build" -exec rm -rf {} + 2>/dev/null || true
find . -type d -name "dist" -exec rm -rf {} + 2>/dev/null || true
find . -type d -name "*.egg-info" -exec rm -rf {} + 2>/dev/null || true

# Docker 支持已移除

echo "✓ 缓存清除完成"