# S3 默认对象前缀配置指南

## 概述

现在可以通过配置文件来指定 S3 上传的默认对象前缀，而不需要在每次 API 调用时都指定。

## 配置方式

### 1. 环境变量配置

在 `.env` 文件中添加以下配置：

```bash
# S3 默认对象前缀配置
S3_DEFAULT_OBJECT_PREFIX=uploads/  # 默认对象前缀
```

### 2. 支持的配置值

- **默认值**: `uploads/`
- **格式**: 字符串，建议以 `/` 结尾
- **示例值**:
  - `uploads/`
  - `ad-images/`
  - `user-content/`
  - `media/files/`

## 使用方式

### 1. 使用配置的默认前缀

当 API 请求中不指定 `object_prefix` 或设置为 `null` 时，系统会自动使用配置的默认值：

```json
{
  "bucket_name": "my-bucket",
  "object_prefix": null,  // 将使用配置的默认值
  "duration_seconds": 3600
}
```

### 2. 覆盖默认前缀

仍然可以在 API 请求中指定自定义的对象前缀来覆盖默认值：

```json
{
  "bucket_name": "my-bucket",
  "object_prefix": "custom-ads/",  // 覆盖默认配置
  "duration_seconds": 3600
}
```

## API 行为

### 请求示例

```http
POST /api/v1/s3/upload-token
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "object_prefix": null  // 使用配置的默认值
}
```

### 响应示例

```json
{
  "credentials": {
    "access_key_id": "ASIAIOSFODNN7EXAMPLE",
    "secret_access_key": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "session_token": "IQoJb3JpZ2luX2VjEPT//////////wEaCXVzLWVhc3QtMSJHMEUCIQD...",
    "expiration": "2025-08-27T15:33:56Z"
  },
  "bucket_name": "your-bucket-name",
  "region": "us-east-1",
  "object_prefix": "uploads/84483498-00c1-70e1-1250-907b0c652aab/",  // 配置的默认值 + 用户ID
  "upload_url": "https://your-bucket-name.s3.us-east-1.amazonaws.com",
  "expires_at": "2025-08-27T15:33:56Z"
}
```

## 优先级规则

1. **API 请求中的 `object_prefix`** (最高优先级)
2. **配置文件中的 `S3_DEFAULT_OBJECT_PREFIX`**
3. **代码中的硬编码默认值** `uploads/` (最低优先级)

## 路径结构

最终的 S3 对象路径结构为：
```
{object_prefix}{user_id}/{filename}
```

示例：
- 配置前缀: `ad-images/`
- 用户ID: `84483498-00c1-70e1-1250-907b0c652aab`
- 文件名: `photo.jpg`
- 最终路径: `ad-images/84483498-00c1-70e1-1250-907b0c652aab/photo.jpg`

## 测试验证

### 1. 单元测试

```bash
# 测试默认前缀逻辑
python -m pytest tests/unit/test_simple_s3_service.py::TestSimpleS3Service::test_object_prefix_logic_with_default_config -v

# 测试自定义前缀逻辑
python -m pytest tests/unit/test_simple_s3_service.py::TestSimpleS3Service::test_object_prefix_logic_with_custom_value -v
```

### 2. 功能测试

```bash
# 启动服务器
python main.py

# 运行功能测试
python examples/test_simple_s3_upload.py
```

## 配置示例

### 开发环境
```bash
S3_DEFAULT_OBJECT_PREFIX=dev-uploads/
```

### 生产环境
```bash
S3_DEFAULT_OBJECT_PREFIX=prod-content/
```

### 按功能分类
```bash
S3_DEFAULT_OBJECT_PREFIX=ad-review/images/
```

## 注意事项

1. **前缀格式**: 建议对象前缀以 `/` 结尾，系统会自动处理格式化
2. **用户隔离**: 系统会自动在前缀后添加用户ID来确保用户间的文件隔离
3. **向后兼容**: 现有的 API 调用方式完全兼容，不需要修改
4. **配置更新**: 修改配置后需要重启服务才能生效

## 相关文件

- **配置**: `src/config/settings.py`
- **服务**: `src/services/simple_s3_service.py`, `src/services/sts_service.py`
- **模型**: `src/models/s3.py`
- **测试**: `tests/unit/test_simple_s3_service.py`
- **示例**: `examples/test_simple_s3_upload.py`