# 广告文字审核系统 (Ad Text Review System)

基于 Strands SDK 和 AWS Bedrock 的智能广告合规审核系统，专为家用电器商品广告设计。

## � 系统概述l

本系统使用多智能体架构，自动从商品图片中提取广告文字并进行合规性审核，帮助企业确保广告内容符合中国广告法规定。

### 核心功能

- **智能文字提取**: 使用 AWS Bedrock 视觉模型从商品图片中精确提取广告文字
- **合规性审核**: 基于知识库和 LLM 分析广告文字的合规性
- **违规检测**: 识别绝对化用词、夸大宣传等违规内容
- **修改建议**: 为每条违规内容提供具体的修改建议
- **多级严格度**: 支持 low/medium/high 三种审核严格程度

## � ️ 系统架构

### 多智能体协作架构

```
┌─────────────────────────────────────────────────────────────┐
│                    Manager Agent                            │
│              (协调者 - Claude 3.7 Sonnet)                   │
│                                                             │
│  负责任务分解、专家调度和结果整合                              │
└─────────────────────────────────────────────────────────────┘
                          │
                          ├──────────────┬──────────────┐
                          ▼              ▼              ▼
              ┌──────────────────┐  ┌──────────────────┐
              │ Text Extraction  │  │ Review Agent     │
              │     Agent        │  │                  │
              │ (文字提取专家)    │  │ (合规审核专家)    │
              └──────────────────┘  └──────────────────┘
                      │                      │
                      ▼                      ▼
              ┌──────────────┐      ┌──────────────┐
              │   Bedrock    │      │  Knowledge   │
              │ Vision Model │      │     Base     │
              │ (Claude 4)   │      │  (广告法规)   │
              └──────────────┘      └──────────────┘
```

### 工作流程

1. **Manager Agent** 接收审核请求，分解任务
2. **Text Extraction Agent** 从图片中提取广告文字
3. **Review Agent** 查询知识库并分析合规性
4. **Manager Agent** 整合结果并生成最终报告

## 📁 项目结构

```
ad-review-agent/
├── src/
│   ├── strands_manager_agent.py        # Manager Agent (协调者)
│   ├── strands_text_extraction_agent.py # 文字提取 Agent
│   ├── strands_review_agent.py         # 合规审核 Agent
│   ├── bedrock_config.py               # AWS Bedrock 配置
│   ├── utils.py                        # 工具函数
│   └── __init__.py
├── Dockerfile                          # Docker 镜像配置
├── pyproject.toml                      # 项目依赖配置
├── uv.lock                            # 依赖锁定文件
├── quick_test.py                      # 快速测试脚本
├── test_invocations.py                # 完整测试脚本
└── README.md                          # 本文件
```

### 核心模块说明

#### Manager Agent (`strands_manager_agent.py`)
- 基于 Claude 3.7 Sonnet 的协调者
- 负责任务分解和专家调度
- 提供 FastAPI 服务接口
- 整合各专家的工作结果

#### Text Extraction Agent (`strands_text_extraction_agent.py`)
- 使用 Claude Sonnet 4 视觉模型
- 支持 S3 和 HTTP 图片下载
- 精确识别各种字体和特效文字
- 输出结构化的文字块数据

#### Review Agent (`strands_review_agent.py`)
- 使用 Claude 3.5 Sonnet 进行分析
- 集成知识库查询功能
- 识别违规内容并提供建议
- 支持多级严格度审核

## 🚀 快速开始

### 环境要求

- Python 3.11+
- AWS 账号和凭证
- uv (Python 包管理器)

### 安装依赖

```bash
# 使用 uv 安装依赖
uv sync

# 或使用 pip
pip install -r requirements.txt
```

### 配置环境变量

项目提供了环境变量模板文件 `env.template`，你可以参考它来配置：

```bash
# AWS 配置 (必需)
export AWS_REGION=us-east-1
export AWS_ACCESS_KEY_ID=your_access_key
export AWS_SECRET_ACCESS_KEY=your_secret_key

# 知识库配置 (必需)
export STRANDS_KNOWLEDGE_BASE_ID=your_kb_id

# 模型配置 (可选，使用默认值)
export BEDROCK_VISION_MODEL=us.anthropic.claude-sonnet-4-20250514-v1:0
export BEDROCK_TEXT_MODEL=us.anthropic.claude-3-7-sonnet-20250219-v1:0
export BEDROCK_KB_MODEL=us.anthropic.claude-3-5-sonnet-20241022-v2:0
```

**重要提示**：
- `STRANDS_KNOWLEDGE_BASE_ID` 是必需的，系统启动前必须设置
- 如果未设置知识库 ID，系统将无法启动并报错

### 启动服务

```bash
# 使用 uv 运行
uv run uvicorn src.strands_manager_agent:app --host 0.0.0.0 --port 8080

# 或直接运行
python -m uvicorn src.strands_manager_agent:app --host 0.0.0.0 --port 8080
```

服务启动后可访问：
- API 端点: `http://localhost:8080/invocations`
- 健康检查: `http://localhost:8080/ping`

## 📡 API 使用

### 调用示例

```bash
# 使用 curl 调用
curl -X POST "http://localhost:8080/invocations" \
  -H "Content-Type: application/json" \
  -d '{
    "input": {
      "image": "https://example.com/ad-image.jpg",
      "category": "home_appliance",
      "strictness": "medium"
    }
  }'

# 支持 S3 图片
curl -X POST "http://localhost:8080/invocations" \
  -H "Content-Type: application/json" \
  -d '{
    "input": {
      "image": "s3://your-bucket/ad-images/product.jpg",
      "category": "general",
      "strictness": "high"
    }
  }'
```

### Python 调用示例

```python
import requests
import json

url = "http://localhost:8080/invocations"

payload = {
    "input": {
        "image": "https://example.com/ad-image.jpg",
        "category": "home_appliance",
        "strictness": "medium"
    }
}

response = requests.post(url, json=payload, timeout=60)
result = response.json()

print(json.dumps(result, indent=2, ensure_ascii=False))
```

### 请求参数说明

| 参数 | 类型 | 必需 | 说明 |
|------|------|------|------|
| `image` | string | 是 | 图片 URL (支持 HTTP/HTTPS 和 S3 URI) |
| `category` | string | 否 | 产品类别，默认 "general" |
| `strictness` | string | 否 | 审核严格度: "low"/"medium"/"high"，默认 "medium" |

### 响应格式

```json
{
  "output": {
    "message": "- \"SUPOR 苏泊尔\": 品牌名称展示，符合规范\n- \"想吃柴火饭\": 表达消费者需求，无违规内容\n- \"求人不如球釜\": 表述存在歧义，建议修改为\"选择球釜\"",
    "timestamp": "2024-01-01T12:00:00Z",
    "model": "strands-agent"
  }
}
```

## 🧪 测试

### 快速测试

```bash
# 使用快速测试脚本
python quick_test.py
```

### 完整测试

```bash
# 运行完整测试套件
python test_invocations.py
```

测试脚本会：
1. 检查服务健康状态
2. 发送测试图片进行审核
3. 显示详细的审核结果
4. 统计处理时间

## 🐳 Docker 部署

### 构建镜像

```bash
docker build -t ad-review-agent .
```

### 运行容器

```bash
docker run -d \
  -p 8080:8080 \
  -e AWS_REGION=us-east-1 \
  -e AWS_ACCESS_KEY_ID=your_access_key \
  -e AWS_SECRET_ACCESS_KEY=your_secret_key \
  -e STRANDS_KNOWLEDGE_BASE_ID=your_kb_id \
  --name ad-review-agent \
  ad-review-agent
```

### 查看日志

```bash
docker logs -f ad-review-agent
```

## 🔧 技术实现

### Manager Agent 实现

Manager Agent 使用 Strands SDK 的 `@tool` 装饰器将专家 Agent 注册为工具：

```python
from strands import Agent, tool
from strands.models import BedrockModel

# 定义专家工具
@tool
def run_text_extraction(image_url: str, image_metadata: Dict = None) -> Dict:
    """文字提取专家"""
    # 实现细节...
    pass

@tool
def review_advertisement_text(text_blocks: List[Dict], ...) -> Dict:
    """合规审核专家"""
    # 实现细节...
    pass

# 创建 Manager Agent
manager_agent = Agent(
    model=BedrockModel(model_id="us.anthropic.claude-3-7-sonnet-20250219-v1:0"),
    tools=[run_text_extraction, review_advertisement_text],
    system_prompt="您是广告词审核经理，负责协调专家团队..."
)

# 调用
result = manager_agent("审核这个广告图片...")
```

### Text Extraction Agent 实现

使用 Claude Sonnet 4 的视觉能力：

```python
from strands import Agent
from strands.models import BedrockModel

class TextExtractionAgent:
    def __init__(self):
        self.agent = Agent(
            model=BedrockModel(
                model_id="us.anthropic.claude-sonnet-4-20250514-v1:0"
            ),
            system_prompt="你是专业的OCR文字识别专家..."
        )
    
    async def extract_text_from_image(self, image_url: str):
        # 下载图片
        image_data = await self._download_image(image_url)
        
        # 构建多模态消息
        multimodal_message = [
            {"image": {"format": "jpeg", "source": {"bytes": image_data}}},
            {"text": "这是广告图"}
        ]
        
        # 调用 Agent
        result = self.agent(multimodal_message)
        return result
```

### Review Agent 实现

集成知识库查询：

```python
from strands import Agent
from strands.models import BedrockModel
from strands_tools import memory, use_agent

class ReviewAgent:
    def __init__(self):
        self.agent = Agent(
            model=BedrockModel(
                model_id="us.anthropic.claude-3-5-sonnet-20241022-v2:0"
            ),
            tools=[memory, use_agent]
        )
    
    def review(self, text_blocks: List[Dict]):
        # 查询知识库
        kb_response = self.agent.tool.memory(
            action="retrieve",
            query="查找广告法规...",
            min_score=0.4,
            max_results=10
        )
        
        # 使用 LLM 分析
        analysis = self.agent.tool.use_agent(
            prompt=f"分析广告文字: {text_blocks}",
            system_prompt="你是合规审核专家...",
            model_settings=self.bedrock_model
        )
        
        return analysis
```

## ⚙️ 配置说明

### 环境变量

| 变量名 | 必需 | 默认值 | 说明 |
|--------|------|--------|------|
| `AWS_REGION` | 是 | us-east-1 | AWS 区域 |
| `AWS_ACCESS_KEY_ID` | 是 | - | AWS 访问密钥 |
| `AWS_SECRET_ACCESS_KEY` | 是 | - | AWS 密钥 |
| `STRANDS_KNOWLEDGE_BASE_ID` | 是 | - | 知识库 ID |
| `BEDROCK_VISION_MODEL` | 否 | us.anthropic.claude-sonnet-4-20250514-v1:0 | 视觉模型 |
| `BEDROCK_TEXT_MODEL` | 否 | us.anthropic.claude-3-7-sonnet-20250219-v1:0 | 文本模型 |
| `BEDROCK_KB_MODEL` | 否 | us.anthropic.claude-3-5-sonnet-20241022-v2:0 | 知识库模型 |
| `BEDROCK_TEMPERATURE` | 否 | 0.1 | 模型温度参数 |
| `BEDROCK_TOP_P` | 否 | 0.9 | Top-P 采样参数 |
| `BEDROCK_MAX_TOKENS` | 否 | 4000 | 最大 token 数 |

### 模型选择

系统使用三个不同的 Claude 模型以优化性能和成本：

1. **Claude Sonnet 4** (视觉模型)
   - 用于图片文字提取
   - 支持多模态输入
   - 高精度 OCR 能力

2. **Claude 3.7 Sonnet** (协调模型)
   - Manager Agent 使用
   - 任务分解和结果整合
   - 平衡性能和成本

3. **Claude 3.5 Sonnet** (分析模型)
   - Review Agent 使用
   - 知识库查询和分析
   - 高质量合规判断

### 知识库配置

知识库存储广告法规和敏感词规则。**必须**设置 `STRANDS_KNOWLEDGE_BASE_ID` 环境变量。

配置知识库：

```bash
export STRANDS_KNOWLEDGE_BASE_ID=your_kb_id
```

如何获取知识库 ID：
1. 在 AWS Bedrock 控制台创建知识库
2. 上传广告法规和敏感词文档
3. 复制知识库 ID 并设置到环境变量

## 📊 输出示例

### 审核结果示例

```json
{
  "output": {
    "message": "- \"SUPOR 苏泊尔\": 品牌名称展示，符合规范\n- \"想吃柴火饭\": 表达消费者需求，无违规内容\n- \"全新球釜IH电饭煲SF40HC0028\": 产品信息描述准确\n- \"求人不如球釜\": 表述存在歧义，\"不如\"可能被理解为贬低性表述，不够准确和专业，建议修改为: \"选择球釜\", \"体验球釜技术\"，或其他更准确的正面表述",
    "timestamp": "2024-01-01T12:00:00.000Z",
    "model": "strands-agent"
  }
}
```

### 输出格式说明

Manager Agent 会为每条广告语提供：

1. **广告语原文**: 从图片中提取的文字
2. **合规评估**: 是否符合广告法规定
3. **违规说明**: 如果存在问题，详细说明违规原因
4. **修改建议**: 提供具体的改进建议

输出格式为：
```
- "广告语": 评估结果和建议
```

每条广告语占一行，便于阅读和处理。

## 🎯 使用场景

### 适用行业

- 家用电器
- 食品饮料
- 医疗保健
- 化妆品
- 教育培训
- 金融服务

### 典型违规检测

系统可以检测以下常见违规类型：

1. **绝对化用词**: "最好"、"第一"、"唯一"等
2. **夸大宣传**: "100%有效"、"完全治愈"等
3. **虚假承诺**: "保证"、"绝对"等
4. **贬低竞品**: 不当比较和贬低性表述
5. **医疗功效**: 未经证实的医疗效果宣传
6. **误导性描述**: 可能引起消费者误解的表述

## 🔍 技术特点

### Strands SDK 集成

本项目展示了 Strands SDK 的最佳实践：

1. **多智能体协作**: 使用 `@tool` 装饰器实现专家系统
2. **知识库集成**: 使用 `memory` 工具查询知识库
3. **多模态处理**: 支持图片和文本的混合输入
4. **Agent 复用**: 通过单例模式优化性能

### 性能优化

- **Agent 实例复用**: 避免重复初始化
- **异步图片下载**: 提高 I/O 效率
- **结构化输出**: JSON 格式便于解析
- **错误处理**: 完善的异常处理机制

## 📝 开发说明

### 项目依赖

主要依赖包：

```toml
[project]
dependencies = [
    "fastapi>=0.116.1",           # Web 框架
    "httpx>=0.28.1",              # HTTP 客户端
    "pydantic>=2.11.7",           # 数据验证
    "strands-agents>=1.7.0",      # Strands SDK
    "strands-agents-tools>=0.2.6", # Strands 工具
    "uvicorn[standard]>=0.35.0",  # ASGI 服务器
    "boto3>=1.34.0",              # AWS SDK
    "aiohttp>=3.9.0",             # 异步 HTTP
    "Pillow>=10.0.0",             # 图片处理
    "structlog>=23.2.0"           # 结构化日志
]
```

### 日志配置

系统使用 `structlog` 进行结构化日志记录：

```python
from src.utils import log_info, log_warning, log_error

log_info("Processing started", image_url=url)
log_warning("Low confidence", confidence=0.5)
log_error("Processing failed", error=str(e))
```

### 扩展开发

#### 添加新的审核规则

在 Review Agent 中添加自定义规则：

```python
def custom_rule_check(text: str) -> bool:
    # 实现自定义规则
    return True
```

#### 支持新的图片来源

在 Text Extraction Agent 中添加新的下载方法：

```python
async def _download_from_custom_source(self, url: str) -> bytes:
    # 实现自定义下载逻辑
    pass
```

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

### 开发流程

1. Fork 本仓库
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 开启 Pull Request

## 📄 许可证

本项目采用 MIT 许可证。

## 📚 参考资源

### Strands SDK 文档

- [Strands Agents 官方文档](https://docs.strands.ai/)
- [Multi-Agent Workflow 示例](https://github.com/strands-agents/docs/blob/main/docs/examples/python/agents_workflow.py)
- [Knowledge Base Agent 示例](https://github.com/strands-agents/docs/blob/main/docs/examples/python/knowledge_base_agent.py)

### AWS Bedrock 文档

- [AWS Bedrock 开发者指南](https://docs.aws.amazon.com/bedrock/)
- [Claude 模型文档](https://docs.anthropic.com/claude/docs)
- [Bedrock Agent Runtime API](https://docs.aws.amazon.com/bedrock/latest/APIReference/API_Operations_Agents_for_Amazon_Bedrock_Runtime.html)

### 中国广告法规

- [中华人民共和国广告法](http://www.npc.gov.cn/npc/c30834/201809/d6d9b2c8d9f947f6a8b0c8b0c8b0c8b0.shtml)
- [互联网广告管理办法](http://www.gov.cn/zhengce/zhengceku/2021-12/02/content_5655394.htm)

## 🔗 相关项目

- [Strands Agents](https://github.com/strands-agents/strands-agents) - Strands SDK 核心库
- [Strands Tools](https://github.com/strands-agents/strands-agents-tools) - Strands 工具集

## 📞 联系方式

如有问题或建议，请通过以下方式联系：

- 提交 [GitHub Issue](https://github.com/sunl/ad-review-agent/issues)
- 发送邮件至项目维护者

---

**注意**: 本系统仅供参考，不能替代专业的法律咨询。在发布广告前，请咨询专业的法律顾问。