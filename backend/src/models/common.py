"""
通用模型和响应格式
"""
from typing import Any, Optional
from pydantic import BaseModel, Field, ConfigDict


class APIResponse(BaseModel):
    """标准API响应格式"""
    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "success": True,
                "message": "操作成功",
                "data": {},
                "error_code": None
            }
        }
    )
    
    success: bool = Field(..., description="请求是否成功")
    message: str = Field(..., description="响应消息")
    data: Optional[Any] = Field(None, description="响应数据")
    error_code: Optional[str] = Field(None, description="错误代码")


class ErrorResponse(BaseModel):
    """错误响应格式"""
    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "success": False,
                "message": "验证失败",
                "error_code": "VALIDATION_ERROR",
                "details": {
                    "field": "username",
                    "issue": "用户名格式不正确"
                }
            }
        }
    )
    
    success: bool = Field(default=False, description="请求是否成功")
    message: str = Field(..., description="错误消息")
    error_code: str = Field(..., description="错误代码")
    details: Optional[Any] = Field(None, description="错误详情")