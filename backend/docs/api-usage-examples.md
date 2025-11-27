# API 使用示例

本文档提供了广告审核后端系统 API 的详细使用示例，包括用户管理和广告审核功能的完整流程。

## 目录

- [基础信息](#基础信息)
- [用户管理 API](#用户管理-api)
- [广告审核 API](#广告审核-api)
- [错误处理](#错误处理)
- [完整工作流程示例](#完整工作流程示例)

## 基础信息

### 服务地址

- 开发环境: `http://localhost:8000`
- 生产环境: 根据实际部署配置

### API 文档

- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`
- OpenAPI JSON: `http://localhost:8000/openapi.json`

### 认证方式

系统使用 JWT Bearer Token 进行认证，除了以下公开端点外，所有 API 都需要认证：

- `POST /auth/register` - 用户注册
- `POST /auth/login` - 用户登录
- `POST /auth/refresh` - 刷新令牌
- `GET /` - 根路径健康检查
- `GET /health` - 健康检查

## 用户管理 API

### 1. 用户注册

**端点**: `POST /auth/register`

**请求示例**:

```bash
curl -X POST "http://localhost:8000/auth/register" \
  -H "Content-Type: application/json" \
  -d '{
    "username": "testuser",
    "email": "testuser@example.com",
    "password": "SecurePassword123!"
  }'
```

**请求体**:

```json
{
  "username": "testuser",
  "email": "testuser@example.com",
  "password": "SecurePassword123!"
}
```

**成功响应** (201 Created):

```json
{
  "user_id": "12345678-1234-1234-1234-123456789abc",
  "username": "testuser",
  "email": "testuser@example.com",
  "status": "CONFIRMED"
}
```

**错误响应示例**:

```json
{
  "detail": {
    "error": "USER_EXISTS",
    "message": "User with this email already exists"
  }
}
```

### 2. 用户登录

**端点**: `POST /auth/login`

**请求示例**:

```bash
curl -X POST "http://localhost:8000/auth/login" \
  -H "Content-Type: application/json" \
  -d '{
    "username": "testuser",
    "password": "SecurePassword123!"
  }'
```

**请求体**:

```json
{
  "username": "testuser",
  "password": "SecurePassword123!"
}
```

**成功响应** (200 OK):

```json
{
  "access_token": "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refresh_token": "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer",
  "expires_in": 3600
}
```

### 3. 刷新令牌

**端点**: `POST /auth/refresh`

**请求示例**:

```bash
curl -X POST "http://localhost:8000/auth/refresh" \
  -H "Content-Type: application/json" \
  -d '{
    "refresh_token": "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9..."
  }'
```

**请求体**:

```json
{
  "refresh_token": "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**成功响应** (200 OK):

```json
{
  "access_token": "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refresh_token": "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer",
  "expires_in": 3600
}
```

### 4. 用户退出

**端点**: `POST /auth/logout`

**请求示例**:

```bash
curl -X POST "http://localhost:8000/auth/logout" \
  -H "Authorization: Bearer eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**成功响应** (200 OK):

```json
{
  "message": "Logout successful",
  "success": true
}
```

### 5. 获取用户资料

**端点**: `GET /auth/profile`

**请求示例**:

```bash
curl -X GET "http://localhost:8000/auth/profile" \
  -H "Authorization: Bearer eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**成功响应** (200 OK):

```json
{
  "user_id": "12345678-1234-1234-1234-123456789abc",
  "username": "testuser",
  "email": "testuser@example.com",
  "status": "CONFIRMED"
}
```

## 广告审核 API

### 广告审核

**端点**: `POST /ads/review`

**请求示例**:

```bash
curl -X POST "http://localhost:8000/ads/review" \
  -H "Authorization: Bearer eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "Content-Type: application/json" \
  -d '{
    "ad_content": {
      "title": "优质产品推广",
      "description": "这是一个高质量的产品，适合所有用户使用。",
      "image_url": "https://example.com/image.jpg",
      "target_url": "https://example.com/product"
    }
  }'
```

**请求体**:

```json
{
  "ad_content": {
    "title": "优质产品推广",
    "description": "这是一个高质量的产品，适合所有用户使用。",
    "image_url": "https://example.com/image.jpg",
    "target_url": "https://example.com/product"
  }
}
```

**成功响应** (200 OK):

```json
{
  "review_id": "review_12345678-1234-1234-1234-123456789abc",
  "status": "APPROVED",
  "reason": "广告内容符合平台规范，可以正常投放。",
  "confidence_score": 0.95,
  "reviewed_at": "2024-01-15T10:30:00Z"
}
```

**拒绝响应示例**:

```json
{
  "review_id": "review_12345678-1234-1234-1234-123456789abc",
  "status": "REJECTED",
  "reason": "广告内容包含不当信息，不符合平台规范。",
  "confidence_score": 0.88,
  "reviewed_at": "2024-01-15T10:30:00Z"
}
```

## 错误处理

### 常见错误码

| 状态码 | 错误类型 | 描述 |
|--------|----------|------|
| 400 | VALIDATION_ERROR | 请求数据验证失败 |
| 401 | AUTHENTICATION_ERROR | 认证失败或令牌无效 |
| 403 | AUTHORIZATION_ERROR | 权限不足 |
| 404 | NOT_FOUND | 资源不存在 |
| 422 | UNPROCESSABLE_ENTITY | 请求格式正确但语义错误 |
| 500 | INTERNAL_SERVER_ERROR | 服务器内部错误 |
| 502 | EXTERNAL_SERVICE_ERROR | 外部服务错误 |
| 503 | SERVICE_UNAVAILABLE | 服务暂时不可用 |

### 错误响应格式

```json
{
  "detail": {
    "error": "ERROR_CODE",
    "message": "Human readable error message",
    "details": "Additional error details (optional)"
  }
}
```

### 认证错误示例

```json
{
  "detail": {
    "error": "INVALID_TOKEN",
    "message": "The provided token is invalid or expired"
  }
}
```

### 验证错误示例

```json
{
  "detail": {
    "error": "VALIDATION_ERROR",
    "message": "Password must be at least 8 characters long",
    "field": "password"
  }
}
```

## 完整工作流程示例

以下是一个完整的用户注册、登录和广告审核的工作流程示例：

### 步骤 1: 用户注册

```bash
# 注册新用户
curl -X POST "http://localhost:8000/auth/register" \
  -H "Content-Type: application/json" \
  -d '{
    "username": "advertiser01",
    "email": "advertiser01@example.com",
    "password": "MySecurePassword123!"
  }'
```

### 步骤 2: 用户登录

```bash
# 用户登录获取令牌
curl -X POST "http://localhost:8000/auth/login" \
  -H "Content-Type: application/json" \
  -d '{
    "username": "advertiser01",
    "password": "MySecurePassword123!"
  }'
```

保存返回的 `access_token` 用于后续请求。

### 步骤 3: 提交广告审核

```bash
# 使用获取的令牌提交广告审核
curl -X POST "http://localhost:8000/ads/review" \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN_HERE" \
  -H "Content-Type: application/json" \
  -d '{
    "ad_content": {
      "title": "新产品发布",
      "description": "我们很高兴地宣布推出全新的产品系列，为用户提供更好的体验。",
      "image_url": "https://example.com/product-image.jpg",
      "target_url": "https://example.com/new-product"
    }
  }'
```

### 步骤 4: 处理审核结果

根据审核结果采取相应行动：

- **APPROVED**: 广告可以正常投放
- **REJECTED**: 需要修改广告内容后重新提交

### 步骤 5: 用户退出（可选）

```bash
# 用户退出，撤销令牌
curl -X POST "http://localhost:8000/auth/logout" \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN_HERE"
```

## Python 客户端示例

以下是使用 Python `requests` 库的完整示例：

```python
import requests
import json

class AdReviewClient:
    def __init__(self, base_url="http://localhost:8000"):
        self.base_url = base_url
        self.access_token = None
        self.refresh_token = None
    
    def register(self, username, email, password):
        """用户注册"""
        url = f"{self.base_url}/auth/register"
        data = {
            "username": username,
            "email": email,
            "password": password
        }
        response = requests.post(url, json=data)
        response.raise_for_status()
        return response.json()
    
    def login(self, username, password):
        """用户登录"""
        url = f"{self.base_url}/auth/login"
        data = {
            "username": username,
            "password": password
        }
        response = requests.post(url, json=data)
        response.raise_for_status()
        
        token_data = response.json()
        self.access_token = token_data["access_token"]
        self.refresh_token = token_data["refresh_token"]
        return token_data
    
    def review_ad(self, title, description, image_url=None, target_url=None):
        """提交广告审核"""
        if not self.access_token:
            raise ValueError("Please login first")
        
        url = f"{self.base_url}/ads/review"
        headers = {
            "Authorization": f"Bearer {self.access_token}",
            "Content-Type": "application/json"
        }
        data = {
            "ad_content": {
                "title": title,
                "description": description,
                "image_url": image_url,
                "target_url": target_url
            }
        }
        
        response = requests.post(url, json=data, headers=headers)
        response.raise_for_status()
        return response.json()
    
    def logout(self):
        """用户退出"""
        if not self.access_token:
            return
        
        url = f"{self.base_url}/auth/logout"
        headers = {"Authorization": f"Bearer {self.access_token}"}
        
        response = requests.post(url, headers=headers)
        response.raise_for_status()
        
        self.access_token = None
        self.refresh_token = None
        return response.json()

# 使用示例
if __name__ == "__main__":
    client = AdReviewClient()
    
    try:
        # 注册用户
        user_info = client.register(
            username="testuser",
            email="testuser@example.com",
            password="SecurePassword123!"
        )
        print("注册成功:", user_info)
        
        # 登录
        token_info = client.login("testuser", "SecurePassword123!")
        print("登录成功:", token_info)
        
        # 提交广告审核
        review_result = client.review_ad(
            title="优质产品推广",
            description="这是一个高质量的产品，适合所有用户使用。",
            image_url="https://example.com/image.jpg",
            target_url="https://example.com/product"
        )
        print("审核结果:", review_result)
        
        # 退出
        logout_result = client.logout()
        print("退出成功:", logout_result)
        
    except requests.exceptions.HTTPError as e:
        print(f"HTTP 错误: {e}")
        print(f"响应内容: {e.response.text}")
    except Exception as e:
        print(f"错误: {e}")
```

## JavaScript/Node.js 客户端示例

```javascript
const axios = require('axios');

class AdReviewClient {
    constructor(baseUrl = 'http://localhost:8000') {
        this.baseUrl = baseUrl;
        this.accessToken = null;
        this.refreshToken = null;
    }

    async register(username, email, password) {
        const response = await axios.post(`${this.baseUrl}/auth/register`, {
            username,
            email,
            password
        });
        return response.data;
    }

    async login(username, password) {
        const response = await axios.post(`${this.baseUrl}/auth/login`, {
            username,
            password
        });
        
        this.accessToken = response.data.access_token;
        this.refreshToken = response.data.refresh_token;
        return response.data;
    }

    async reviewAd(title, description, imageUrl = null, targetUrl = null) {
        if (!this.accessToken) {
            throw new Error('Please login first');
        }

        const response = await axios.post(
            `${this.baseUrl}/ads/review`,
            {
                ad_content: {
                    title,
                    description,
                    image_url: imageUrl,
                    target_url: targetUrl
                }
            },
            {
                headers: {
                    'Authorization': `Bearer ${this.accessToken}`,
                    'Content-Type': 'application/json'
                }
            }
        );
        return response.data;
    }

    async logout() {
        if (!this.accessToken) {
            return;
        }

        const response = await axios.post(
            `${this.baseUrl}/auth/logout`,
            {},
            {
                headers: {
                    'Authorization': `Bearer ${this.accessToken}`
                }
            }
        );

        this.accessToken = null;
        this.refreshToken = null;
        return response.data;
    }
}

// 使用示例
async function example() {
    const client = new AdReviewClient();

    try {
        // 注册用户
        const userInfo = await client.register(
            'testuser',
            'testuser@example.com',
            'SecurePassword123!'
        );
        console.log('注册成功:', userInfo);

        // 登录
        const tokenInfo = await client.login('testuser', 'SecurePassword123!');
        console.log('登录成功:', tokenInfo);

        // 提交广告审核
        const reviewResult = await client.reviewAd(
            '优质产品推广',
            '这是一个高质量的产品，适合所有用户使用。',
            'https://example.com/image.jpg',
            'https://example.com/product'
        );
        console.log('审核结果:', reviewResult);

        // 退出
        const logoutResult = await client.logout();
        console.log('退出成功:', logoutResult);

    } catch (error) {
        console.error('错误:', error.response?.data || error.message);
    }
}

example();
```

## 测试建议

1. **单元测试**: 为每个 API 端点编写单元测试
2. **集成测试**: 测试完整的用户工作流程
3. **负载测试**: 使用工具如 Apache Bench 或 wrk 进行负载测试
4. **安全测试**: 测试认证和授权机制

## 性能优化建议

1. **缓存**: 对频繁访问的数据使用缓存
2. **连接池**: 使用连接池管理数据库连接
3. **异步处理**: 对耗时操作使用异步处理
4. **监控**: 实施应用程序性能监控 (APM)