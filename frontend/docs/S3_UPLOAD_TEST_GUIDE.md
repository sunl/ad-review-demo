# S3 上传功能测试指南

## 概述

本文档描述了基于 STS 临时凭证的 S3 直接上传功能的测试流程和验证方法。

## 已修复的问题

### 1. 认证令牌存储键不匹配 ✅
- **问题**: 登录页面使用错误的存储键保存令牌
- **修复**: 统一使用 `ad_review_access_token` 和 `ad_review_refresh_token`
- **影响文件**: 
  - `src/pages/Login.tsx`
  - `src/pages/SimpleLogin.tsx`
  - `src/App.tsx`

### 2. STS 服务 bucket_name 未定义错误 ✅
- **问题**: `getUploadToken` 方法尝试读取未定义的 `bucket_name`
- **修复**: 添加环境变量 `VITE_AWS_S3_BUCKET` 作为默认值
- **影响文件**: `src/services/stsService.ts`

### 3. S3 上传策略验证错误 ✅
- **问题**: `max_file_size` 属性访问失败
- **修复**: 完善了 STS 服务的错误处理和日志记录
- **影响文件**: `src/services/s3DirectUploadService.ts`

### 4. TypeScript 类型导入问题 ✅
- **问题**: `verbatimModuleSyntax` 模式下类型导入错误
- **修复**: 使用 `type` 关键字进行类型导入
- **影响文件**: `src/stores/uploadStore.ts`

## 功能架构

### 核心组件

1. **STS 服务** (`src/services/stsService.ts`)
   - 获取上传策略
   - 获取临时凭证
   - 凭证过期检查

2. **S3 直接上传服务** (`src/services/s3DirectUploadService.ts`)
   - 文件验证
   - 直接上传到 S3
   - 进度跟踪
   - 错误处理

3. **上传状态管理** (`src/stores/uploadStore.ts`)
   - 文件状态管理
   - 上传进度跟踪
   - 错误状态处理

4. **上传组件** (`src/components/Upload/S3DirectUpload.tsx`)
   - 文件选择界面
   - 上传进度显示
   - 结果展示

### API 接口

- `GET /api/v1/s3/upload-policy` - 获取上传策略
- `POST /api/v1/s3/upload-token` - 获取 STS 临时凭证

## 测试方法

### 1. 在线测试页面

访问应用中的测试页面：
- `/s3-test` - React 组件测试页面
- `/test-s3-upload.html` - 独立 HTML 测试页面

### 2. 调试工具

已创建的调试工具：
- `public/debug-tokens.html` - 令牌验证工具
- `public/debug-s3.html` - S3 API 测试工具
- `public/test-s3-upload.html` - 完整上传流程测试

### 3. 测试步骤

1. **认证测试**
   ```bash
   # 检查令牌存储
   localStorage.getItem('ad_review_access_token')
   localStorage.getItem('ad_review_refresh_token')
   ```

2. **API 测试**
   ```bash
   # 测试上传策略
   curl -H "Authorization: Bearer <token>" \
        http://localhost:8000/api/v1/s3/upload-policy

   # 测试 STS 凭证
   curl -X POST \
        -H "Authorization: Bearer <token>" \
        -H "Content-Type: application/json" \
        -d '{"object_prefix":"test/","duration_seconds":3600}' \
        http://localhost:8000/api/v1/s3/upload-token
   ```

3. **文件上传测试**
   - 选择图片文件（JPG、PNG、GIF、WebP）
   - 验证文件大小限制（< 5MB）
   - 检查上传进度
   - 验证 S3 路径和 CloudFront URL

## 环境配置

确保以下环境变量正确配置：

```env
# API Configuration
VITE_API_BASE_URL=http://localhost:8000
VITE_API_TIMEOUT=30000

# AWS Configuration
VITE_AWS_REGION=us-east-1
VITE_AWS_S3_BUCKET=sun-vir
VITE_AWS_CLOUDFRONT_DOMAIN=d20pgg0pixuzzy.cloudfront.net

# Application Configuration
VITE_DEBUG_MODE=true
```

## 常见问题排查

### 1. 认证失败
- 检查令牌是否正确存储
- 验证令牌格式和有效期
- 确认 API 基础 URL 配置

### 2. STS 凭证获取失败
- 检查后端 STS 服务是否正常
- 验证 AWS 配置
- 检查用户权限

### 3. 文件上传失败
- 验证文件类型和大小
- 检查 S3 存储桶权限
- 确认网络连接

### 4. 进度显示异常
- 检查上传组件状态管理
- 验证进度回调函数
- 确认 UI 更新逻辑

## 性能优化

1. **凭证缓存**: STS 凭证自动缓存，避免重复请求
2. **文件验证**: 客户端预验证，减少无效上传
3. **进度跟踪**: 实时进度反馈，提升用户体验
4. **错误重试**: 自动重试机制，提高成功率

## 安全考虑

1. **临时凭证**: 使用 STS 临时凭证，限制访问时间
2. **用户隔离**: 每个用户有独立的上传目录
3. **文件验证**: 严格的文件类型和大小限制
4. **权限控制**: 最小权限原则，仅允许必要操作

## 下一步计划

1. **批量上传**: 支持多文件同时上传
2. **断点续传**: 大文件上传中断恢复
3. **图片压缩**: 自动压缩优化存储
4. **上传历史**: 用户上传记录管理
5. **CDN 优化**: CloudFront 缓存策略优化