# 部署和运维文档

本文档提供了广告审核后端系统的详细部署和运维指南，涵盖从开发环境到生产环境的完整部署流程。

## 目录

- [部署概述](#部署概述)
- [环境要求](#环境要求)
- [本地开发部署](#本地开发部署)
- [Docker 容器化部署](#docker-容器化部署)
- [云平台部署](#云平台部署)
- [监控和日志](#监控和日志)
- [备份和恢复](#备份和恢复)
- [安全配置](#安全配置)
- [性能调优](#性能调优)
- [故障排除](#故障排除)
- [维护操作](#维护操作)

## 部署概述

### 系统架构

```mermaid
graph TB
    Internet[互联网] --> LB[负载均衡器]
    LB --> API1[API 实例 1]
    LB --> API2[API 实例 2]
    LB --> API3[API 实例 N]
    
    API1 --> Cognito[AWS Cognito]
    API2 --> Cognito
    API3 --> Cognito
    
    API1 --> Agent[Agent 服务]
    API2 --> Agent
    API3 --> Agent
    
    API1 --> Logs[日志系统]
    API2 --> Logs
    API3 --> Logs
    
    Logs --> ELK[ELK Stack]
    API1 --> Metrics[指标收集]
    Metrics --> Prometheus[Prometheus]
    Prometheus --> Grafana[Grafana]
```

### 部署策略

- **蓝绿部署**: 零停机时间部署
- **滚动更新**: 逐步替换实例
- **金丝雀发布**: 小流量验证新版本

## 环境要求

### 最小系统要求

| 组件 | 开发环境 | 生产环境 |
|------|----------|----------|
| CPU | 2 核 | 4 核 |
| 内存 | 4GB | 8GB |
| 存储 | 20GB | 100GB |
| 网络 | 100Mbps | 1Gbps |

### 软件依赖

- **Python**: 3.9+
- **uv**: 最新版本
- **Docker**: 20.10+
- **Docker Compose**: 2.0+
- **Kubernetes**: 1.20+ (可选)

### 外部服务

- **AWS Cognito**: 用户认证服务
- **Agent 服务**: 广告审核服务
- **监控系统**: Prometheus/Grafana (可选)
- **日志系统**: ELK Stack (可选)

## 本地开发部署

### 1. 环境准备

```bash
# 克隆项目
git clone <repository-url>
cd ad-review-backend

# 安装 uv (如果未安装)
curl -LsSf https://astral.sh/uv/install.sh | sh

# 安装项目依赖
uv sync
```

### 2. 配置环境变量

```bash
# 复制环境变量模板
cp .env.example .env

# 编辑配置文件
vim .env
```

**开发环境配置示例**:

```bash
# 应用程序配置
ENVIRONMENT=development
DEBUG=true
HOST=0.0.0.0
PORT=8000

# CORS 配置
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:8080

# AWS Cognito 配置 (开发环境)
AWS_REGION=us-east-1
COGNITO_USER_POOL_ID=us-east-1_dev123456
COGNITO_CLIENT_ID=dev_client_id
COGNITO_CLIENT_SECRET=dev_client_secret

# Agent 服务配置 (使用模拟服务)
AGENT_SERVICE_URL=http://localhost:9000
AGENT_SERVICE_TIMEOUT=30
AGENT_SERVICE_RETRY_COUNT=3

# 日志配置
LOG_LEVEL=DEBUG
LOG_FORMAT=%(asctime)s - %(name)s - %(levelname)s - %(filename)s:%(lineno)d - %(message)s
```

### 3. 启动开发服务器

```bash
# 方法 1: 直接运行
uv run python main.py

# 方法 2: 使用 uvicorn
uv run uvicorn main:app --reload --host 0.0.0.0 --port 8000

# 方法 3: 使用开发脚本
./scripts/dev-start.sh
```

### 4. 验证部署

```bash
# 健康检查
curl http://localhost:8000/health

# API 文档
open http://localhost:8000/docs

# 运行测试
uv run pytest
```

## Docker 容器化部署

### 1. 构建 Docker 镜像

#### 开发镜像

```bash
# 构建开发镜像
docker build -t ad-review-backend:dev .

# 运行开发容器
docker run -p 8000:8000 --env-file .env ad-review-backend:dev
```

#### 生产镜像

```bash
# 构建生产镜像
docker build -f Dockerfile.prod -t ad-review-backend:latest .

# 或使用构建脚本
./docker/build.sh
```

### 2. Docker Compose 部署

#### 开发环境

```yaml
# docker-compose.dev.yml
version: '3.8'

services:
  ad-review-backend:
    build: .
    ports:
      - "8000:8000"
    volumes:
      - .:/app
      - /app/.venv
    environment:
      - ENVIRONMENT=development
      - DEBUG=true
    env_file:
      - .env
    command: uvicorn main:app --reload --host 0.0.0.0 --port 8000

  agent-mock:
    build: ./docker/agent-mock
    ports:
      - "9000:80"
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost/health"]
      interval: 30s
      timeout: 10s
      retries: 3
```

```bash
# 启动开发环境
docker-compose -f docker-compose.dev.yml up -d

# 查看日志
docker-compose -f docker-compose.dev.yml logs -f
```

#### 生产环境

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
    env_file:
      - .env.prod
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:8000/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 40s
    deploy:
      replicas: 3
      resources:
        limits:
          cpus: '0.5'
          memory: 512M
        reservations:
          cpus: '0.25'
          memory: 256M

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./nginx/ssl:/etc/nginx/ssl:ro
    depends_on:
      - ad-review-backend
    restart: unless-stopped

  prometheus:
    image: prom/prometheus:latest
    ports:
      - "9090:9090"
    volumes:
      - ./monitoring/prometheus.yml:/etc/prometheus/prometheus.yml:ro
    command:
      - '--config.file=/etc/prometheus/prometheus.yml'
      - '--storage.tsdb.path=/prometheus'
      - '--web.console.libraries=/etc/prometheus/console_libraries'
      - '--web.console.templates=/etc/prometheus/consoles'

  grafana:
    image: grafana/grafana:latest
    ports:
      - "3000:3000"
    environment:
      - GF_SECURITY_ADMIN_PASSWORD=admin
    volumes:
      - grafana-storage:/var/lib/grafana
      - ./monitoring/grafana/dashboards:/etc/grafana/provisioning/dashboards:ro
      - ./monitoring/grafana/datasources:/etc/grafana/provisioning/datasources:ro

volumes:
  grafana-storage:
```

```bash
# 部署生产环境
docker-compose -f docker-compose.prod.yml up -d

# 扩展服务实例
docker-compose -f docker-compose.prod.yml up -d --scale ad-review-backend=5
```

### 3. Nginx 配置

```nginx
# nginx/nginx.conf
upstream ad_review_backend {
    least_conn;
    server ad-review-backend:8000 max_fails=3 fail_timeout=30s;
}

server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;
    
    # 重定向到 HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name yourdomain.com www.yourdomain.com;

    # SSL 配置
    ssl_certificate /etc/nginx/ssl/cert.pem;
    ssl_certificate_key /etc/nginx/ssl/key.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512:ECDHE-RSA-AES256-GCM-SHA384:DHE-RSA-AES256-GCM-SHA384;
    ssl_prefer_server_ciphers off;

    # 安全头
    add_header X-Frame-Options DENY;
    add_header X-Content-Type-Options nosniff;
    add_header X-XSS-Protection "1; mode=block";
    add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload";

    # 限制请求大小
    client_max_body_size 10M;

    # 代理配置
    location / {
        proxy_pass http://ad_review_backend;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        
        # 超时配置
        proxy_connect_timeout 30s;
        proxy_send_timeout 30s;
        proxy_read_timeout 30s;
    }

    # 健康检查
    location /health {
        proxy_pass http://ad_review_backend/health;
        access_log off;
    }

    # 静态文件缓存
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

## 云平台部署

### 1. AWS ECS 部署

#### 任务定义

```json
{
  "family": "ad-review-backend",
  "networkMode": "awsvpc",
  "requiresCompatibilities": ["FARGATE"],
  "cpu": "512",
  "memory": "1024",
  "executionRoleArn": "arn:aws:iam::account:role/ecsTaskExecutionRole",
  "taskRoleArn": "arn:aws:iam::account:role/ecsTaskRole",
  "containerDefinitions": [
    {
      "name": "ad-review-backend",
      "image": "your-account.dkr.ecr.region.amazonaws.com/ad-review-backend:latest",
      "portMappings": [
        {
          "containerPort": 8000,
          "protocol": "tcp"
        }
      ],
      "environment": [
        {
          "name": "ENVIRONMENT",
          "value": "production"
        },
        {
          "name": "DEBUG",
          "value": "false"
        }
      ],
      "secrets": [
        {
          "name": "COGNITO_USER_POOL_ID",
          "valueFrom": "arn:aws:secretsmanager:region:account:secret:ad-review/cognito:user_pool_id::"
        }
      ],
      "logConfiguration": {
        "logDriver": "awslogs",
        "options": {
          "awslogs-group": "/ecs/ad-review-backend",
          "awslogs-region": "us-east-1",
          "awslogs-stream-prefix": "ecs"
        }
      },
      "healthCheck": {
        "command": ["CMD-SHELL", "curl -f http://localhost:8000/health || exit 1"],
        "interval": 30,
        "timeout": 5,
        "retries": 3,
        "startPeriod": 60
      }
    }
  ]
}
```

#### 服务配置

```json
{
  "serviceName": "ad-review-backend-service",
  "cluster": "ad-review-cluster",
  "taskDefinition": "ad-review-backend:1",
  "desiredCount": 3,
  "launchType": "FARGATE",
  "networkConfiguration": {
    "awsvpcConfiguration": {
      "subnets": ["subnet-12345", "subnet-67890"],
      "securityGroups": ["sg-12345"],
      "assignPublicIp": "ENABLED"
    }
  },
  "loadBalancers": [
    {
      "targetGroupArn": "arn:aws:elasticloadbalancing:region:account:targetgroup/ad-review-tg/1234567890123456",
      "containerName": "ad-review-backend",
      "containerPort": 8000
    }
  ],
  "deploymentConfiguration": {
    "maximumPercent": 200,
    "minimumHealthyPercent": 50,
    "deploymentCircuitBreaker": {
      "enable": true,
      "rollback": true
    }
  }
}
```

### 2. Kubernetes 部署

#### Namespace

```yaml
# k8s/namespace.yaml
apiVersion: v1
kind: Namespace
metadata:
  name: ad-review
  labels:
    name: ad-review
```

#### ConfigMap

```yaml
# k8s/configmap.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: ad-review-config
  namespace: ad-review
data:
  ENVIRONMENT: "production"
  DEBUG: "false"
  HOST: "0.0.0.0"
  PORT: "8000"
  LOG_LEVEL: "INFO"
  AWS_REGION: "us-east-1"
```

#### Secret

```yaml
# k8s/secret.yaml
apiVersion: v1
kind: Secret
metadata:
  name: ad-review-secrets
  namespace: ad-review
type: Opaque
data:
  COGNITO_USER_POOL_ID: <base64-encoded-value>
  COGNITO_CLIENT_ID: <base64-encoded-value>
  COGNITO_CLIENT_SECRET: <base64-encoded-value>
  AGENT_SERVICE_URL: <base64-encoded-value>
```

#### Deployment

```yaml
# k8s/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: ad-review-backend
  namespace: ad-review
  labels:
    app: ad-review-backend
spec:
  replicas: 3
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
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
          name: http
        envFrom:
        - configMapRef:
            name: ad-review-config
        - secretRef:
            name: ad-review-secrets
        livenessProbe:
          httpGet:
            path: /health
            port: 8000
          initialDelaySeconds: 30
          periodSeconds: 10
          timeoutSeconds: 5
          failureThreshold: 3
        readinessProbe:
          httpGet:
            path: /health
            port: 8000
          initialDelaySeconds: 5
          periodSeconds: 5
          timeoutSeconds: 3
          failureThreshold: 3
        resources:
          requests:
            memory: "256Mi"
            cpu: "250m"
          limits:
            memory: "512Mi"
            cpu: "500m"
        securityContext:
          runAsNonRoot: true
          runAsUser: 1000
          allowPrivilegeEscalation: false
          readOnlyRootFilesystem: true
```

#### Service

```yaml
# k8s/service.yaml
apiVersion: v1
kind: Service
metadata:
  name: ad-review-backend-service
  namespace: ad-review
  labels:
    app: ad-review-backend
spec:
  type: ClusterIP
  ports:
  - port: 80
    targetPort: 8000
    protocol: TCP
    name: http
  selector:
    app: ad-review-backend
```

#### Ingress

```yaml
# k8s/ingress.yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: ad-review-backend-ingress
  namespace: ad-review
  annotations:
    kubernetes.io/ingress.class: nginx
    cert-manager.io/cluster-issuer: letsencrypt-prod
    nginx.ingress.kubernetes.io/rate-limit: "100"
    nginx.ingress.kubernetes.io/rate-limit-window: "1m"
spec:
  tls:
  - hosts:
    - api.yourdomain.com
    secretName: ad-review-tls
  rules:
  - host: api.yourdomain.com
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: ad-review-backend-service
            port:
              number: 80
```

#### HPA (水平自动扩展)

```yaml
# k8s/hpa.yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: ad-review-backend-hpa
  namespace: ad-review
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: ad-review-backend
  minReplicas: 3
  maxReplicas: 10
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 70
  - type: Resource
    resource:
      name: memory
      target:
        type: Utilization
        averageUtilization: 80
```

#### 部署命令

```bash
# 创建命名空间
kubectl apply -f k8s/namespace.yaml

# 创建配置和密钥
kubectl apply -f k8s/configmap.yaml
kubectl apply -f k8s/secret.yaml

# 部署应用
kubectl apply -f k8s/deployment.yaml
kubectl apply -f k8s/service.yaml
kubectl apply -f k8s/ingress.yaml
kubectl apply -f k8s/hpa.yaml

# 验证部署
kubectl get pods -n ad-review
kubectl get services -n ad-review
kubectl get ingress -n ad-review

# 查看日志
kubectl logs -f deployment/ad-review-backend -n ad-review
```

## 监控和日志

### 1. Prometheus 监控配置

```yaml
# monitoring/prometheus.yml
global:
  scrape_interval: 15s
  evaluation_interval: 15s

rule_files:
  - "alert_rules.yml"

scrape_configs:
  - job_name: 'ad-review-backend'
    static_configs:
      - targets: ['ad-review-backend:8000']
    metrics_path: '/metrics'
    scrape_interval: 30s

alerting:
  alertmanagers:
    - static_configs:
        - targets:
          - alertmanager:9093
```

### 2. Grafana 仪表板

```json
{
  "dashboard": {
    "title": "Ad Review Backend Metrics",
    "panels": [
      {
        "title": "Request Rate",
        "type": "graph",
        "targets": [
          {
            "expr": "rate(http_requests_total[5m])",
            "legendFormat": "{{method}} {{endpoint}}"
          }
        ]
      },
      {
        "title": "Response Time",
        "type": "graph",
        "targets": [
          {
            "expr": "histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m]))",
            "legendFormat": "95th percentile"
          }
        ]
      },
      {
        "title": "Error Rate",
        "type": "graph",
        "targets": [
          {
            "expr": "rate(http_requests_total{status=~\"5..\"}[5m])",
            "legendFormat": "5xx errors"
          }
        ]
      }
    ]
  }
}
```

### 3. 日志聚合

#### ELK Stack 配置

```yaml
# docker-compose.logging.yml
version: '3.8'

services:
  elasticsearch:
    image: docker.elastic.co/elasticsearch/elasticsearch:7.14.0
    environment:
      - discovery.type=single-node
      - "ES_JAVA_OPTS=-Xms512m -Xmx512m"
    volumes:
      - elasticsearch-data:/usr/share/elasticsearch/data
    ports:
      - "9200:9200"

  logstash:
    image: docker.elastic.co/logstash/logstash:7.14.0
    volumes:
      - ./logstash/pipeline:/usr/share/logstash/pipeline:ro
      - ./logstash/config:/usr/share/logstash/config:ro
    ports:
      - "5000:5000"
      - "9600:9600"
    depends_on:
      - elasticsearch

  kibana:
    image: docker.elastic.co/kibana/kibana:7.14.0
    ports:
      - "5601:5601"
    environment:
      - ELASTICSEARCH_HOSTS=http://elasticsearch:9200
    depends_on:
      - elasticsearch

volumes:
  elasticsearch-data:
```

#### Logstash 配置

```ruby
# logstash/pipeline/logstash.conf
input {
  beats {
    port => 5044
  }
  tcp {
    port => 5000
    codec => json_lines
  }
}

filter {
  if [fields][service] == "ad-review-backend" {
    grok {
      match => { "message" => "%{TIMESTAMP_ISO8601:timestamp} - %{DATA:logger} - %{LOGLEVEL:level} - %{GREEDYDATA:message}" }
    }
    
    date {
      match => [ "timestamp", "yyyy-MM-dd HH:mm:ss,SSS" ]
    }
    
    if [level] == "ERROR" {
      mutate {
        add_tag => [ "error" ]
      }
    }
  }
}

output {
  elasticsearch {
    hosts => ["elasticsearch:9200"]
    index => "ad-review-backend-%{+YYYY.MM.dd}"
  }
  
  if "error" in [tags] {
    email {
      to => "admin@yourdomain.com"
      subject => "Ad Review Backend Error"
      body => "Error occurred: %{message}"
    }
  }
}
```

## 备份和恢复

### 1. 配置备份

```bash
#!/bin/bash
# scripts/backup-config.sh

BACKUP_DIR="/backup/config/$(date +%Y%m%d_%H%M%S)"
mkdir -p $BACKUP_DIR

# 备份环境配置
cp .env.prod $BACKUP_DIR/
cp docker-compose.prod.yml $BACKUP_DIR/

# 备份 Kubernetes 配置
kubectl get all -n ad-review -o yaml > $BACKUP_DIR/k8s-resources.yaml
kubectl get secrets -n ad-review -o yaml > $BACKUP_DIR/k8s-secrets.yaml
kubectl get configmaps -n ad-review -o yaml > $BACKUP_DIR/k8s-configmaps.yaml

# 压缩备份
tar -czf $BACKUP_DIR.tar.gz -C /backup/config $(basename $BACKUP_DIR)
rm -rf $BACKUP_DIR

echo "Configuration backup completed: $BACKUP_DIR.tar.gz"
```

### 2. 数据备份

```bash
#!/bin/bash
# scripts/backup-data.sh

BACKUP_DIR="/backup/data/$(date +%Y%m%d_%H%M%S)"
mkdir -p $BACKUP_DIR

# 备份日志数据
docker exec elasticsearch curl -X PUT "localhost:9200/_snapshot/backup" -H 'Content-Type: application/json' -d'
{
  "type": "fs",
  "settings": {
    "location": "/backup/elasticsearch"
  }
}'

# 备份监控数据
docker exec prometheus tar -czf /backup/prometheus-$(date +%Y%m%d).tar.gz /prometheus

echo "Data backup completed: $BACKUP_DIR"
```

### 3. 恢复流程

```bash
#!/bin/bash
# scripts/restore.sh

BACKUP_FILE=$1

if [ -z "$BACKUP_FILE" ]; then
    echo "Usage: $0 <backup-file>"
    exit 1
fi

# 解压备份
tar -xzf $BACKUP_FILE -C /tmp/

# 恢复配置
cp /tmp/backup/.env.prod .env.prod
cp /tmp/backup/docker-compose.prod.yml .

# 恢复 Kubernetes 资源
kubectl apply -f /tmp/backup/k8s-resources.yaml

echo "Restore completed from: $BACKUP_FILE"
```

## 安全配置

### 1. 网络安全

```bash
# 防火墙配置
ufw allow 22/tcp    # SSH
ufw allow 80/tcp    # HTTP
ufw allow 443/tcp   # HTTPS
ufw deny 8000/tcp   # 直接访问应用端口
ufw enable
```

### 2. SSL/TLS 配置

```bash
# 使用 Let's Encrypt 获取证书
certbot --nginx -d yourdomain.com -d www.yourdomain.com

# 自动续期
echo "0 12 * * * /usr/bin/certbot renew --quiet" | crontab -
```

### 3. 安全扫描

```bash
#!/bin/bash
# scripts/security-scan.sh

# Docker 镜像安全扫描
docker run --rm -v /var/run/docker.sock:/var/run/docker.sock \
  aquasec/trivy image ad-review-backend:latest

# 依赖漏洞扫描
uv run safety check

# 代码安全扫描
uv run bandit -r src/

echo "Security scan completed"
```

## 性能调优

### 1. 应用层调优

```python
# 性能配置
import uvicorn

if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        workers=4,  # 工作进程数
        loop="uvloop",  # 高性能事件循环
        http="httptools",  # 高性能 HTTP 解析器
        access_log=False,  # 生产环境关闭访问日志
        log_level="info"
    )
```

### 2. 系统层调优

```bash
# 系统参数调优
echo 'net.core.somaxconn = 65535' >> /etc/sysctl.conf
echo 'net.ipv4.tcp_max_syn_backlog = 65535' >> /etc/sysctl.conf
echo 'fs.file-max = 100000' >> /etc/sysctl.conf

# 应用限制
echo '* soft nofile 65535' >> /etc/security/limits.conf
echo '* hard nofile 65535' >> /etc/security/limits.conf

sysctl -p
```

### 3. 容器调优

```yaml
# Docker Compose 性能配置
services:
  ad-review-backend:
    deploy:
      resources:
        limits:
          cpus: '2.0'
          memory: 2G
        reservations:
          cpus: '1.0'
          memory: 1G
    ulimits:
      nofile:
        soft: 65535
        hard: 65535
```

## 故障排除

### 1. 常见问题诊断

```bash
#!/bin/bash
# scripts/diagnose.sh

echo "=== System Information ==="
uname -a
df -h
free -h
top -bn1 | head -20

echo "=== Docker Status ==="
docker ps
docker stats --no-stream

echo "=== Application Logs ==="
docker logs --tail=50 ad-review-backend

echo "=== Network Connectivity ==="
curl -I http://localhost:8000/health
curl -I https://cognito-idp.us-east-1.amazonaws.com

echo "=== Process Information ==="
ps aux | grep python
netstat -tlnp | grep :8000
```

### 2. 性能分析

```bash
#!/bin/bash
# scripts/performance-analysis.sh

# CPU 分析
echo "=== CPU Usage ==="
top -bn1 | grep "Cpu(s)"

# 内存分析
echo "=== Memory Usage ==="
free -h
ps aux --sort=-%mem | head -10

# 网络分析
echo "=== Network Connections ==="
netstat -an | grep :8000 | wc -l

# 磁盘 I/O 分析
echo "=== Disk I/O ==="
iostat -x 1 3
```

### 3. 日志分析

```bash
#!/bin/bash
# scripts/log-analysis.sh

LOG_FILE="/var/log/ad-review-backend.log"

echo "=== Error Summary ==="
grep "ERROR" $LOG_FILE | tail -20

echo "=== Request Statistics ==="
grep "POST\|GET" $LOG_FILE | awk '{print $7}' | sort | uniq -c | sort -nr

echo "=== Response Time Analysis ==="
grep "response_time" $LOG_FILE | awk '{print $NF}' | sort -n | tail -10
```

## 维护操作

### 1. 定期维护任务

```bash
#!/bin/bash
# scripts/maintenance.sh

# 清理旧日志
find /var/log -name "*.log" -mtime +30 -delete

# 清理 Docker 资源
docker system prune -f
docker volume prune -f

# 更新系统包
apt update && apt upgrade -y

# 重启服务 (如需要)
docker-compose -f docker-compose.prod.yml restart

echo "Maintenance completed at $(date)"
```

### 2. 健康检查脚本

```bash
#!/bin/bash
# scripts/health-check.sh

HEALTH_URL="http://localhost:8000/health"
ALERT_EMAIL="admin@yourdomain.com"

# 检查服务健康状态
if ! curl -f $HEALTH_URL > /dev/null 2>&1; then
    echo "Service health check failed" | mail -s "Ad Review Backend Alert" $ALERT_EMAIL
    exit 1
fi

# 检查响应时间
RESPONSE_TIME=$(curl -o /dev/null -s -w '%{time_total}' $HEALTH_URL)
if (( $(echo "$RESPONSE_TIME > 5.0" | bc -l) )); then
    echo "Service response time too high: ${RESPONSE_TIME}s" | mail -s "Performance Alert" $ALERT_EMAIL
fi

echo "Health check passed"
```

### 3. 自动化部署脚本

```bash
#!/bin/bash
# scripts/deploy.sh

set -e

VERSION=$1
if [ -z "$VERSION" ]; then
    echo "Usage: $0 <version>"
    exit 1
fi

echo "Deploying version: $VERSION"

# 拉取新镜像
docker pull ad-review-backend:$VERSION

# 更新 docker-compose 文件
sed -i "s/ad-review-backend:.*/ad-review-backend:$VERSION/" docker-compose.prod.yml

# 滚动更新
docker-compose -f docker-compose.prod.yml up -d --no-deps ad-review-backend

# 等待服务就绪
sleep 30

# 健康检查
if curl -f http://localhost:8000/health; then
    echo "Deployment successful"
else
    echo "Deployment failed, rolling back"
    docker-compose -f docker-compose.prod.yml rollback
    exit 1
fi
```

### 4. 监控告警配置

```yaml
# monitoring/alert-rules.yml
groups:
- name: ad-review-backend
  rules:
  - alert: HighErrorRate
    expr: rate(http_requests_total{status=~"5.."}[5m]) > 0.1
    for: 5m
    labels:
      severity: critical
    annotations:
      summary: "High error rate detected"
      description: "Error rate is {{ $value }} errors per second"

  - alert: HighResponseTime
    expr: histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m])) > 2
    for: 5m
    labels:
      severity: warning
    annotations:
      summary: "High response time detected"
      description: "95th percentile response time is {{ $value }} seconds"

  - alert: ServiceDown
    expr: up{job="ad-review-backend"} == 0
    for: 1m
    labels:
      severity: critical
    annotations:
      summary: "Service is down"
      description: "Ad Review Backend service is not responding"
```

## 总结

本部署和运维文档涵盖了广告审核后端系统的完整部署流程，从本地开发到生产环境的各种部署方式。通过遵循这些指南，可以确保系统的稳定运行和高可用性。

### 关键要点

1. **环境隔离**: 严格区分开发、测试和生产环境
2. **自动化**: 使用脚本和工具自动化部署和维护任务
3. **监控**: 实施全面的监控和告警机制
4. **安全**: 遵循安全最佳实践，定期进行安全扫描
5. **备份**: 定期备份配置和数据，制定恢复计划
6. **文档**: 保持文档更新，记录所有变更和操作

### 持续改进

- 定期审查和更新部署流程
- 根据监控数据优化性能配置
- 跟踪新技术和最佳实践
- 收集用户反馈并持续改进