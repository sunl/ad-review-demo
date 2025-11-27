"""
广告审核相关的 Pydantic 模型
"""
from datetime import datetime
from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field, HttpUrl, field_validator, ConfigDict
import re


class ReviewStatus(str, Enum):
    """审核状态枚举"""
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    PENDING = "PENDING"


class StrictnessLevel(str, Enum):
    """审核严格程度枚举"""
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"


class AdContent(BaseModel):
    """广告内容模型 - 基于AWS Bedrock Agent输入格式"""
    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "image": "s3://your-bucket-name/ad-images/1.jpeg",
                "category": "电饭煲",
                "strictness": "medium"
            }
        }
    )
    
    image: str = Field(..., description="广告图片S3路径或URL")
    category: str = Field(..., max_length=100, description="广告类别")
    strictness: StrictnessLevel = Field(default=StrictnessLevel.MEDIUM, description="审核严格程度")

    @field_validator('image')
    @classmethod
    def validate_image(cls, v):
        """验证图片路径格式"""
        if not v.strip():
            raise ValueError('图片路径不能为空')
        # 支持S3路径或HTTP(S)URL
        if not (v.startswith('s3://') or v.startswith('http://') or v.startswith('https://')):
            raise ValueError('图片路径必须是S3路径(s3://)或HTTP(S) URL')
        return v.strip()

    @field_validator('category')
    @classmethod
    def validate_category(cls, v):
        """验证类别格式"""
        if not v.strip():
            raise ValueError('广告类别不能为空')
        if len(v.strip()) < 2:
            raise ValueError('广告类别长度至少2个字符')
        return v.strip()


class ReviewResult(BaseModel):
    """审核结果模型"""
    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "review_id": "review_12345678",
                "status": "APPROVED",
                "reason": "广告内容符合平台规范",
                "confidence_score": 0.95,
                "reviewed_at": "2024-01-01T12:00:00Z",
                "user_id": "user_12345678"
            }
        }
    )
    
    review_id: str = Field(..., description="审核ID")
    status: ReviewStatus = Field(..., description="审核状态")
    reason: Optional[str] = Field(None, description="审核理由")
    confidence_score: Optional[float] = Field(None, ge=0.0, le=1.0, description="置信度分数")
    reviewed_at: datetime = Field(..., description="审核时间")
    user_id: str = Field(..., description="提交用户ID")

    @field_validator('confidence_score')
    @classmethod
    def validate_confidence_score(cls, v):
        """验证置信度分数"""
        if v is not None and (v < 0.0 or v > 1.0):
            raise ValueError('置信度分数必须在0.0到1.0之间')
        return v


class BedrockAgentResponse(BaseModel):
    """AWS Bedrock Agent 服务响应模型"""
    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "output": {
                    "message": {
                        "role": "assistant",
                        "content": [
                            {
                                "text": "审核结果文本内容"
                            }
                        ]
                    },
                    "timestamp": "2025-08-22T07:12:47.016917+00:00",
                    "model": "strands-agent"
                },
                "sessionId": "dfmeoagmreaklgmrkleafremoigrmtesogmtrskhmtkrlshma",
                "trace": {
                    "traceId": "ad-review-agent"
                }
            }
        }
    )
    
    output: dict = Field(..., description="Agent输出结果")
    sessionId: Optional[str] = Field(None, description="会话ID")
    trace: Optional[dict] = Field(None, description="追踪信息")

    @field_validator('output')
    @classmethod
    def validate_output(cls, v):
        """验证输出格式"""
        if not isinstance(v, dict):
            raise ValueError('输出必须是字典格式')
        
        # 检查Bedrock Agent响应的基本结构
        if 'message' not in v:
            raise ValueError('输出缺少必需字段: message')
        
        message = v.get('message', {})
        if not isinstance(message, dict):
            raise ValueError('message字段必须是字典格式')
        
        if 'content' not in message:
            raise ValueError('message缺少必需字段: content')
        
        return v


class AdReviewRequest(BaseModel):
    """广告审核请求模型"""
    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "ad_content": {
                    "title": "优质产品推广",
                    "description": "这是一个高质量的产品推广广告，符合平台规范要求。",
                    "image_url": "https://example.com/ad-image.jpg",
                    "target_url": "https://example.com/product"
                }
            }
        }
    )
    
    ad_content: AdContent = Field(..., description="广告内容")