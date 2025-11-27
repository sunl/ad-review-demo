"""
用户相关的 Pydantic 模型
"""
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, EmailStr, Field, field_validator, ConfigDict
import re


class UserRegistration(BaseModel):
    """用户注册模型"""
    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "username": "testuser",
                "email": "test@example.com",
                "password": "TestPass123"
            }
        }
    )
    
    username: str = Field(..., min_length=3, max_length=50, description="用户名")
    email: EmailStr = Field(..., description="邮箱地址")
    password: str = Field(..., min_length=8, description="密码")

    @field_validator('username')
    @classmethod
    def validate_username(cls, v):
        """验证用户名格式"""
        if not re.match(r'^[a-zA-Z0-9_-]+$', v):
            raise ValueError('用户名只能包含字母、数字、下划线和连字符')
        return v

    @field_validator('password')
    @classmethod
    def validate_password(cls, v):
        """验证密码强度"""
        if len(v) < 8:
            raise ValueError('密码长度至少8位')
        if not re.search(r'[A-Z]', v):
            raise ValueError('密码必须包含至少一个大写字母')
        if not re.search(r'[a-z]', v):
            raise ValueError('密码必须包含至少一个小写字母')
        if not re.search(r'\d', v):
            raise ValueError('密码必须包含至少一个数字')
        return v


class UserLogin(BaseModel):
    """用户登录模型"""
    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "username": "testuser",
                "password": "TestPass123"
            }
        }
    )
    
    username: str = Field(..., description="用户名")
    password: str = Field(..., description="密码")


class TokenResponse(BaseModel):
    """令牌响应模型"""
    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
                "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
                "token_type": "bearer",
                "expires_in": 3600
            }
        }
    )
    
    access_token: str = Field(..., description="访问令牌")
    refresh_token: str = Field(..., description="刷新令牌")
    token_type: str = Field(default="bearer", description="令牌类型")
    expires_in: int = Field(..., description="过期时间（秒）")


class UserResponse(BaseModel):
    """用户响应模型"""
    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "user_id": "12345678-1234-1234-1234-123456789012",
                "username": "testuser",
                "email": "test@example.com",
                "status": "CONFIRMED",
                "created_at": "2024-01-01T00:00:00Z"
            }
        }
    )
    
    user_id: str = Field(..., description="用户ID")
    username: str = Field(..., description="用户名")
    email: str = Field(..., description="邮箱地址")
    status: str = Field(..., description="用户状态")
    created_at: Optional[datetime] = Field(None, description="创建时间")


class RefreshTokenRequest(BaseModel):
    """刷新令牌请求模型"""
    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
                "username": "testuser"
            }
        }
    )
    
    refresh_token: str = Field(..., description="刷新令牌")
    username: Optional[str] = Field(None, description="用户名（如果需要 SECRET_HASH）")