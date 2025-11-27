# S3直接上传功能集成文档

## 概述

本文档介绍了如何在前端应用中集成基于STS临时凭证的S3直接上传功能。该功能允许前端直接上传文件到AWS S3，而无需通过后端服务器中转，提高了上传性能和用户体验。

## 功能特点

- 🔐 **安全性高**: 使用STS临时凭证，自动过期，降低安全风险
- 🚀 **性能优异**: 前端直接上传到S3，减少服务器负载
- 👤 **用户隔离**: 每个用户有独立的上传目录
- 📝 **策略控制**: 严格的上传权限和文件类型限制
- ⏰ **自动管理**: 临时凭证自动过期和刷新

## 架构设计

```
前端应用 → 后端API → AWS STS → 临时凭证 → 直接上传到S3
```

### 工作流程

1. 前端调用后端API获取上传策略和STS临时凭证
2. 后端验证用户身份，调用AWS STS生成临时凭证
3. 前端使用临时凭证初始化AWS S3客户端
4. 前端直接上传文件到S3存储桶
5. 生成CloudFront访问URL供后续使用

## API接口

### 1. 获取上传策略

```http
GET /api/v1/s3/upload-policy
Authorization: Bearer <access_token>
```

**响应示例:**
```json
{
  "allowed_file_types": ["image/jpeg", "image/png", "image/gif", "image/webp"],
  "max_file_size": 20971520,
  "allowed_extensions": [".jpg", ".jpeg", ".png", ".gif", ".webp"]
}
```

### 2. 获取STS临时凭证

```http
POST /api/v1/s3/upload-token
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "bucket_name": "my-app-uploads",
  "object_prefix": "ad-images/",
  "duration_seconds": 3600
}
```

**响应示例:**
```json
{
  "credentials": {
    "access_key_id": "AKIAIOSFODNN7EXAMPLE",
    "secret_access_key": "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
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

## 前端集成

### 1. 服务层

#### STSService - STS凭证管理

```typescript
import { stsService } from '../services/stsService';

// 获取上传策略
const policy = await stsService.getUploadPolicy();

// 获取STS临时凭证
const credentials = await stsService.getUploadToken({
  object_prefix: 'ad-images/',
  duration_seconds: 3600
});
```

#### S3DirectUploadService - 直接上传服务

```typescript
import { s3DirectUploadService } from '../services/s3DirectUploadService';

// 验证文件
const validation = await s3DirectUploadService.validateFile(file);

// 上传文件
const result = await s3DirectUploadService.uploadFile(file, {
  objectPrefix: 'ad-images/',
  onProgress: (progress) => {
    console.log(`上传进度: ${progress.percentage}%`);
  }
});
```

### 2. 状态管理

#### UploadStore - 上传状态管理

```typescript
import { useUploadStore } from '../stores/uploadStore';

const {
  file,
  s3Path,
  previewUrl,
  progress,
  isUploading,
  error,
  setFile,
  uploadFile,
  clearUpload
} = useUploadStore();

// 设置文件（自动验证）
await setFile(selectedFile);

// 开始上传
const result = await uploadFile();
```

### 3. 组件使用

#### S3DirectUpload组件

```tsx
import { S3DirectUpload } from '../components/Upload';

<S3DirectUpload
  onUploadSuccess={(result) => {
    console.log('上传成功:', result);
  }}
  onUploadError={(error) => {
    console.error('上传失败:', error);
  }}
  objectPrefix="ad-images/"
/>
```

## 配置说明

### 环境变量

```bash
# API配置
VITE_API_BASE_URL=http://localhost:8000

# AWS配置（用于CloudFront URL生成）
VITE_AWS_REGION=us-east-1
VITE_AWS_S3_BUCKET=your-bucket-name
VITE_AWS_CLOUDFRONT_DOMAIN=your-cloudfront-domain.cloudfront.net

# 调试模式
VITE_DEBUG_MODE=true
```

### 后端配置

后端需要配置以下环境变量：

```bash
# AWS凭证
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key
AWS_REGION=us-east-1

# S3配置
S3_DEFAULT_BUCKET=your-bucket-name
S3_MAX_FILE_SIZE=20971520
S3_ALLOWED_FILE_TYPES=image/jpeg,image/png,image/gif,image/webp

# STS配置（可选，用于AssumeRole方案）
S3_UPLOAD_ROLE_ARN=arn:aws:iam::123456789012:role/S3UploadRole
```

## 安全考虑

### 1. 临时凭证安全

- ✅ 使用STS生成的临时凭证，自动过期
- ✅ 凭证有效期可配置（15分钟到12小时）
- ✅ 每个用户只能访问自己的目录
- ✅ 权限最小化，只有上传权限

### 2. 文件验证

- ✅ 严格的文件类型检查
- ✅ 文件大小限制
- ✅ 文件名安全检查
- ✅ 恶意文件检测

### 3. 用户隔离

- ✅ 每个用户有独立的上传目录
- ✅ 基于用户ID的路径隔离
- ✅ 无法访问其他用户的文件

## 错误处理

### 常见错误类型

1. **凭证过期**: `ExpiredToken`
   - 自动清除缓存并重新获取凭证
   - 提示用户重试上传

2. **权限不足**: `AccessDenied`
   - 检查IAM权限配置
   - 联系管理员

3. **存储桶不存在**: `NoSuchBucket`
   - 检查存储桶名称配置
   - 确认存储桶存在

4. **文件验证失败**: `ValidationError`
   - 检查文件类型和大小
   - 提供详细的错误信息

### 错误处理示例

```typescript
try {
  const result = await uploadFile();
  console.log('上传成功:', result);
} catch (error) {
  if (error.message.includes('ExpiredToken')) {
    // 凭证过期，重试
    await retryUpload();
  } else if (error.message.includes('AccessDenied')) {
    // 权限不足
    showError('没有上传权限，请联系管理员');
  } else {
    // 其他错误
    showError(`上传失败: ${error.message}`);
  }
}
```

## 性能优化

### 1. 凭证缓存

- 缓存有效的临时凭证，避免重复请求
- 自动检查凭证过期时间
- 提前5分钟刷新凭证

### 2. 文件压缩

```typescript
// 可选的图片压缩功能
const compressedFile = await s3DirectUploadService.compressImage(file, 0.8);
const result = await s3DirectUploadService.uploadFile(compressedFile);
```

### 3. 批量上传

```typescript
// 批量上传多个文件
const results = await s3DirectUploadService.uploadMultipleFiles(files, {
  onProgress: (fileIndex, progress) => {
    console.log(`文件 ${fileIndex + 1} 上传进度: ${progress.percentage}%`);
  },
  continueOnError: true
});
```

## 测试

### 1. 单元测试

```bash
npm run test -- src/services/stsService.test.ts
npm run test -- src/services/s3DirectUploadService.test.ts
```

### 2. 集成测试

访问 `/s3-test` 页面进行完整的功能测试：

- 测试获取上传策略
- 测试获取STS临时凭证
- 测试文件上传流程
- 测试错误处理

### 3. 性能测试

```bash
# 运行性能测试
npm run perf:test
```

## 监控和日志

### 1. 前端日志

```typescript
// 开启调试模式查看详细日志
console.log('🔑 获取STS临时凭证...');
console.log('📤 开始上传到S3...');
console.log('✅ 文件上传成功!');
```

### 2. 错误监控

```typescript
// 错误上报
try {
  await uploadFile();
} catch (error) {
  // 发送错误报告到监控系统
  errorReporting.captureException(error);
}
```

## 部署注意事项

### 1. CORS配置

确保S3存储桶配置了正确的CORS策略：

```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["PUT", "POST"],
    "AllowedOrigins": ["https://your-domain.com"],
    "ExposeHeaders": ["ETag"]
  }
]
```

### 2. CloudFront配置

- 配置CloudFront分发以提供更好的访问性能
- 设置适当的缓存策略
- 配置自定义域名

### 3. 生产环境配置

```bash
# 生产环境变量
NODE_ENV=production
VITE_API_BASE_URL=https://api.your-domain.com
VITE_DEBUG_MODE=false
```

## 故障排除

### 1. 上传失败

- 检查网络连接
- 验证AWS凭证配置
- 确认存储桶权限
- 查看浏览器控制台错误

### 2. 凭证问题

- 检查STS服务配置
- 验证IAM权限
- 确认凭证有效期

### 3. 文件访问问题

- 检查CloudFront配置
- 验证存储桶公共访问设置
- 确认文件路径正确

## 最佳实践

1. **安全第一**: 始终使用临时凭证，定期轮换
2. **用户体验**: 提供清晰的上传进度和错误提示
3. **性能优化**: 合理使用缓存和压缩
4. **错误处理**: 提供友好的错误信息和重试机制
5. **监控日志**: 记录关键操作和错误信息

## 总结

通过集成STS临时凭证的S3直接上传功能，我们实现了：

- ✅ 安全可靠的文件上传机制
- ✅ 高性能的直接上传体验
- ✅ 完善的错误处理和用户反馈
- ✅ 灵活的配置和扩展能力

这个解决方案既保证了安全性，又提供了良好的用户体验，是现代Web应用文件上传的最佳实践。