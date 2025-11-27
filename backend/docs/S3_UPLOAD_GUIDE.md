# S3 文件上传功能使用指南

## 概述

本系统提供了基于 AWS STS（Security Token Service）的安全文件上传功能，允许前端应用直接上传文件到 S3，而无需通过后端服务器中转。

## 功能特点

- 🔐 **安全性**: 使用临时凭证，自动过期，降低安全风险
- 🚀 **性能**: 前端直接上传到 S3，减少服务器负载
- 👤 **用户隔离**: 每个用户有独立的上传目录
- 📝 **策略控制**: 严格的上传权限和文件类型限制
- ⏰ **时间限制**: 临时凭证有效期可配置

## API 接口

### 1. 获取上传策略

获取文件上传的策略信息，包括允许的文件类型和大小限制。

```http
GET /api/v1/s3/upload-policy
Authorization: Bearer <access_token>
```

**响应示例:**
```json
{
  "allowed_file_types": ["image/jpeg", "image/png", "image/gif", "image/webp"],
  "max_file_size": 10485760,
  "allowed_extensions": [".jpg", ".jpeg", ".png", ".gif", ".webp"]
}
```

### 2. 获取上传临时凭证

生成用于前端直接上传文件到 S3 的临时凭证。

```http
POST /api/v1/s3/upload-token
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "bucket_name": "my-app-uploads",  // 可选，不提供则使用默认存储桶
  "object_prefix": "ad-images/",    // 可选，默认为 "uploads/"
  "duration_seconds": 3600          // 可选，默认1小时，最少15分钟，最多12小时
}
```

**响应示例:**
```json
{
  "credentials": {
    "access_key_id": "ASIAIOSFODNN7EXAMPLE",
    "secret_access_key": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "session_token": "IQoJb3JpZ2luX2VjEPT//////////wEaCXVzLWVhc3QtMSJHMEUCIQD...",
    "expiration": "2024-01-01T13:00:00Z"
  },
  "bucket_name": "my-app-uploads",
  "region": "us-east-1",
  "object_prefix": "ad-images/user-12345/",
  "upload_url": "https://my-app-uploads.s3.us-east-1.amazonaws.com",
  "expires_at": "2024-01-01T13:00:00Z"
}
```

## 前端集成示例

### JavaScript/TypeScript (使用 AWS SDK)

```javascript
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

class S3UploadService {
  constructor(apiBaseUrl) {
    this.apiBaseUrl = apiBaseUrl;
  }

  // 获取上传凭证
  async getUploadCredentials(accessToken, options = {}) {
    const response = await fetch(`${this.apiBaseUrl}/api/v1/s3/upload-token`, {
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

    if (!response.ok) {
      throw new Error(`Failed to get upload credentials: ${response.statusText}`);
    }

    return await response.json();
  }

  // 上传文件到 S3
  async uploadFile(file, credentials, fileName) {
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

  // 完整的上传流程
  async uploadWithCredentials(file, accessToken, options = {}) {
    // 1. 获取上传凭证
    const credentials = await this.getUploadCredentials(accessToken, options);
    
    // 2. 生成文件名
    const timestamp = Date.now();
    const fileName = `${timestamp}-${file.name}`;
    
    // 3. 上传文件
    const result = await this.uploadFile(file, credentials, fileName);
    
    return result;
  }
}

// 使用示例
const uploadService = new S3UploadService('http://localhost:8000');

// 上传文件
async function handleFileUpload(file, accessToken) {
  try {
    const result = await uploadService.uploadWithCredentials(file, accessToken, {
      prefix: 'ad-images/',
      duration: 3600
    });
    
    console.log('Upload successful:', result);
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

export function useS3Upload(apiBaseUrl, accessToken) {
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

      // 使用 FormData 进行上传（适用于不使用 AWS SDK 的情况）
      const formData = new FormData();
      const fileName = `${Date.now()}-${file.name}`;
      const key = `${credentials.object_prefix}${fileName}`;

      formData.append('key', key);
      formData.append('AWSAccessKeyId', credentials.credentials.access_key_id);
      formData.append('x-amz-security-token', credentials.credentials.session_token);
      formData.append('policy', btoa(JSON.stringify({
        expiration: credentials.expires_at,
        conditions: [
          { bucket: credentials.bucket_name },
          ['starts-with', '$key', credentials.object_prefix],
          ['content-length-range', 0, 10485760] // 10MB
        ]
      })));
      formData.append('file', file);

      // 上传到 S3
      const uploadResponse = await fetch(credentials.upload_url, {
        method: 'POST',
        body: formData
      });

      if (!uploadResponse.ok) {
        throw new Error('Upload failed');
      }

      const fileUrl = `${credentials.upload_url}/${key}`;
      
      setProgress(100);
      return {
        success: true,
        url: fileUrl,
        key: key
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

## 配置说明

### 环境变量配置

在 `.env` 文件中配置以下变量：

```bash
# S3 配置
S3_DEFAULT_BUCKET=your-app-uploads-bucket
S3_UPLOAD_ROLE_ARN=arn:aws:iam::123456789012:role/S3UploadRole
S3_MAX_FILE_SIZE=10485760  # 10MB
S3_ALLOWED_FILE_TYPES=image/jpeg,image/png,image/gif,image/webp
```

### AWS IAM 角色配置

需要创建一个 IAM 角色，用于生成临时凭证。角色策略示例：

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:PutObjectAcl"
      ],
      "Resource": "arn:aws:s3:::your-bucket-name/*"
    },
    {
      "Effect": "Allow",
      "Action": [
        "s3:ListBucket"
      ],
      "Resource": "arn:aws:s3:::your-bucket-name"
    }
  ]
}
```

信任关系配置：

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "AWS": "arn:aws:iam::123456789012:user/your-service-user"
      },
      "Action": "sts:AssumeRole"
    }
  ]
}
```

## 安全考虑

1. **临时凭证**: 使用 STS 生成的临时凭证，自动过期，降低泄露风险
2. **用户隔离**: 每个用户只能上传到自己的目录
3. **文件类型限制**: 只允许特定类型的文件上传
4. **大小限制**: 限制单个文件的最大大小
5. **权限最小化**: 临时凭证只有上传权限，无法删除或修改其他文件

## 错误处理

常见错误码和处理方式：

- `INVALID_S3_BUCKET`: 存储桶不存在或无权访问
- `STS_ACCESS_DENIED`: 没有权限生成临时凭证
- `VALIDATION_ERROR`: 请求参数验证失败
- `EXTERNAL_SERVICE_ERROR`: AWS 服务调用失败

## 测试

运行测试脚本：

```bash
python examples/test_s3_upload.py
```

这将测试完整的上传流程，包括登录、获取策略、获取凭证等步骤。