# 测试用例说明

## 启动服务器

首先启动 Strands Manager Agent 服务器：

```bash
uv run uvicorn src.strands_manager_agent:app --host 0.0.0.0 --port 8080
```

## 测试方法

### 1. Python 完整测试 (推荐)

运行完整的测试套件：

```bash
python test_invocations.py
```

这个测试会：
- 检查服务器是否运行
- 测试多个不同的图片和参数组合
- 显示详细的响应结果

### 2. Python 快速测试

运行单个快速测试：

```bash
python quick_test.py
```

### 3. Curl 命令测试

使用 curl 命令测试：

```bash
./test_curl.sh
```

或者手动执行：

```bash
# 测试 ping 接口
curl -X GET http://localhost:8080/ping

# 测试 invocations 接口
curl -X POST http://localhost:8080/invocations \
  -H "Content-Type: application/json" \
  -d '{
    "input": {
      "image": "https://your-bucket.s3.cn-northwest-1.amazonaws.com.cn/ad-review/1.jpeg",
      "category": "home_appliance",
      "strictness": "medium"
    }
  }'
```

## API 接口说明

### POST /invocations

请求格式：
```json
{
  "input": {
    "image": "图片URL或S3路径",
    "category": "产品类别 (可选，默认: general)",
    "strictness": "审核严格程度 (可选，默认: medium)"
  }
}
```

参数说明：
- `image`: 必需，图片的URL或S3路径
- `category`: 可选，产品类别 (general, home_appliance, food, etc.)
- `strictness`: 可选，审核严格程度 (low, medium, high)

响应格式：
```json
{
  "output": {
    "message": "审核结果详细信息",
    "timestamp": "2025-01-02T10:30:00Z",
    "model": "strands-agent"
  }
}
```

### GET /ping

健康检查接口，返回：
```json
{
  "status": "healthy"
}
```

## 测试图片

测试中使用的示例图片（请替换为你自己的图片URL）：
1. `https://your-bucket.s3.cn-northwest-1.amazonaws.com.cn/ad-review/1.jpeg` - 苏泊尔电饭煲广告
2. `https://your-bucket.s3.cn-northwest-1.amazonaws.com.cn/ad-review/2.jpeg` - 其他产品广告
3. `s3://your-bucket/ad-images/2.jpeg` - S3路径格式

## 预期结果

成功的响应应该包含：
- 提取的广告文字
- 合规性审核结果
- 违规项目和建议
- 审核时间戳

## 故障排除

如果测试失败，请检查：
1. 服务器是否正在运行 (访问 http://localhost:8080/ping)
2. 网络连接是否正常
3. 图片URL是否可访问
4. 环境变量是否正确设置