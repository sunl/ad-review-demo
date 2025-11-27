from strands import Agent
from strands.models import BedrockModel
from strands_tools import memory, use_agent
from .bedrock_config import get_model_config
from .strands_text_extraction_agent import run_text_extraction
from .strands_review_agent import review_advertisement_text

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import Dict, Any
from datetime import datetime, timezone


app = FastAPI(title="Strands Agent Server", version="1.0.0")

# Create Bedrock model instance for vision tasks
model_config = get_model_config()
model = model_config["text_model"]  
bedrock_model = BedrockModel(
    model_id=model
)

# Initialize Strands agent with BedrockModel instance
manager_agent = Agent(
    model=bedrock_model,
    tools=[run_text_extraction, review_advertisement_text],
    system_prompt="""
    您是由Claude Sonnet 3.7 驱动的商品图广告词审核经理, 负责协调一个专家团队。
    您的团队中有二位可以作为工具使用的专家：
    
    1.run_text_extraction: 图片广告词提取专家, 具有图片下载, 广告词提取的能力
    2.review_advertisement_text: 广告词审核专家, 具有根据知识库中的法规对广告词进行审核的能力
    
    当面对根据复杂的图片广告词审核任务时: 
    1.将其分解为适当的子任务
    2.将子任务委派给最合适的专家

    始终有效协调工作, 最后结果的输出按以下格式:包含每一条广告语及对它的审核内容和建议, 每条广告词一行, 按顺序输出, 不要再进行额外的总结和分析. 格式为: - text: suggestion, 参考如下示例：

    - "SUPOR 苏泊尔": 品牌名称展示，符合规范
    - "想吃柴火饭": 表达消费者需求，无违规内容 
    - "全新球釜IH电饭煲SF40HC0028": 产品信息描述准确 
    - "来个不如球釜": 表述存在歧义，"不如"可能被理解为贬低性表述，不够准确和专业，建议修改为: "选择球釜", "体验球釜技术"，或其他更准确的正面表述
    """
    # 终有效协调工作, 不需要总结, 返回review_advertisement_text的结果即可.
)

class InvocationRequest(BaseModel):
    input: Dict[str, Any]

class InvocationResponse(BaseModel):
    output: Dict[str, Any]

@app.post("/invocations", response_model=InvocationResponse)
async def invoke_agent(request: InvocationRequest):
    try:
        image = request.input.get("image", "")
        if not image:
            raise HTTPException(
                status_code=400,
                detail="No image found in input. Please provide a 'image' key in the input."
            )
        category = request.input.get("category", "general")
        strictness = request.input.get("strictness", "medium")

        # Run the workflow
        print(f"\nStarting workflow for: {image}")
        print(f"Product category: {category}")
        print(f"Strictness level: {strictness}")

        complex_task = f"""
        根据以下产品图片, 审核图片上的广告词, 给出评估和建议
        图片链接: {image}
        产品类别: {category}
        审核严格程度: {strictness}
        """
        result = manager_agent(complex_task)
        response = {
            "message": result.message,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "model": "strands-agent",
        }

        return InvocationResponse(output=response)

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Agent processing failed: {str(e)}")


@app.get("/ping")
async def ping():
    # 使用更简洁的日志或者完全不记录ping请求
    return {"status": "healthy"}


if __name__ == "__main__":
    import uvicorn
    import logging
    
    # 配置日志，过滤掉 ping 请求的日志
    class PingFilter(logging.Filter):
        def filter(self, record):
            return "GET /ping" not in record.getMessage()
    
    # 获取 uvicorn 的访问日志记录器并添加过滤器
    access_logger = logging.getLogger("uvicorn.access")
    access_logger.addFilter(PingFilter())
    
    uvicorn.run(app, host="0.0.0.0", port=8080)


# print("Manager-Worker system with initialized")  

# # while True:
# print("\n" + "="*60)
# # image_url = input("\nImage URL > ")

# # if image_url.lower() in ["exit", "quit"]: 
# #     print("\nGoodbye! 👋")
# #     break

# # if not image_url.strip():
# #     continue

# # # Get additional options
# # product_category = input("Product category (default: general) > ").strip() or "general"

# # # Get strictness level
# # strictness = input("Strictness level (low/medium/high, default: medium) > ").strip() or "medium"

# image_url = "s3://your-bucket/ad-images/2.jpeg"
# product_category = "general"
# strictness = "medium"

# # Run the workflow
# print(f"\nStarting workflow for: {image_url}")
# print(f"Product category: {product_category}")
# print(f"Strictness level: {strictness}")

# complex_task = f"""
# 根据以下产品图片, 审核图片上的广告词, 给出评估和建议
# 图片链接: {image_url}
# 产品类别: {product_category}
# 审核严格程度: {strictness}
# """

# result = manager_agent(complex_task)
# print(f"✓ Review Result: {result}") 