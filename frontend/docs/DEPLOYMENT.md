# Deployment Guide

This guide covers deploying the Ad Review Frontend application to various environments and platforms.

## 📋 Table of Contents

- [Prerequisites](#prerequisites)
- [Environment Configuration](#environment-configuration)
- [Docker Deployment](#docker-deployment)
- [Kubernetes Deployment](#kubernetes-deployment)
- [Cloud Platform Deployment](#cloud-platform-deployment)
- [CI/CD Pipeline](#cicd-pipeline)
- [Monitoring and Logging](#monitoring-and-logging)
- [Troubleshooting](#troubleshooting)

## 🔧 Prerequisites

### System Requirements

- **Docker**: 20.10.0 or higher
- **Kubernetes**: 1.20.0 or higher (for K8s deployment)
- **Node.js**: 18.0.0 or higher (for local builds)
- **npm**: 8.0.0 or higher

### External Dependencies

- **Backend API**: Ad Review Backend service must be running
- **AWS Services**: S3 bucket and CloudFront distribution configured
- **Domain**: SSL certificate for production deployment

## 🌍 Environment Configuration

### Environment Files

Create environment-specific configuration files:

```bash
# Development
.env.development

# Staging
.env.staging

# Production
.env.production
```

### Production Environment Variables

```env
# API Configuration
VITE_API_BASE_URL=https://api.adreview.com
VITE_API_TIMEOUT=30000

# AWS Configuration
VITE_AWS_REGION=us-east-1
VITE_AWS_S3_BUCKET=adreview-prod-images
VITE_AWS_CLOUDFRONT_DOMAIN=d1234567890.cloudfront.net

# Application Configuration
VITE_APP_NAME=Ad Review Frontend
VITE_APP_VERSION=1.0.0
VITE_DEBUG_MODE=false

# Security Configuration
VITE_ENABLE_HTTPS=true
VITE_SECURE_COOKIES=true

# Performance Configuration
VITE_ENABLE_SERVICE_WORKER=true
VITE_CACHE_DURATION=86400
```

### Build Configuration

Update `vite.config.ts` for production:

```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  
  build: {
    target: 'es2015',
    outDir: 'dist',
    sourcemap: mode === 'development',
    minify: 'terser',
    
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          'router': ['react-router-dom'],
          'antd': ['antd'],
          'aws-sdk': ['@aws-sdk/client-s3'],
          'utils': ['axios', 'zustand']
        }
      }
    },
    
    terserOptions: {
      compress: {
        drop_console: mode === 'production',
        drop_debugger: true
      }
    }
  },
  
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: process.env.VITE_API_BASE_URL || 'http://localhost:8000',
        changeOrigin: true
      }
    }
  }
}));
```

## 🐳 Docker Deployment

### Building Docker Image

```bash
# Build production image
docker build -t ad-review-frontend:latest .

# Build with specific tag
docker build -t ad-review-frontend:v1.0.0 .

# Build for multiple platforms
docker buildx build --platform linux/amd64,linux/arm64 -t ad-review-frontend:latest .
```

### Running Docker Container

```bash
# Run container locally
docker run -p 8080:8080 ad-review-frontend:latest

# Run with environment variables
docker run -p 8080:8080 \
  -e VITE_API_BASE_URL=https://api.adreview.com \
  ad-review-frontend:latest

# Run with volume mount for logs
docker run -p 8080:8080 \
  -v /var/log/nginx:/var/log/nginx \
  ad-review-frontend:latest
```

### Docker Compose

#### Development
```yaml
# docker-compose.dev.yml
version: '3.8'

services:
  frontend:
    build:
      context: .
      target: development
    ports:
      - "3000:3000"
    volumes:
      - .:/app
      - /app/node_modules
    environment:
      - NODE_ENV=development
    depends_on:
      - backend
```

#### Production
```yaml
# docker-compose.prod.yml
version: '3.8'

services:
  frontend:
    build:
      context: .
      target: production
    ports:
      - "80:8080"
    environment:
      - NODE_ENV=production
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:8080/health"]
      interval: 30s
      timeout: 10s
      retries: 3
    logging:
      driver: "json-file"
      options:
        max-size: "10m"
        max-file: "3"
```

### Deploy with Docker Compose

```bash
# Deploy to production
docker-compose -f docker-compose.prod.yml up -d

# View logs
docker-compose -f docker-compose.prod.yml logs -f

# Scale service
docker-compose -f docker-compose.prod.yml up -d --scale frontend=3

# Update deployment
docker-compose -f docker-compose.prod.yml pull
docker-compose -f docker-compose.prod.yml up -d
```

## ☸️ Kubernetes Deployment

### Prerequisites

```bash
# Create namespace
kubectl apply -f k8s/namespace.yaml

# Create config map
kubectl apply -f k8s/configmap.yaml

# Create secrets (if needed)
kubectl create secret generic frontend-secrets \
  --from-literal=aws-access-key-id=YOUR_ACCESS_KEY \
  --from-literal=aws-secret-access-key=YOUR_SECRET_KEY \
  -n ad-review
```

### Deployment Steps

```bash
# Apply all configurations
kubectl apply -f k8s/

# Or apply individually
kubectl apply -f k8s/deployment.yaml
kubectl apply -f k8s/service.yaml
kubectl apply -f k8s/ingress.yaml
kubectl apply -f k8s/hpa.yaml
```

### Verify Deployment

```bash
# Check pods
kubectl get pods -n ad-review

# Check services
kubectl get services -n ad-review

# Check ingress
kubectl get ingress -n ad-review

# View logs
kubectl logs -f deployment/ad-review-frontend -n ad-review

# Check pod details
kubectl describe pod <pod-name> -n ad-review
```

### Rolling Updates

```bash
# Update image
kubectl set image deployment/ad-review-frontend \
  frontend=ad-review-frontend:v1.1.0 \
  -n ad-review

# Check rollout status
kubectl rollout status deployment/ad-review-frontend -n ad-review

# Rollback if needed
kubectl rollout undo deployment/ad-review-frontend -n ad-review
```

### Scaling

```bash
# Manual scaling
kubectl scale deployment ad-review-frontend --replicas=5 -n ad-review

# Auto-scaling is configured via HPA
kubectl get hpa -n ad-review
```

## ☁️ Cloud Platform Deployment

### AWS ECS

#### Task Definition
```json
{
  "family": "ad-review-frontend",
  "networkMode": "awsvpc",
  "requiresCompatibilities": ["FARGATE"],
  "cpu": "256",
  "memory": "512",
  "executionRoleArn": "arn:aws:iam::account:role/ecsTaskExecutionRole",
  "containerDefinitions": [
    {
      "name": "frontend",
      "image": "your-registry/ad-review-frontend:latest",
      "portMappings": [
        {
          "containerPort": 8080,
          "protocol": "tcp"
        }
      ],
      "environment": [
        {
          "name": "NODE_ENV",
          "value": "production"
        }
      ],
      "logConfiguration": {
        "logDriver": "awslogs",
        "options": {
          "awslogs-group": "/ecs/ad-review-frontend",
          "awslogs-region": "us-east-1",
          "awslogs-stream-prefix": "ecs"
        }
      }
    }
  ]
}
```

#### Service Configuration
```json
{
  "serviceName": "ad-review-frontend-service",
  "cluster": "ad-review-cluster",
  "taskDefinition": "ad-review-frontend",
  "desiredCount": 3,
  "launchType": "FARGATE",
  "networkConfiguration": {
    "awsvpcConfiguration": {
      "subnets": ["subnet-12345", "subnet-67890"],
      "securityGroups": ["sg-abcdef"],
      "assignPublicIp": "ENABLED"
    }
  },
  "loadBalancers": [
    {
      "targetGroupArn": "arn:aws:elasticloadbalancing:us-east-1:account:targetgroup/frontend-tg",
      "containerName": "frontend",
      "containerPort": 8080
    }
  ]
}
```

### Google Cloud Run

```bash
# Build and push to Google Container Registry
docker build -t gcr.io/PROJECT_ID/ad-review-frontend .
docker push gcr.io/PROJECT_ID/ad-review-frontend

# Deploy to Cloud Run
gcloud run deploy ad-review-frontend \
  --image gcr.io/PROJECT_ID/ad-review-frontend \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --port 8080 \
  --memory 512Mi \
  --cpu 1 \
  --min-instances 1 \
  --max-instances 10
```

### Azure Container Instances

```bash
# Create resource group
az group create --name ad-review-rg --location eastus

# Deploy container
az container create \
  --resource-group ad-review-rg \
  --name ad-review-frontend \
  --image your-registry/ad-review-frontend:latest \
  --dns-name-label ad-review-frontend \
  --ports 8080 \
  --cpu 1 \
  --memory 1 \
  --environment-variables NODE_ENV=production
```

## 🔄 CI/CD Pipeline

### GitHub Actions Workflow

The project includes a comprehensive GitHub Actions workflow in `.github/workflows/deploy.yml`:

#### Workflow Triggers
- Push to `main` branch
- Tagged releases (`v*`)
- Manual workflow dispatch

#### Workflow Steps
1. **Test**: Run linting and tests
2. **Security Scan**: Trivy vulnerability scanning
3. **Build**: Build and push Docker image
4. **Deploy Staging**: Automatic deployment to staging
5. **Deploy Production**: Manual approval for production
6. **Notify**: Slack notifications

### Manual Deployment

```bash
# Using deployment script
./scripts/deploy.sh v1.0.0 production

# Using npm scripts
npm run deploy:staging
npm run deploy:prod

# Direct Docker deployment
docker-compose -f docker-compose.prod.yml up -d
```

### Deployment Verification

```bash
# Run smoke tests
./scripts/smoke-tests.sh https://adreview.com

# Check health endpoint
curl -f https://adreview.com/health

# Monitor logs
kubectl logs -f deployment/ad-review-frontend -n ad-review
```

## 📊 Monitoring and Logging

### Health Checks

The application provides several health check endpoints:

```nginx
# Nginx health check
location /health {
    access_log off;
    return 200 "healthy\n";
    add_header Content-Type text/plain;
}

# Application health check
location /api/health {
    proxy_pass http://backend/health;
}
```

### Prometheus Metrics

Configure Prometheus to scrape metrics:

```yaml
# prometheus.yml
scrape_configs:
  - job_name: 'ad-review-frontend'
    static_configs:
      - targets: ['frontend:8080']
    metrics_path: '/metrics'
    scrape_interval: 30s
```

### Log Aggregation

#### Fluentd Configuration
```ruby
# fluentd.conf
<source>
  @type forward
  port 24224
</source>

<match nginx.**>
  @type elasticsearch
  host elasticsearch
  port 9200
  index_name nginx-logs
</match>
```

#### Docker Logging
```yaml
services:
  frontend:
    logging:
      driver: fluentd
      options:
        fluentd-address: localhost:24224
        tag: nginx.access
```

### Alerting Rules

```yaml
# alert-rules.yml
groups:
  - name: frontend-alerts
    rules:
      - alert: HighErrorRate
        expr: rate(nginx_http_requests_total{status=~"5.."}[5m]) > 0.1
        for: 2m
        labels:
          severity: critical
        annotations:
          summary: "High error rate detected"
          
      - alert: HighResponseTime
        expr: histogram_quantile(0.95, rate(nginx_http_request_duration_seconds_bucket[5m])) > 2
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "High response time detected"
```

## 🔧 Troubleshooting

### Common Deployment Issues

#### 1. Container Won't Start

```bash
# Check container logs
docker logs <container-id>

# Check resource limits
docker stats <container-id>

# Verify environment variables
docker exec <container-id> env
```

#### 2. Health Check Failures

```bash
# Test health endpoint
curl -v http://localhost:8080/health

# Check nginx configuration
docker exec <container-id> nginx -t

# Verify port binding
netstat -tulpn | grep 8080
```

#### 3. Image Build Failures

```bash
# Clear Docker cache
docker system prune -a

# Build with no cache
docker build --no-cache -t ad-review-frontend .

# Check Dockerfile syntax
docker build --dry-run -t ad-review-frontend .
```

#### 4. Kubernetes Pod Issues

```bash
# Check pod status
kubectl describe pod <pod-name> -n ad-review

# Check events
kubectl get events -n ad-review --sort-by='.lastTimestamp'

# Check resource usage
kubectl top pods -n ad-review

# Check node resources
kubectl describe node <node-name>
```

### Performance Issues

#### 1. Slow Loading

```bash
# Check bundle size
npm run build:analyze

# Monitor network requests
# Use browser dev tools

# Check CDN cache hit rate
# Monitor CloudFront metrics
```

#### 2. High Memory Usage

```bash
# Monitor container memory
docker stats <container-id>

# Check for memory leaks
# Use browser dev tools memory tab

# Optimize bundle size
npm run build:profile
```

### Security Issues

#### 1. SSL Certificate Problems

```bash
# Check certificate validity
openssl s_client -connect adreview.com:443

# Verify certificate chain
curl -vI https://adreview.com

# Check Let's Encrypt renewal
certbot certificates
```

#### 2. CORS Issues

```bash
# Test CORS headers
curl -H "Origin: https://adreview.com" \
     -H "Access-Control-Request-Method: POST" \
     -H "Access-Control-Request-Headers: X-Requested-With" \
     -X OPTIONS \
     https://api.adreview.com/api/v1/auth/login
```

### Rollback Procedures

#### Docker Rollback
```bash
# Tag current version
docker tag ad-review-frontend:latest ad-review-frontend:backup

# Pull previous version
docker pull ad-review-frontend:v1.0.0

# Update and restart
docker-compose -f docker-compose.prod.yml up -d
```

#### Kubernetes Rollback
```bash
# View rollout history
kubectl rollout history deployment/ad-review-frontend -n ad-review

# Rollback to previous version
kubectl rollout undo deployment/ad-review-frontend -n ad-review

# Rollback to specific revision
kubectl rollout undo deployment/ad-review-frontend --to-revision=2 -n ad-review
```

## 📚 Additional Resources

- [Docker Documentation](https://docs.docker.com/)
- [Kubernetes Documentation](https://kubernetes.io/docs/)
- [Nginx Configuration Guide](https://nginx.org/en/docs/)
- [AWS ECS Documentation](https://docs.aws.amazon.com/ecs/)
- [Google Cloud Run Documentation](https://cloud.google.com/run/docs)

For more specific deployment scenarios or troubleshooting, refer to the platform-specific documentation or create an issue in the project repository.