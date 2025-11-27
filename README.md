# Ad Review Demo

基于 AWS Bedrock 和 Strands SDK 的智能广告审核系统完整演示项目。

## 📋 项目概述

这是一个完整的企业级广告合规审核系统，采用前后端分离架构和多智能体协作模式，帮助企业确保广告内容符合中国广告法规定。

### 三大核心模块

- **Agent** - 基于 Strands SDK 1.7+ 的多智能体广告审核引擎，使用 Claude 3.5/3.7/4 模型实现智能文字提取和合规性审核
- **Backend** - FastAPI 后端服务，提供用户认证、广告审核 API 和 S3 文件上传功能
- **Frontend** - React 19 + TypeScript 5.8 前端应用，提供现代化用户界面和 S3 直传功能

## 🏗️ 系统架构

### 整体架构图

```
┌─────────────────────────────────────────────────────────────┐
│                Frontend (React 19 + TypeScript)             │
│         用户界面 + S3 直传 + 审核展示 + 状态管理              │
│              Ant Design 5 + Zustand + Vite 4                │
└────────────────────────┬────────────────────────────────────┘
                         │ HTTPS/REST API (JWT 认证)
                         ▼
┌─────────────────────────────────────────────────────────────┐
│                Backend (FastAPI + Python 3.9+)              │
│    认证管理 + API 网关 + STS 凭证服务 + 审核代理             │
│         AWS Cognito + S3 + Bedrock Agent Runtime            │
└────────────────────────┬────────────────────────────────────┘
                         │ HTTP (端口 8080)
                         ▼
┌─────────────────────────────────────────────────────────────┐
│         Agent (Strands Multi-Agent + Python 3.11+)          │
│                                                             │
│  ┌──────────────────┐  ┌──────────────────┐  ┌──────────┐ │
│  │  Manager Agent   │  │ Text Extraction  │  │  Review  │ │
│  │ (Claude 3.7)     │→ │  Agent (Claude   │→ │  Agent   │ │
│  │  任务协调与整合   │  │  Sonnet 4 视觉)  │  │ (Claude  │ │
│  │                  │  │  OCR 文字提取    │  │  3.5)    │ │
│  └──────────────────┘  └──────────────────┘  └──────────┘ │
│                                                             │
└────────────────────────┬────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────┐
│                    AWS Services                             │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐  │
│  │ Bedrock  │  │ Cognito  │  │    S3    │  │   STS    │  │
│  │  Models  │  │   Auth   │  │  Storage │  │  Tokens  │  │
│  │  + KB    │  │   JWT    │  │   CDN    │  │  临时凭证 │  │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘  │
└─────────────────────────────────────────────────────────────┘
```

### 多智能体协作流程

```
用户上传图片 → Frontend S3 直传 → Backend 获取图片 URL
                                          ↓
                                   调用 Agent API
                                          ↓
                              ┌───────────────────┐
                              │  Manager Agent    │
                              │  (任务分解)        │
                              └─────────┬─────────┘
                                        │
                    ┌───────────────────┼───────────────────┐
                    ↓                   ↓                   ↓
            ┌──────────────┐    ┌──────────────┐   ┌──────────────┐
            │ 下载图片      │    │ 文字提取      │   │ 合规审核      │
            │ (S3/HTTP)    │    │ (Claude 4)   │   │ (Claude 3.5) │
            └──────────────┘    └──────────────┘   └──────────────┘
                    │                   │                   │
                    └───────────────────┼───────────────────┘
                                        ↓
                              ┌───────────────────┐
                              │  Manager Agent    │
                              │  (结果整合)        │
                              └─────────┬─────────┘
                                        ↓
                              返回审核结果给 Backend
                                        ↓
                              Frontend 展示审核报告
```

## 🚀 快速开始

### 环境要求

- **Python 3.11+** (Agent 模块)
- **Python 3.9+** (Backend 模块)
- **Node.js 18+** (Frontend 模块)
- **AWS 账号和凭证** (必需)
- **uv** (Python 包管理器，推荐)
- **AWS Bedrock 知识库** (Agent 必需)

### 1. 克隆项目

```bash
git clone https://github.com/sunl/ad-review-demo.git
cd ad-review-demo
```

### 2. 安装依赖管理工具

```bash
# 安装 uv (Python 包管理器)
curl -LsSf https://astral.sh/uv/install.sh | sh

# 安装 Node.js (如果尚未安装)
# macOS: brew install node
# 或访问 https://nodejs.org/
```

### 3. 配置环境变量

每个子项目都需要独立配置环境变量。

#### Agent 配置 (必需)

```bash
cd agent
cp env.template .env
# 编辑 .env 文件
```

**必需配置**：
```bash
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_access_key
AWS_SECRET_ACCESS_KEY=your_secret_key
STRANDS_KNOWLEDGE_BASE_ID=your_kb_id  # 必需！系统启动前必须设置
```

**可选配置**（使用默认值）：
```bash
BEDROCK_VISION_MODEL=us.anthropic.claude-sonnet-4-20250514-v1:0
BEDROCK_TEXT_MODEL=us.anthropic.claude-3-7-sonnet-20250219-v1:0
BEDROCK_KB_MODEL=us.anthropic.claude-3-5-sonnet-20241022-v2:0
```

#### Backend 配置 (必需)

```bash
cd backend
cp .env.example .env
# 编辑 .env 文件
```

**必需配置**：
```bash
# AWS 配置
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_access_key
AWS_SECRET_ACCESS_KEY=your_secret_key

# Cognito 配置
COGNITO_USER_POOL_ID=us-east-1_xxxxxxxxx
COGNITO_CLIENT_ID=your_client_id
COGNITO_CLIENT_SECRET=your_client_secret

# Bedrock Agent 配置
BEDROCK_AGENT_RUNTIME_URL=https://bedrock-agentcore.REGION.amazonaws.com/...
BEDROCK_AGENT_QUALIFIER=DEFAULT
BEDROCK_AGENT_SESSION_ID=your_session_id

# CORS 配置
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:8080
```

#### Frontend 配置

```bash
cd frontend
cp .env.example .env.development
# 编辑 .env.development 文件
```

**必需配置**：
```bash
# 开发环境下留空，使用 Vite 代理
VITE_API_BASE_URL=

# 图片访问域名（必需）
VITE_AWS_IMAGE_DOMAIN=image.wxrsun.top

# API 超时时间（可选）
VITE_API_TIMEOUT=600000
```

**注意**：
- 开发环境下 `VITE_API_BASE_URL` 留空，使用 Vite 代理转发到 `http://localhost:8000`
- 生产环境需要配置实际的 API 地址

### 4. 安装依赖并启动服务

#### 启动 Agent 服务 (端口 8080)

```bash
cd agent

# 安装依赖
uv sync

# 启动服务
uv run uvicorn src.strands_manager_agent:app --host 0.0.0.0 --port 8080

# 验证服务
curl http://localhost:8080/ping
```

#### 启动 Backend 服务 (端口 8000)

```bash
cd backend

# 安装依赖
uv sync

# 使用部署脚本启动（推荐）
./deploy.sh

# 或直接运行
uv run python main.py

# 验证服务
curl http://localhost:8000/health
```

#### 启动 Frontend 服务 (端口 3000)

```bash
cd frontend

# 安装依赖
npm install

# 启动开发服务器
npm run dev

# 浏览器访问
open http://localhost:3000
```

### 5. 访问应用

| 服务 | 地址 | 说明 |
|------|------|------|
| **Frontend** | http://localhost:3000 | 用户界面 |
| **Backend API** | http://localhost:8000 | API 服务 |
| **Backend Docs** | http://localhost:8000/docs | Swagger UI 文档 |
| **Backend ReDoc** | http://localhost:8000/redoc | ReDoc 文档 |
| **Agent API** | http://localhost:8080/invocations | Agent 调用端点 |
| **Agent Health** | http://localhost:8080/ping | Agent 健康检查 |

## 📁 项目结构

```
ad-review-demo/
├── agent/                    # Strands 多智能体审核引擎
│   ├── src/
│   │   ├── strands_manager_agent.py
│   │   ├── strands_text_extraction_agent.py
│   │   └── strands_review_agent.py
│   └── README.md
├── backend/                  # FastAPI 后端服务
│   ├── src/
│   │   ├── routes/          # API 路由
│   │   ├── services/        # 业务逻辑
│   │   └── models/          # 数据模型
│   └── README.md
├── frontend/                 # React 前端应用
│   ├── src/
│   │   ├── components/      # UI 组件
│   │   ├── pages/           # 页面
│   │   ├── services/        # API 服务
│   │   └── stores/          # 状态管理
│   └── README.md
└── README.md                # 本文件
```

## 🔧 核心功能

### Agent 层 (智能审核引擎)

**多智能体协作架构**：
- **Manager Agent** (Claude 3.7 Sonnet) - 任务协调者，负责任务分解和结果整合
- **Text Extraction Agent** (Claude Sonnet 4) - 文字提取专家，使用视觉模型进行 OCR
- **Review Agent** (Claude 3.5 Sonnet) - 合规审核专家，基于知识库分析

**核心能力**：
- ✅ 智能文字提取：支持各种字体、特效文字和复杂背景
- ✅ 合规性审核：基于中国广告法和知识库进行分析
- ✅ 违规检测：识别绝对化用词、夸大宣传、虚假承诺等
- ✅ 修改建议：为每条违规内容提供具体改进建议
- ✅ 多级严格度：支持 low/medium/high 三种审核模式
- ✅ 图片来源：支持 S3 URI 和 HTTP/HTTPS URL

### Backend 层 (API 服务)

**用户管理**：
- 用户注册、登录、退出
- JWT 令牌认证和自动刷新
- 用户资料管理

**广告审核**：
- 调用 Agent 服务进行智能审核
- 支持多种审核严格度配置
- 返回详细的审核结果和建议

**S3 文件上传**：
- STS 临时凭证生成（安全性高）
- 用户隔离（每个用户独立目录）
- 传输加速支持（提升全球上传速度）
- 文件类型和大小限制

**系统监控**：
- 健康检查端点
- 详细状态检查
- 系统指标监控

### Frontend 层 (用户界面)

**现代化 UI**：
- 基于 Ant Design 5 组件库
- 响应式设计，适配各种设备
- 优雅的交互体验

**S3 直接上传**：
- 前端直传到 S3，减少服务器负载
- 使用 STS 临时凭证，安全性高
- 实时上传进度显示
- 支持拖拽上传

**状态管理**：
- Zustand 轻量级状态管理
- 认证状态持久化
- 上传和审核状态管理

**安全认证**：
- JWT 令牌认证
- 自动令牌刷新
- 路由守卫保护
- 会话超时处理

## 📚 详细文档

每个子项目都有详细的文档：

- [Agent 文档](./agent/README.md) - Strands 多智能体实现
- [Backend 文档](./backend/README.md) - API 接口和部署指南
- [Frontend 文档](./frontend/README.md) - 前端开发和部署

## 🐳 Docker 部署

每个服务都提供了 Dockerfile，支持容器化部署。

### 构建镜像

```bash
# 构建 Agent 镜像
cd agent
docker build -t ad-review-agent:latest .

# 构建 Backend 镜像
cd backend
docker build -t ad-review-backend:latest .

# 构建 Frontend 镜像
cd frontend
docker build -t ad-review-frontend:latest .
```

### 运行容器

```bash
# 运行 Agent 容器
docker run -d \
  -p 8080:8080 \
  -e AWS_REGION=us-east-1 \
  -e AWS_ACCESS_KEY_ID=your_key \
  -e AWS_SECRET_ACCESS_KEY=your_secret \
  -e STRANDS_KNOWLEDGE_BASE_ID=your_kb_id \
  --name ad-review-agent \
  ad-review-agent:latest

# 运行 Backend 容器
docker run -d \
  -p 8000:8000 \
  --env-file backend/.env \
  --name ad-review-backend \
  ad-review-backend:latest

# 运行 Frontend 容器
docker run -d \
  -p 3000:80 \
  --name ad-review-frontend \
  ad-review-frontend:latest
```

### 使用 Docker Compose

创建 `docker-compose.yml`：

```yaml
version: '3.8'

services:
  agent:
    build: ./agent
    ports:
      - "8080:8080"
    environment:
      - AWS_REGION=${AWS_REGION}
      - AWS_ACCESS_KEY_ID=${AWS_ACCESS_KEY_ID}
      - AWS_SECRET_ACCESS_KEY=${AWS_SECRET_ACCESS_KEY}
      - STRANDS_KNOWLEDGE_BASE_ID=${STRANDS_KNOWLEDGE_BASE_ID}
    restart: unless-stopped

  backend:
    build: ./backend
    ports:
      - "8000:8000"
    env_file:
      - ./backend/.env
    depends_on:
      - agent
    restart: unless-stopped

  frontend:
    build: ./frontend
    ports:
      - "3000:80"
    depends_on:
      - backend
    restart: unless-stopped
```

启动所有服务：

```bash
docker-compose up -d
```

## 🔐 安全说明

### 环境变量管理

- ✅ 所有敏感信息通过环境变量配置
- ✅ `.env` 文件已被 `.gitignore` 排除
- ✅ 每个模块提供 `.env.example` 作为配置模板
- ⚠️ 切勿将真实凭证提交到 Git 仓库
- ⚠️ 生产环境使用密钥管理服务（如 AWS Secrets Manager）

### AWS 凭证安全

**开发环境**：
- 使用 IAM 用户访问密钥
- 配置最小权限策略
- 定期轮换访问密钥（建议 90 天）

**生产环境**：
- 使用 IAM 角色而非访问密钥
- 启用 MFA 多因素认证
- 使用 AWS Secrets Manager 管理密钥
- 启用 CloudTrail 审计日志

### S3 上传安全

**STS 临时凭证方案**：
- ✅ 临时凭证自动过期（默认 1 小时）
- ✅ 用户隔离，每个用户独立目录
- ✅ 严格的权限控制（只能上传到指定前缀）
- ✅ 文件类型白名单（仅允许图片格式）
- ✅ 文件大小限制（防止滥用）

**S3 桶配置**：
- 启用版本控制
- 配置 CORS 限制访问来源
- 启用服务器端加密
- 配置生命周期策略自动清理

### 认证与授权

**JWT 令牌**：
- 访问令牌短期有效（1 小时）
- 刷新令牌长期有效（30 天）
- 令牌存储在 localStorage（可配置为 httpOnly Cookie）
- 自动令牌刷新机制

**API 安全**：
- 所有敏感接口需要 JWT 认证
- CORS 配置限制访问来源
- 请求速率限制（防止 DDoS）
- 输入验证和清理（防止注入攻击）

### 数据安全

- 传输层使用 HTTPS/TLS 加密
- 存储层使用 S3 服务器端加密
- 敏感数据不记录到日志
- 定期备份重要数据

## 🧪 测试

### Agent 测试

```bash
cd agent

# 快速测试（验证服务和基本功能）
python quick_test.py

# 完整测试（包含多个测试用例）
python test_invocations.py

# 测试 S3 图片下载
python test_s3.py
```

### Backend 测试

```bash
cd backend

# 运行所有测试
uv run pytest

# 运行单元测试
uv run pytest tests/unit/ -v

# 运行集成测试
uv run pytest tests/integration/ -v

# 生成测试覆盖率报告
uv run pytest --cov=src --cov-report=html

# 测试 S3 上传功能
python examples/test_s3_upload.py
python examples/test_simple_s3_upload.py

# 测试异常处理
python examples/exception_handling_demo.py
```

### Frontend 测试

```bash
cd frontend

# 代码检查
npm run lint

# 自动修复代码问题
npm run lint:fix

# 代码格式化
npm run format

# 检查代码格式
npm run format:check

# 构建测试
npm run build

# 构建并分析包大小
npm run build:analyze

# 预览生产构建
npm run preview
```

## 📊 技术栈

### Agent (智能审核引擎)

| 技术 | 版本 | 用途 |
|------|------|------|
| Python | 3.11+ | 运行环境 |
| Strands SDK | 1.7.0+ | 多智能体框架 |
| Strands Tools | 0.2.6+ | 知识库工具 |
| AWS Bedrock | - | AI 模型服务 |
| Claude Sonnet 4 | - | 视觉模型（文字提取） |
| Claude 3.7 Sonnet | - | 文本模型（任务协调） |
| Claude 3.5 Sonnet | - | 分析模型（合规审核） |
| FastAPI | 0.116+ | Web 框架 |
| httpx | 0.28+ | HTTP 客户端 |
| boto3 | 1.34+ | AWS SDK |
| Pillow | 10.0+ | 图片处理 |
| structlog | 23.2+ | 结构化日志 |

### Backend (API 服务)

| 技术 | 版本 | 用途 |
|------|------|------|
| Python | 3.9+ | 运行环境 |
| FastAPI | 0.104+ | Web 框架 |
| Pydantic | 2.5+ | 数据验证 |
| uvicorn | 0.24+ | ASGI 服务器 |
| AWS Cognito | - | 用户认证 |
| AWS S3 | - | 文件存储 |
| AWS STS | - | 临时凭证 |
| boto3 | 1.34+ | AWS SDK |
| PyJWT | 2.8+ | JWT 处理 |
| httpx | 0.25+ | HTTP 客户端 |

### Frontend (用户界面)

| 技术 | 版本 | 用途 |
|------|------|------|
| React | 19.1.1 | UI 框架 |
| TypeScript | 5.8.3 | 类型安全 |
| Vite | 4.5.3 | 构建工具 |
| Ant Design | 5.27.1 | UI 组件库 |
| Zustand | 5.0.8 | 状态管理 |
| React Router | 7.8.1 | 路由管理 |
| Axios | 1.11.0 | HTTP 客户端 |
| AWS SDK S3 | 3.876.0 | S3 文件上传 |

### 开发工具

| 工具 | 用途 |
|------|------|
| uv | Python 包管理器 |
| npm | Node.js 包管理器 |
| Docker | 容器化部署 |
| pytest | Python 测试框架 |
| ESLint | JavaScript 代码检查 |
| Prettier | 代码格式化 |

## 🎯 使用场景

### 适用行业

本系统可应用于多个行业的广告合规审核：

- 🏠 **家用电器** - 电饭煲、洗衣机、空调等产品广告
- 🍔 **食品饮料** - 食品、保健品、饮料广告
- 💊 **医疗保健** - 医疗器械、保健品、药品广告
- 💄 **化妆品** - 护肤品、彩妆、个护产品广告
- 📚 **教育培训** - 培训课程、教育服务广告
- 💰 **金融服务** - 理财产品、保险、贷款广告
- 🏢 **房地产** - 楼盘、租赁、装修广告

### 典型违规检测

系统可以检测以下常见违规类型：

| 违规类型 | 示例 | 建议修改 |
|---------|------|---------|
| 绝对化用词 | "最好"、"第一"、"唯一" | "优质"、"领先"、"专业" |
| 夸大宣传 | "100%有效"、"完全治愈" | "高效"、"显著改善" |
| 虚假承诺 | "保证"、"绝对" | "致力于"、"努力" |
| 贬低竞品 | "不如"、"远超" | 客观描述自身优势 |
| 医疗功效 | "治疗"、"根治" | "辅助"、"改善" |
| 误导性描述 | 夸大数据、虚假对比 | 真实准确的描述 |

### 审核严格度

系统支持三种审核模式，适应不同场景：

- **Low (宽松)** - 仅检测明显违规，适合内部初审
- **Medium (中等)** - 平衡检测，适合日常审核
- **High (严格)** - 严格检测，适合正式发布前审核

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

### 开发流程

1. Fork 本仓库
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 开启 Pull Request

### 代码规范

**Python 代码**：
- 使用 Black 格式化代码
- 使用 isort 排序导入
- 使用 flake8 进行代码检查
- 使用 mypy 进行类型检查
- 编写单元测试和集成测试

**TypeScript/JavaScript 代码**：
- 使用 ESLint 进行代码检查
- 使用 Prettier 格式化代码
- 使用 TypeScript 严格模式
- 组件使用函数式写法 + Hooks
- 文件命名：组件用 PascalCase，工具函数用 camelCase

## 📄 许可证

MIT License

## 📈 性能优化

### Agent 层优化

- **Agent 实例复用** - 避免重复初始化，提升响应速度
- **异步图片下载** - 使用 aiohttp 提高 I/O 效率
- **结构化输出** - JSON 格式便于解析和处理
- **错误处理** - 完善的异常处理机制，提高稳定性

### Backend 层优化

- **异步 I/O** - FastAPI 异步处理提升并发能力
- **连接池** - 复用 HTTP 连接，减少开销
- **缓存策略** - 缓存常用数据，减少 API 调用
- **请求验证** - Pydantic 高效的数据验证

### Frontend 层优化

- **代码分割** - Vite 自动代码分割，按需加载
- **懒加载** - 路由和组件懒加载，减少初始加载时间
- **状态管理** - Zustand 轻量级状态管理，性能优异
- **S3 直传** - 前端直传文件，减少服务器负载
- **CDN 加速** - 图片通过 CloudFront CDN 加速访问

## 🐛 故障排查

### 常见问题

#### Agent 服务问题

**问题**: 知识库 ID 未配置
```
Error: STRANDS_KNOWLEDGE_BASE_ID environment variable is required
```
**解决方案**: 在 `.env` 文件中设置 `STRANDS_KNOWLEDGE_BASE_ID`

**问题**: AWS 凭证错误
```
Unable to locate credentials
```
**解决方案**: 检查 `AWS_ACCESS_KEY_ID` 和 `AWS_SECRET_ACCESS_KEY` 是否正确配置

#### Backend 服务问题

**问题**: Cognito 配置错误
```
Parameter validation failed: Invalid length for parameter UserPoolId
```
**解决方案**: 确保 `COGNITO_USER_POOL_ID` 和 `COGNITO_CLIENT_ID` 已正确配置

**问题**: 端口被占用
```
Error: [Errno 48] Address already in use
```
**解决方案**: 修改 `.env` 中的 `PORT` 配置，或停止占用端口的进程

#### Frontend 服务问题

**问题**: API 请求失败
- 检查后端服务是否运行
- 验证 Vite 代理配置（开发环境）
- 检查环境变量配置（生产环境）

**问题**: S3 上传失败
- 检查后端 STS 服务是否正常
- 验证 S3 桶 CORS 配置
- 查看浏览器控制台错误信息

**问题**: 图片无法显示
- 检查 `VITE_AWS_IMAGE_DOMAIN` 配置
- 验证 CloudFront 分发是否正常
- 检查图片 URL 格式

### 日志查看

```bash
# Agent 日志
cd agent
# 查看控制台输出

# Backend 日志
cd backend
tail -f logs/app.log
curl http://localhost:8000/health

# Frontend 日志
cd frontend
# 查看浏览器控制台
```

## 🔗 相关链接

### 官方文档

- [Strands SDK 文档](https://docs.strands.ai/)
- [AWS Bedrock 文档](https://docs.aws.amazon.com/bedrock/)
- [FastAPI 文档](https://fastapi.tiangolo.com/)
- [React 文档](https://react.dev/)
- [Ant Design 文档](https://ant.design/)

### AWS 服务

- [AWS Cognito](https://docs.aws.amazon.com/cognito/)
- [AWS S3](https://docs.aws.amazon.com/s3/)
- [AWS STS](https://docs.aws.amazon.com/STS/)
- [AWS Bedrock Agent Runtime](https://docs.aws.amazon.com/bedrock/latest/APIReference/API_Operations_Agents_for_Amazon_Bedrock_Runtime.html)

### 法规参考

- [中华人民共和国广告法](http://www.npc.gov.cn/npc/c30834/201809/d6d9b2c8d9f947f6a8b0c8b0c8b0c8b0.shtml)
- [互联网广告管理办法](http://www.gov.cn/zhengce/zhengceku/2021-12/02/content_5655394.htm)

### 相关项目

- [Strands Agents](https://github.com/strands-agents/strands-agents) - Strands SDK 核心库
- [Strands Tools](https://github.com/strands-agents/strands-agents-tools) - Strands 工具集

## 📞 联系方式

如有问题或建议，请通过以下方式联系：

- 提交 [GitHub Issue](https://github.com/sunl/ad-review-demo/issues)
- 发送邮件至项目维护者
- 查看各子模块的详细文档

## 📝 更新日志

### v1.0.0 (2024-01)

**Agent 模块**：
- ✅ 实现多智能体协作架构
- ✅ 集成 Claude Sonnet 4 视觉模型
- ✅ 支持知识库查询和合规审核
- ✅ 支持 S3 和 HTTP 图片下载

**Backend 模块**：
- ✅ 实现用户认证和管理
- ✅ 集成 AWS Cognito
- ✅ 实现 STS 临时凭证服务
- ✅ 提供广告审核 API

**Frontend 模块**：
- ✅ 实现现代化 UI 界面
- ✅ 集成 S3 直传功能
- ✅ 实现状态管理和路由守卫
- ✅ 支持响应式设计

---

**⚠️ 重要提示**: 本系统仅供参考和学习使用，不能替代专业的法律咨询。在正式发布广告前，请务必咨询专业的法律顾问，确保广告内容完全符合相关法律法规。
