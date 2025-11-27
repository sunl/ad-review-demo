# 广告审核后端系统

基于 Python FastAPI 的广告审核后端服务，提供用户管理、广告审核和 S3 文件上传功能。

## 功能特性

### 用户管理模块
- 用户注册 - 创建新用户账户
- 用户登录 - 身份验证并获取访问令牌
- 刷新令牌 - 使用刷新令牌获取新的访问令牌
- 用户退出 - 撤销访问令牌
- 用户资料 - 获取当前用户信息

### 广告审核模块
- 广告审核 - 调用 AWS Bedrock Agent 进行智能广告内容审核
- 支持多种审核严格度（宽松、中等、严格）
- 返回详细的审核结果和建议

### S3 文件上传模块
- 临时凭证生成 - 为前端提供安全的 S3 上传临时凭证
- 用户隔离 - 每个用户拥有独立的上传目录
- 传输加速 - 支持 S3 传输加速终端节点，提升全球上传速度
- 上传策略 - 文件类型和大小限制

## 技术栈

- **Web 框架**: FastAPI 0.104+
- **认证服务**: AWS Cognito User Pool
- **存储服务**: AWS S3 + STS 临时凭证
- **AI 服务**: AWS Bedrock Agent Runtime
- **HTTP 客户端**: httpx
- **依赖管理**: uv
- **容器化**: Docker
- **测试框架**: pytest

## 项目结构

```
ad-review-backend/
├── .kiro/                     # Kiro AI助手配置
│   └── steering/             # 引导规则文档
├── src/                      # 源代码目录
│   ├── config/               # 配置文件
│   │   └── settings.py       # 应用配置和环境变量
│   ├── middleware/           # 中间件
│   │   ├── auth.py           # 认证中间件
│   │   └── exception_handlers.py  # 异常处理器
│   ├── models/               # 数据模型
│   │   ├── ad.py             # 广告审核模型
│   │   ├── common.py         # 通用模型
│   │   ├── s3.py             # S3 上传模型
│   │   └── user.py           # 用户模型
│   ├── routes/               # 路由定义
│   │   ├── ads.py            # 广告审核路由
│   │   ├── auth.py           # 认证路由
│   │   └── s3.py             # S3 上传路由
│   ├── services/             # 业务逻辑层
│   │   ├── ad_review_service.py    # 广告审核服务
│   │   ├── cognito_client.py       # Cognito 客户端
│   │   ├── simple_s3_service.py    # 简化 S3 服务
│   │   ├── sts_service.py          # STS 服务
│   │   └── user_service.py         # 用户服务
│   └── utils/                # 工具函数
│       └── exceptions.py     # 自定义异常
├── tests/                    # 测试文件
│   ├── unit/                 # 单元测试
│   └── integration/          # 集成测试
├── docs/                     # 项目文档
│   ├── api-usage-examples.md       # API 使用示例
│   ├── deployment-guide.md         # 部署指南
│   ├── integration-guide.md        # 集成指南
│   ├── S3_UPLOAD_GUIDE.md          # S3 上传指南
│   ├── SIMPLE_S3_GUIDE.md          # 简化 S3 指南
│   ├── S3_DEFAULT_PREFIX_GUIDE.md  # S3 前缀配置指南
│   ├── STS_COMPARISON.md           # STS 方案对比
│   └── openapi.json                # OpenAPI 规范
├── examples/                 # 示例代码
│   ├── exception_handling_demo.py  # 异常处理示例
│   ├── test_s3_upload.py           # S3 上传测试
│   └── test_simple_s3_upload.py    # 简化 S3 上传测试
├── main.py                   # 应用程序入口
├── pyproject.toml            # 项目配置和依赖
├── requirements.txt          # 依赖列表
├── uv.lock                   # uv 锁文件
├── deploy.sh                 # 部署脚本
├── clear_cache.sh            # 清理缓存脚本
├── .env.example              # 环境变量示例
├── .gitignore                # Git 忽略文件
└── README.md                 # 项目说明
```

## 快速开始

### 环境要求

- Python 3.9+
- uv (Python 包管理器)

### 安装依赖

```bash
# 安装 uv (如果尚未安装)
curl -LsSf https://astral.sh/uv/install.sh | sh

# 安装项目依赖
uv sync
```

### 配置环境变量

```bash
# 复制环境变量示例文件
cp .env.example .env

# 编辑 .env 文件，填入实际的配置值
```

必需的环境变量：

```bash
# 应用程序配置
ENVIRONMENT=development
DEBUG=true
HOST=0.0.0.0
PORT=8000

# AWS Cognito 配置（必需）
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_access_key_here
AWS_SECRET_ACCESS_KEY=your_secret_key_here
COGNITO_USER_POOL_ID=us-east-1_xxxxxxxxx
COGNITO_CLIENT_ID=your_client_id_here
COGNITO_CLIENT_SECRET=your_client_secret_here

# AWS Bedrock Agent 配置（必需）
BEDROCK_AGENT_RUNTIME_URL=https://bedrock-agentcore.REGION.amazonaws.com/...
BEDROCK_AGENT_QUALIFIER=DEFAULT
BEDROCK_AGENT_SESSION_ID=your_session_id_here

# CORS 配置
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:8080

# API 配置
API_PREFIX=/api/v1
```

### 启动开发服务器

```bash
# 方式 1: 使用部署脚本（推荐）
./deploy.sh

# 方式 2: 使用 uv 运行
uv run python main.py

# 方式 3: 使用 uvicorn 直接运行
uv run uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

### 访问 API 文档

启动服务后，可以通过以下地址访问：

- **根路径**: http://localhost:8000/ - 服务健康状态
- **健康检查**: http://localhost:8000/health - 详细健康信息
- **系统状态**: http://localhost:8000/status - 系统配置和依赖状态
- **Swagger UI**: http://localhost:8000/docs - 交互式 API 文档
- **ReDoc**: http://localhost:8000/redoc - 美观的 API 文档

## 开发指南

### 运行测试

```bash
# 运行所有测试
uv run pytest

# 运行单元测试
uv run pytest tests/unit/ -v

# 运行集成测试
uv run pytest tests/integration/ -v

# 生成测试覆盖率报告
uv run pytest --cov=src --cov-report=html

# 运行示例脚本
python examples/test_s3_upload.py
python examples/test_simple_s3_upload.py
```

### 代码格式化

```bash
# 格式化代码
uv run black src/ tests/

# 排序导入
uv run isort src/ tests/

# 代码检查
uv run flake8 src/ tests/

# 类型检查
uv run mypy src/
```

### 清理缓存

```bash
# 清理 Python 缓存文件
./clear_cache.sh
```

## 部署

### 本地部署

```bash
# 使用部署脚本（推荐）
./deploy.sh

# 脚本会自动：
# 1. 检查环境变量配置
# 2. 安装依赖
# 3. 启动服务
```

### Docker 部署

```bash
# 构建镜像
docker build -t ad-review-backend .

# 运行容器
docker run -p 8000:8000 --env-file .env ad-review-backend

# 使用 docker-compose
docker-compose up -d
```

### 生产环境部署

详细的生产环境部署指南请参考 [部署文档](docs/deployment-guide.md)。

## 故障排查

### 常见问题

1. **Cognito 配置错误**
   ```
   Parameter validation failed: Invalid length for parameter UserPoolId
   ```
   解决方案：确保 `.env` 文件中的 `COGNITO_USER_POOL_ID` 和 `COGNITO_CLIENT_ID` 已正确配置。

2. **端口被占用**
   ```
   Error: [Errno 48] Address already in use
   ```
   解决方案：修改 `.env` 中的 `PORT` 配置，或停止占用端口的进程。

3. **AWS 凭证错误**
   ```
   Unable to locate credentials
   ```
   解决方案：检查 `AWS_ACCESS_KEY_ID` 和 `AWS_SECRET_ACCESS_KEY` 是否正确配置。

### 日志查看

```bash
# 查看应用日志
tail -f logs/app.log

# 查看健康状态
curl http://localhost:8000/health

# 查看详细状态
curl http://localhost:8000/status
```

## API 端点

所有 API 端点都使用 `/api/v1` 前缀。

### 认证相关 (`/api/v1/auth`)

| 方法 | 端点 | 描述 | 认证 |
|------|------|------|------|
| POST | `/auth/register` | 用户注册 | ❌ |
| POST | `/auth/login` | 用户登录 | ❌ |
| POST | `/auth/refresh` | 刷新令牌 | ❌ |
| POST | `/auth/logout` | 用户退出 | ✅ |
| GET | `/auth/profile` | 获取用户资料 | ✅ |

### 广告审核 (`/api/v1/ads`)

| 方法 | 端点 | 描述 | 认证 |
|------|------|------|------|
| POST | `/ads/review` | 提交广告进行审核 | ✅ |

### S3 文件上传 (`/api/v1/s3`)

| 方法 | 端点 | 描述 | 认证 |
|------|------|------|------|
| POST | `/s3/upload-token` | 获取 S3 上传临时凭证 | ✅ |
| GET | `/s3/upload-policy` | 获取上传策略信息 | ✅ |

### 系统监控

| 方法 | 端点 | 描述 | 认证 |
|------|------|------|------|
| GET | `/` | 根路径健康检查 | ❌ |
| GET | `/health` | 健康检查 | ❌ |
| GET | `/status` | 详细状态检查 | ❌ |
| GET | `/metrics` | 系统指标 | ❌ |

## 使用示例

### 用户注册和登录

```bash
# 注册新用户
curl -X POST http://localhost:8000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "testuser",
    "email": "test@example.com",
    "password": "SecurePass123!"
  }'

# 用户登录
curl -X POST http://localhost:8000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "username": "testuser",
    "password": "SecurePass123!"
  }'
```

### 广告审核

```bash
# 提交广告审核
curl -X POST http://localhost:8000/api/v1/ads/review \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "image": "s3://your-bucket-name/ad-images/1.jpeg",
    "category": "电饭煲",
    "strictness": "medium"
  }'
```

### S3 文件上传

```bash
# 获取上传临时凭证
curl -X POST http://localhost:8000/api/v1/s3/upload-token \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "object_prefix": "ad-images/",
    "duration_seconds": 3600
  }'
```

## 文档

### API 文档

- **Swagger UI**: http://localhost:8000/docs - 交互式 API 文档
- **ReDoc**: http://localhost:8000/redoc - 美观的 API 文档展示
- **OpenAPI JSON**: http://localhost:8000/openapi.json - OpenAPI 规范文件

### 详细文档

#### 集成指南
- [API 使用示例](docs/api-usage-examples.md) - 完整的 API 使用示例和客户端代码
- [集成指南](docs/integration-guide.md) - 系统集成和配置指南
- [部署指南](docs/deployment-guide.md) - 完整的部署和运维指南

#### S3 上传文档
- [S3 上传指南](docs/S3_UPLOAD_GUIDE.md) - 详细的 S3 上传功能说明
- [简化 S3 指南](docs/SIMPLE_S3_GUIDE.md) - 简化版 S3 上传实现
- [S3 前缀配置](docs/S3_DEFAULT_PREFIX_GUIDE.md) - 默认前缀配置说明
- [STS 方案对比](docs/STS_COMPARISON.md) - AssumeRole vs GetSessionToken 对比

#### 其他文档
- [OpenAPI 验证报告](docs/openapi-verification-report.md) - API 文档验证结果

## 架构说明

### 技术架构

```
┌─────────────┐
│   前端应用   │
└──────┬──────┘
       │ HTTP/HTTPS
       ▼
┌─────────────────────────────────────┐
│      FastAPI 应用服务器              │
│  ┌──────────────────────────────┐  │
│  │  认证中间件 (JWT验证)         │  │
│  └──────────────────────────────┘  │
│  ┌──────────────────────────────┐  │
│  │  路由层                       │  │
│  │  - /auth  - /ads  - /s3      │  │
│  └──────────────────────────────┘  │
│  ┌──────────────────────────────┐  │
│  │  服务层                       │  │
│  │  - UserService               │  │
│  │  - AdReviewService           │  │
│  │  - SimpleS3Service           │  │
│  └──────────────────────────────┘  │
└───────────┬─────────────────────────┘
            │
    ┌───────┴────────┐
    ▼                ▼
┌─────────┐    ┌──────────────┐
│  AWS    │    │  AWS Bedrock │
│ Cognito │    │    Agent     │
└─────────┘    └──────────────┘
    │
    ▼
┌─────────┐
│  AWS S3 │
└─────────┘
```

### 核心组件

- **认证层**: AWS Cognito User Pool 提供用户认证和授权
- **业务层**: FastAPI 处理业务逻辑和数据验证
- **AI 层**: AWS Bedrock Agent 提供智能广告审核
- **存储层**: AWS S3 提供文件存储，STS 提供临时访问凭证

## 贡献指南

欢迎贡献代码！请遵循以下步骤：

1. Fork 本仓库
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 开启 Pull Request

## 许可证

MIT License