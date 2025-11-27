#!/bin/bash

# 本地部署脚本 - 使用 Python 虚拟环境运行

set -e

echo "=== 广告审核后端系统本地部署脚本 ==="

# 检查 .env 文件是否存在
if [ ! -f ".env" ]; then
    echo "错误: .env 文件不存在"
    echo "请复制 .env.example 到 .env 并配置正确的值"
    exit 1
fi

# 验证关键环境变量
echo "验证环境变量配置..."

# 读取 .env 文件中的变量
source .env

# 检查 AWS Cognito 配置
if [ -z "$COGNITO_USER_POOL_ID" ]; then
    echo "错误: COGNITO_USER_POOL_ID 未配置"
    exit 1
fi

if [ -z "$COGNITO_CLIENT_ID" ]; then
    echo "错误: COGNITO_CLIENT_ID 未配置"
    exit 1
fi

if [ -z "$AWS_ACCESS_KEY_ID" ]; then
    echo "错误: AWS_ACCESS_KEY_ID 未配置"
    exit 1
fi

if [ -z "$AWS_SECRET_ACCESS_KEY" ]; then
    echo "错误: AWS_SECRET_ACCESS_KEY 未配置"
    exit 1
fi

echo "环境变量验证通过"

# 显示配置信息（隐藏敏感信息）
echo "当前配置:"
echo "  AWS Region: $AWS_REGION"
echo "  Cognito User Pool ID: $COGNITO_USER_POOL_ID"
echo "  Cognito Client ID: $COGNITO_CLIENT_ID"
echo "  Cognito Client Secret: $(if [ -n "$COGNITO_CLIENT_SECRET" ]; then echo "已配置"; else echo "未配置"; fi)"
echo "  AWS Access Key ID: ${AWS_ACCESS_KEY_ID:0:8}..."
echo "  Bedrock Agent URL: $BEDROCK_AGENT_RUNTIME_URL"
echo "  CORS 允许的源: $ALLOWED_ORIGINS"

# 清除本地缓存文件
echo "清除本地缓存文件..."
./clear_cache.sh || echo "警告: 缓存清除失败，继续部署..."

# 检查 Python 和 uv
echo "检查 Python 环境..."
if ! command -v python3 &> /dev/null; then
    echo "错误: Python 3 未安装"
    exit 1
fi

if ! command -v uv &> /dev/null; then
    echo "错误: uv 未安装，请先安装 uv"
    echo "安装命令: curl -LsSf https://astral.sh/uv/install.sh | sh"
    exit 1
fi

# 安装依赖
echo "安装项目依赖..."
uv sync

# 启动服务
echo "启动广告审核后端服务..."
echo "服务将在 http://$HOST:$PORT 启动"
echo "按 Ctrl+C 停止服务"
echo ""

# 使用 uv 运行应用
uv run python main.py