# 简化 S3 上传指南 (GetSessionToken 方案)

## 🎯 概述

这是一个简化的 S3 文件上传方案，使用 AWS STS 的 `GetSessionToken` API 直接基于用户凭证生成临时凭证，无需创建额外的 IAM 角色。

## ✅ 优势

- **配置简单**: 只需要 AWS 用户凭证，不需要创建 IAM 角色
- **快速部署**: 适合开发测试环境和快速原型
- **易于理解**: 工作流程简单直接

## ⚠️ 注意事项

- **权限继承**: 临时凭证会继承用户的所有权限
- **安全性**: 相对于 AssumeRole 方案安全性较低
- **适用场景**: 主要适合开发测试环境

## 🔧 配置要求

### 1. 环境变量配置

在 `.env` 文件中配置：

```bash
# AWS 基础配置
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE
AWS_SECRET_ACCESS_KEY=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# S3 配置
S3_DEFAULT_BUCKET=your-bucket-name
S3_MAX_FILE_SIZE=20971520  # 20MB
S3_ALLOWED_FILE_TYPES=image/jpeg,image/jpg,image/png,image/gif,image/webp

# 不需要配置 S3_UPLOAD_ROLE_ARN
```

### 2. AWS 用户权限

确保你的 AWS 用户有以下权限：

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "sts:GetSessionToken"
      ],
      "Resource": "*"
    },
    {
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:PutObjectAcl",
        "s3:ListBucket"
      ],
      "Resource": [
        "arn:aws:s3:::your-bucket-name/*",
        "arn:aws:s3:::your-bucket-name"
      ]
    }
  ]
}
```

### 3. S3 存储桶

确保存储桶存在并且用户有访问权限。

## 🚀 API 使用

### 1. 获取上传策略

```http
GET /api/v1/s3/upload-policy
Authorization: Bearer <access_token>
```

**响应:**
```json
{
  "allowed_file_types": ["image/jpeg", "image/png", "image/gif", "image/webp"],
  "max_file_size": 20971520,
  "allowed_extensions": [".jpg", ".jpeg", ".png", ".gif", ".webp"]
}
```

### 2. 获取上传临时凭证

```http
POST /api/v1/s3/upload-token
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "bucket_name": "your-bucket-name",  // 可选
  "object_prefix": "ad-images/",      // 可选
  "duration_seconds": 3600            // 可选，默认1小时
}
```

**响应:**
```json
{
  "credentials": {
    "access_key_id": "ASIAIOSFODNN7EXAMPLE",
    "secret_access_key": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "session_token": "IQoJb3JpZ2luX2VjEPT//////////wEaCXVzLWVhc3QtMSJHMEUCIQD...",
    "expiration": "2024-01-01T13:00:00Z"
  },
  "bucket_name": "your-bucket-name",
  "region": "us-east-1",
  "object_prefix": "ad-images/user-12345/",
  "upload_url": "https://your-bucket-name.s3.us-east-1.amazonaws.com",
  "expires_at": "2024-01-01T13:00:00Z"
}
```

## 💻 前端集成

### JavaScript 示例

```javascript
class SimpleS3Uploader {
  constructor(apiBaseUrl, accessToken) {
    this.apiBaseUrl = apiBaseUrl;
    this.accessToken = accessToken;
  }

  // 获取上传凭证
  async getUploadCredentials(options = {}) {
    const response = await fetch(`${this.apiBaseUrl}/api/v1/s3/upload-token`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        object_prefix: options.prefix || 'ad-images/',
        duration_seconds: options.duration || 3600
      })
    });

    if (!response.ok) {
      throw new Error(`Failed to get upload credentials: ${response.statusText}`);
    }

    return await response.json();
  }

  // 使用 AWS SDK 上传文件
  async uploadFile(file, credentials, fileName) {
    const { S3Client, PutObjectCommand } = await import("@aws-sdk/client-s3");
    
    const s3Client = new S3Client({
      region: credentials.region,
      credentials: {
        accessKeyId: credentials.credentials.access_key_id,
        secretAccessKey: credentials.credentials.secret_access_key,
        sessionToken: credentials.credentials.session_token
      }
    });

    const key = `${credentials.object_prefix}${fileName}`;
    
    const command = new PutObjectCommand({
      Bucket: credentials.bucket_name,
      Key: key,
      Body: file,
      ContentType: file.type
    });

    try {
      const result = await s3Client.send(command);
      return {
        success: true,
        key: key,
        url: `${credentials.upload_url}/${key}`,
        etag: result.ETag
      };
    } catch (error) {
      throw new Error(`Upload failed: ${error.message}`);
    }
  }

  // 完整上传流程
  async upload(file, options = {}) {
    // 1. 获取凭证
    const credentials = await this.getUploadCredentials(options);
    
    // 2. 生成文件名
    const timestamp = Date.now();
    const fileName = `${timestamp}-${file.name}`;
    
    // 3. 上传文件
    return await this.uploadFile(file, credentials, fileName);
  }
}

// 使用示例
const uploader = new SimpleS3Uploader('http://localhost:8000', accessToken);

async function handleFileUpload(file) {
  try {
    const result = await uploader.upload(file, {
      prefix: 'ad-images/',
      duration: 3600
    });
    
    console.log('Upload successful:', result.url);
    return result.url;
  } catch (error) {
    console.error('Upload failed:', error);
    throw error;
  }
}
```

### React Hook 示例

```jsx
import { useState, useCallback } from 'react';

export function useSimpleS3Upload(apiBaseUrl, accessToken) {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const uploadFile = useCallback(async (file, options = {}) => {
    setUploading(true);
    setProgress(0);

    try {
      // 获取上传凭证
      const credentialsResponse = await fetch(`${apiBaseUrl}/api/v1/s3/upload-token`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          object_prefix: options.prefix || 'ad-images/',
          duration_seconds: options.duration || 3600
        })
      });

      if (!credentialsResponse.ok) {
        throw new Error('Failed to get upload credentials');
      }

      const credentials = await credentialsResponse.json();

      // 使用 AWS SDK 上传
      const { S3Client, PutObjectCommand } = await import("@aws-sdk/client-s3");
      
      const s3Client = new S3Client({
        region: credentials.region,
        credentials: {
          accessKeyId: credentials.credentials.access_key_id,
          secretAccessKey: credentials.credentials.secret_access_key,
          sessionToken: credentials.credentials.session_token
        }
      });

      const fileName = `${Date.now()}-${file.name}`;
      const key = `${credentials.object_prefix}${fileName}`;

      const command = new PutObjectCommand({
        Bucket: credentials.bucket_name,
        Key: key,
        Body: file,
        ContentType: file.type
      });

      const result = await s3Client.send(command);
      
      setProgress(100);
      
      return {
        success: true,
        url: `${credentials.upload_url}/${key}`,
        key: key,
        etag: result.ETag
      };

    } catch (error) {
      throw error;
    } finally {
      setUploading(false);
    }
  }, [apiBaseUrl, accessToken]);

  return {
    uploadFile,
    uploading,
    progress
  };
}
```

## 🧪 测试

运行测试脚本：

```bash
python examples/test_simple_s3_upload.py
```

这将测试完整的上传流程，包括：
1. 用户登录
2. 获取上传策略
3. 获取临时凭证
4. 显示使用示例

## 🔒 安全考虑

### 优点
- ✅ 临时凭证自动过期
- ✅ 用户隔离（每用户独立目录）
- ✅ 配置简单

### 注意事项
- ⚠️ 临时凭证继承用户的所有权限
- ⚠️ 无法通过策略进一步限制权限
- ⚠️ 适合开发测试环境，生产环境建议使用 AssumeRole 方案

## 🔄 与 AssumeRole 方案对比

| 特性 | GetSessionToken | AssumeRole |
|------|----------------|------------|
| 配置复杂度 | 简单 ✅ | 复杂 |
| IAM 角色 | 不需要 ✅ | 需要 |
| 权限控制 | 继承用户权限 | 精细控制 ✅ |
| 安全性 | 中等 | 高 ✅ |
| 适用场景 | 开发测试 ✅ | 生产环境 ✅ |

## 📝 总结

GetSessionToken 方案提供了一个简单快速的 S3 上传解决方案，特别适合：

- 🚀 快速原型开发
- 🧪 开发测试环境
- 📚 学习和演示
- 🔧 不想配置复杂 IAM 角色的场景

如果你需要更高的安全性和精细的权限控制，建议使用 AssumeRole 方案。