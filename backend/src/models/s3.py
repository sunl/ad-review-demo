"""
S3 相关的数据模型
"""

from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class S3UploadTokenRequest(BaseModel):
    """S3 上传临时 token 请求模型"""
    
    bucket_name: Optional[str] = Field(
        default=None,
        description="S3 存储桶名称，如果不提供则使用默认存储桶。注意：如果配置了加速终端节点，该存储桶必须启用传输加速功能"
    )
    object_prefix: Optional[str] = Field(
        default=None,
        description="对象前缀路径，如果不提供则使用配置的默认值。系统会自动在此前缀后添加用户ID作为子目录"
    )
    duration_seconds: Optional[int] = Field(
        default=3600,
        ge=900,  # 最少15分钟
        le=43200,  # 最多12小时
        description="临时凭证有效期（秒），范围：900-43200（15分钟-12小时），默认1小时"
    )
    
    class Config:
        json_schema_extra = {
            "example": {
                "bucket_name": "your-bucket-name",
                "object_prefix": "ad-images/",
                "duration_seconds": 3600
            }
        }


class S3Credentials(BaseModel):
    """S3 临时凭证模型"""
    
    access_key_id: str = Field(description="临时访问密钥 ID")
    secret_access_key: str = Field(description="临时秘密访问密钥")
    session_token: str = Field(description="会话令牌")
    expiration: datetime = Field(description="凭证过期时间")
    
    class Config:
        json_schema_extra = {
            "example": {
                "access_key_id": "ASIAIOSFODNN7EXAMPLE",
                "secret_access_key": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
                "session_token": "IQoJb3JpZ2luX2VjEPT//////////wEaCXVzLWVhc3QtMSJHMEUCIQD...",
                "expiration": "2024-01-01T13:00:00Z"
            }
        }


class S3UploadTokenResponse(BaseModel):
    """S3 上传临时 token 响应模型"""
    
    credentials: S3Credentials = Field(description="临时凭证信息")
    bucket_name: str = Field(description="S3 存储桶名称")
    region: str = Field(description="AWS 区域")
    object_prefix: str = Field(description="允许上传的对象前缀")
    upload_url: str = Field(description="S3 上传基础 URL。如果配置了加速终端节点，将使用 S3 传输加速 URL 格式；否则使用标准 S3 终端节点")
    expires_at: datetime = Field(description="凭证过期时间")
    
    class Config:
        json_schema_extra = {
            "example": {
                "credentials": {
                    "access_key_id": "ASIAIOSFODNN7EXAMPLE",
                    "secret_access_key": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
                    "session_token": "IQoJb3JpZ2luX2VjEPT//////////wEaCXVzLWVhc3QtMSJHMEUCIQD...",
                    "expiration": "2025-09-03T09:42:21Z"
                },
                "bucket_name": "your-bucket-name",
                "region": "us-east-1",
                "object_prefix": "ad-images/user123/",
                "upload_url": "https://your-bucket-name.s3-accelerate.amazonaws.com",
                "expires_at": "2025-09-03T09:42:21Z"
            }
        }


class S3UploadPolicy(BaseModel):
    """S3 上传策略模型"""
    
    allowed_file_types: list[str] = Field(
        default=["image/jpeg", "image/png", "image/gif", "image/webp"],
        description="允许的文件类型"
    )
    max_file_size: int = Field(
        default=5242880,  # 5MB
        description="最大文件大小（字节）"
    )
    allowed_extensions: list[str] = Field(
        default=[".jpg", ".jpeg", ".png", ".gif", ".webp"],
        description="允许的文件扩展名"
    )
    
    class Config:
        json_schema_extra = {
            "example": {
                "allowed_file_types": ["image/jpeg", "image/png", "image/gif", "image/webp"],
                "max_file_size": 5242880,
                "allowed_extensions": [".jpg", ".jpeg", ".png", ".gif", ".webp"]
            }
        }