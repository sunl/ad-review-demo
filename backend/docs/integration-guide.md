# 集成指南

本文档提供了广告审核后端系统的详细集成指南，帮助开发者快速集成和部署系统。

## 目录

- [系统概述](#系统概述)
- [环境准备](#环境准备)
- [AWS Cognito 配置](#aws-cognito-配置)
- [Agent 服务集成](#agent-服务集成)
- [本地开发环境搭建](#本地开发环境搭建)
- [生产环境部署](#生产环境部署)
- [监控和日志](#监控和日志)
- [故障排除](#故障排除)

## 系统概述

广告审核后端系统是一个基于 FastAPI 的微服务，提供以下核心功能：

- **用户管理**: 基于 AWS Cognito 的用户注册、登录、令牌管理
- **广告审核**: 通过外部 Agent 服务进行广告内容审核
- **认证授权**: JWT 令牌验证和中间件保护
- **API 文档**: 自动生成的 OpenAPI/Swagger 文档

### 系统架构

```mermaid
graph TB
    Client[客户端应用] --> LB[负载均衡器]
    LB --> API[FastAPI 应用]
    API --> Cognito[AWS Cognito User Pool]
    API --> Agent[广告审核 Agent]
    API --> Logs[日志系统]
    
    subgraph "FastAPI 应用"
        Router[路由层]
        Middleware[中间件层]
        Service[服务层]
        Utils[工具层]
    end
    
    Router --> Middleware
    Middleware --> Service
    Service --> Utils
```

## 环境准备

### 系统要求

- **Python**: 3.9 或更高版本
- **uv**: Python 包管理器
- **Docker**: 容器化部署（可选）
- **AWS 账户**: 用于 Cognito 服务

### 依赖安装

#### 1. 安装 uv

```bash
# macOS/Linux
curl -LsSf https://astral.sh/uv/install.sh | sh

# Windows (PowerShell)
powershell -c "irm https://astral.sh/uv/install.ps1 | iex"

# 或使用 pip
pip install uv
```

#### 2. 克隆项目并安装依赖

```bash
# 克隆项目
git clone <repository-url>
cd ad-review-backend

# 安装依赖
uv sync

# 激活虚拟环境
source .venv/bin/activate  # Linux/macOS
# 或
.venv\Scripts\activate     # Windows
```

## AWS Cognito 配置

### 1. 创建 Cognito User Pool

#### 使用 AWS 控制台

1. 登录 AWS 控制台，导航到 Amazon Cognito
2. 点击 "Create user pool"
3. 配置用户池设置：

**Step 1: Configure sign-in experience**
```
- Provider types: Cognito user pool
- Cognito user pool sign-in options: 
  ☑ Username
  ☑ Email
```

**Step 2: Configure security requirements**
```
- Password policy: Custom
  - Minimum length: 8
  - Require numbers: Yes
  - Require special characters: Yes
  - Require uppercase letters: Yes
  - Require lowercase letters: Yes
- Multi-factor authentication: Optional (推荐)
```

**Step 3: Configure sign-up experience**
```
- Self-registration: Enable
- Required attributes:
  ☑ email
- Optional attributes: (根据需要选择)
```

**Step 4: Configure message delivery**
```
- Email provider: Send email with Cognito (开发环境)
- 或配置 SES (生产环境)
```

**Step 5: Integrate your app**
```
- User pool name: ad-review-user-pool
- App client name: ad-review-client
- Client secret: Generate a client secret (推荐)
```

#### 使用 AWS CLI

```bash
# 创建用户池
aws cognito-idp create-user-pool \
  --pool-name "ad-review-user-pool" \
  --policies '{
    "PasswordPolicy": {
      "MinimumLength": 8,
      "RequireUppercase": true,
      "RequireLowercase": true,
      "RequireNumbers": true,
      "RequireSymbols": true
    }
  }' \
  --auto-verified-attributes email \
  --username-attributes email \
  --region us-east-1

# 创建应用客户端
aws cognito-idp create-user-pool-client \
  --user-pool-id <USER_POOL_ID> \
  --client-name "ad-review-client" \
  --generate-secret \
  --explicit-auth-flows ADMIN_NO_SRP_AUTH ALLOW_USER_PASSWORD_AUTH ALLOW_REFRESH_TOKEN_AUTH \
  --region us-east-1
```

### 2. 获取配置信息

创建完成后，记录以下信息：

- **User Pool ID**: `us-east-1_xxxxxxxxx`
- **Client ID**: `xxxxxxxxxxxxxxxxxxxxxxxxxx`
- **Client Secret**: `xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx`
- **Region**: `us-east-1`

### 3. 配置环境变量

将获取的信息添加到 `.env` 文件：

```bash
# AWS Cognito 配置
AWS_REGION=us-east-1
COGNITO_USER_POOL_ID=us-east-1_xxxxxxxxx
COGNITO_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxxxx
COGNITO_CLIENT_SECRET=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

## Agent 服务集成

### Agent 服务要求

广告审核系统需要一个外部 Agent 服务来处理广告内容审核。Agent 服务应该：

1. **接受 HTTP POST 请求**
2. **处理广告内容数据**
3. **返回审核结果**

### Agent 服务 API 规范

#### 请求格式

```http
POST /review
Content-Type: application/json
Authorization: Bearer <access_token>

{
  "content": "广告内容文本",
  "metadata": {
    "user_id": "用户ID",
    "timestamp": "2024-01-15T10:30:00Z"
  }
}
```

#### 响应格式

```json
{
  "approved": true,
  "reason": "广告内容符合平台规范",
  "confidence": 0.95
}
```

### 模拟 Agent 服务

为了开发和测试，可以使用项目中提供的模拟 Agent 服务：

#### 使用 Docker 运行模拟服务

```bash
# 构建并运行模拟 Agent 服务
cd docker/agent-mock
docker build -t agent-mock .
docker run -p 9000:80 agent-mock
```

#### 手动运行模拟服务

```bash
# 使用 Python 简单 HTTP 服务器
cd docker/agent-mock
python -m http.server 9000
```

### 配置 Agent 服务

在 `.env` 文件中配置 Agent 服务：

```bash
# 广告审核 Agent 服务配置
AGENT_SERVICE_URL=http://localhost:9000
AGENT_SERVICE_TIMEOUT=30
AGENT_SERVICE_RETRY_COUNT=3
```

## 本地开发环境搭建

### 1. 环境配置

```bash
# 复制环境变量模板
cp .env.example .env

# 编辑 .env 文件，填入实际配置
vim .env
```

### 2. 启动开发服务器

```bash
# 方法 1: 使用 uv 运行
uv run python main.py

# 方法 2: 使用 uvicorn
uv run uvicorn main:app --reload --host 0.0.0.0 --port 8000

# 方法 3: 使用 Docker
docker-compose -f docker-compose.dev.yml up
```

### 3. 验证服务

```bash
# 检查健康状态
curl http://localhost:8000/health

# 访问 API 文档
open http://localhost:8000/docs
```

### 4. 运行测试

```bash
# 运行所有测试
uv run pytest

# 运行特定测试
uv run pytest tests/unit/
uv run pytest tests/integration/

# 生成覆盖率报告
uv run pytest --cov=src --cov-report=html
```

## 生产环境部署

### 1. Docker 部署

#### 构建镜像

```bash
# 构建生产镜像
docker build -f Dockerfile.prod -t ad-review-backend:latest .

# 或使用构建脚本
./docker/build.sh
```

#### 使用 Docker Compose

```yaml
# docker-compose.prod.yml
version: '3.8'

services:
  ad-review-backend:
    image: ad-review-backend:latest
    ports:
      - "8000:8000"
    environment:
      - ENVIRONMENT=production
      - DEBUG=false
      - HOST=0.0.0.0
      - PORT=8000
    env_file:
      - .env.prod
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:8000/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 40s

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
      - ./ssl:/etc/nginx/ssl
    depends_on:
      - ad-review-backend
    restart: unless-stopped
```

#### 部署命令

```bash
# 部署到生产环境
docker-compose -f docker-compose.prod.yml up -d

# 查看日志
docker-compose -f docker-compose.prod.yml logs -f

# 更新服务
docker-compose -f docker-compose.prod.yml pull
docker-compose -f docker-compose.prod.yml up -d
```

### 2. Kubernetes 部署

#### Deployment 配置

```yaml
# k8s/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: ad-review-backend
  labels:
    app: ad-review-backend
spec:
  replicas: 3
  selector:
    matchLabels:
      app: ad-review-backend
  template:
    metadata:
      labels:
        app: ad-review-backend
    spec:
      containers:
      - name: ad-review-backend
        image: ad-review-backend:latest
        ports:
        - containerPort: 8000
        env:
        - name: ENVIRONMENT
          value: "production"
        - name: DEBUG
          value: "false"
        envFrom:
        - secretRef:
            name: ad-review-secrets
        livenessProbe:
          httpGet:
            path: /health
            port: 8000
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /health
            port: 8000
          initialDelaySeconds: 5
          periodSeconds: 5
        resources:
          requests:
            memory: "256Mi"
            cpu: "250m"
          limits:
            memory: "512Mi"
            cpu: "500m"
```

#### Service 配置

```yaml
# k8s/service.yaml
apiVersion: v1
kind: Service
metadata:
  name: ad-review-backend-service
spec:
  selector:
    app: ad-review-backend
  ports:
    - protocol: TCP
      port: 80
      targetPort: 8000
  type: LoadBalancer
```

#### 部署命令

```bash
# 创建 Secret
kubectl create secret generic ad-review-secrets \
  --from-env-file=.env.prod

# 部署应用
kubectl apply -f k8s/

# 查看状态
kubectl get pods
kubectl get services

# 查看日志
kubectl logs -f deployment/ad-review-backend
```

### 3. 环境变量配置

#### 生产环境 `.env.prod`

```bash
# 应用程序配置
ENVIRONMENT=production
DEBUG=false
HOST=0.0.0.0
PORT=8000

# CORS 配置
ALLOWED_ORIGINS=https://yourdomain.com,https://www.yourdomain.com

# AWS Cognito 配置
AWS_REGION=us-east-1
COGNITO_USER_POOL_ID=us-east-1_xxxxxxxxx
COGNITO_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxxxx
COGNITO_CLIENT_SECRET=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# 广告审核 Agent 服务配置
AGENT_SERVICE_URL=https://agent.yourdomain.com
AGENT_SERVICE_TIMEOUT=30
AGENT_SERVICE_RETRY_COUNT=3

# 日志配置
LOG_LEVEL=INFO
LOG_FORMAT=%(asctime)s - %(name)s - %(levelname)s - %(message)s

# API 配置
API_PREFIX=/api/v1
MAX_REQUEST_SIZE=10485760
REQUEST_TIMEOUT=30
```

## 监控和日志

### 1. 日志配置

系统使用 Python 标准日志库，支持多种日志级别和格式：

```python
# 日志级别
LOG_LEVEL=DEBUG    # 开发环境
LOG_LEVEL=INFO     # 生产环境
LOG_LEVEL=WARNING  # 仅警告和错误
LOG_LEVEL=ERROR    # 仅错误

# 日志格式
LOG_FORMAT=%(asctime)s - %(name)s - %(levelname)s - %(message)s
```

### 2. 健康检查端点

系统提供多个监控端点：

- `GET /health` - 基础健康检查
- `GET /status` - 详细状态信息
- `GET /metrics` - 基础指标信息

### 3. 集成监控系统

#### Prometheus 集成

```python
# 添加 Prometheus 指标
from prometheus_client import Counter, Histogram, generate_latest

# 请求计数器
REQUEST_COUNT = Counter('http_requests_total', 'Total HTTP requests', ['method', 'endpoint'])

# 响应时间直方图
REQUEST_DURATION = Histogram('http_request_duration_seconds', 'HTTP request duration')

@app.middleware("http")
async def prometheus_middleware(request: Request, call_next):
    start_time = time.time()
    response = await call_next(request)
    duration = time.time() - start_time
    
    REQUEST_COUNT.labels(method=request.method, endpoint=request.url.path).inc()
    REQUEST_DURATION.observe(duration)
    
    return response

@app.get("/metrics")
async def metrics():
    return Response(generate_latest(), media_type="text/plain")
```

#### ELK Stack 集成

```yaml
# docker-compose.monitoring.yml
version: '3.8'

services:
  elasticsearch:
    image: docker.elastic.co/elasticsearch/elasticsearch:7.14.0
    environment:
      - discovery.type=single-node
    ports:
      - "9200:9200"

  logstash:
    image: docker.elastic.co/logstash/logstash:7.14.0
    volumes:
      - ./logstash.conf:/usr/share/logstash/pipeline/logstash.conf
    ports:
      - "5000:5000"

  kibana:
    image: docker.elastic.co/kibana/kibana:7.14.0
    ports:
      - "5601:5601"
    environment:
      - ELASTICSEARCH_HOSTS=http://elasticsearch:9200
```

## 故障排除

### 常见问题

#### 1. Cognito 连接问题

**问题**: 无法连接到 AWS Cognito

**解决方案**:
```bash
# 检查 AWS 凭据
aws sts get-caller-identity

# 检查网络连接
curl -I https://cognito-idp.us-east-1.amazonaws.com

# 验证配置
python -c "
import boto3
client = boto3.client('cognito-idp', region_name='us-east-1')
print(client.describe_user_pool(UserPoolId='your-pool-id'))
"
```

#### 2. Agent 服务连接问题

**问题**: 无法连接到 Agent 服务

**解决方案**:
```bash
# 检查服务可用性
curl -I http://localhost:9000/health

# 检查网络连接
telnet localhost 9000

# 查看服务日志
docker logs agent-service
```

#### 3. 令牌验证失败

**问题**: JWT 令牌验证失败

**解决方案**:
```bash
# 检查令牌格式
echo "your-token" | base64 -d

# 验证 Cognito 配置
curl -s https://cognito-idp.us-east-1.amazonaws.com/your-pool-id/.well-known/jwks.json

# 检查系统时间
date
```

#### 4. 性能问题

**问题**: 响应时间过长

**解决方案**:
```bash
# 检查系统资源
top
free -h
df -h

# 分析日志
grep "slow" /var/log/app.log

# 性能分析
uv run python -m cProfile main.py
```

### 调试模式

启用调试模式获取更详细的错误信息：

```bash
# 设置调试环境变量
export DEBUG=true
export LOG_LEVEL=DEBUG

# 运行应用
uv run python main.py
```

### 日志分析

```bash
# 查看错误日志
grep "ERROR" /var/log/app.log

# 分析访问模式
awk '{print $1}' /var/log/access.log | sort | uniq -c | sort -nr

# 监控实时日志
tail -f /var/log/app.log
```

## 安全最佳实践

### 1. 环境变量安全

- 使用 `.env` 文件管理敏感配置
- 生产环境使用 Kubernetes Secrets 或 AWS Secrets Manager
- 定期轮换 API 密钥和令牌

### 2. 网络安全

- 使用 HTTPS 加密传输
- 配置适当的 CORS 策略
- 实施 API 速率限制

### 3. 认证安全

- 使用强密码策略
- 启用多因素认证 (MFA)
- 定期审查用户权限

### 4. 监控和审计

- 记录所有 API 访问
- 监控异常访问模式
- 设置安全告警

## 性能优化

### 1. 应用层优化

- 使用异步处理
- 实施连接池
- 优化数据库查询

### 2. 基础设施优化

- 使用负载均衡器
- 配置 CDN
- 实施缓存策略

### 3. 监控和调优

- 设置性能指标监控
- 定期进行性能测试
- 根据监控数据调优配置

## 支持和维护

### 文档更新

- 定期更新 API 文档
- 维护集成指南
- 记录配置变更

### 版本管理

- 使用语义化版本控制
- 维护变更日志
- 提供迁移指南

### 社区支持

- 提供问题反馈渠道
- 维护 FAQ 文档
- 定期发布更新