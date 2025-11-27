"""
应用程序配置设置模块
使用 Pydantic 进行配置验证和类型检查
"""

from functools import lru_cache
from typing import List
from pydantic import Field, field_validator, ConfigDict
from pydantic_settings import BaseSettings, SettingsConfigDict
import os
from dotenv import load_dotenv

# 确保 .env 文件被加载
load_dotenv()


class Settings(BaseSettings):
    """应用程序配置类"""
    
    # 应用程序基础配置
    environment: str = Field(default="development", alias="ENVIRONMENT")
    debug: bool = Field(default=True, alias="DEBUG")
    host: str = Field(default="localhost", alias="HOST")
    port: int = Field(default=8000, alias="PORT")
    
    # CORS 配置 - 必须在 .env 文件中配置 ALLOWED_ORIGINS
    allowed_origins_raw: str = Field(default="", alias="ALLOWED_ORIGINS")
    
    # AWS Cognito 配置
    aws_region: str = Field(default="us-east-1", alias="AWS_REGION")
    aws_access_key_id: str = Field(default="", alias="AWS_ACCESS_KEY_ID")
    aws_secret_access_key: str = Field(default="", alias="AWS_SECRET_ACCESS_KEY")
    cognito_user_pool_id: str = Field(default="", alias="COGNITO_USER_POOL_ID")
    cognito_client_id: str = Field(default="", alias="COGNITO_CLIENT_ID")
    cognito_client_secret: str = Field(default="", alias="COGNITO_CLIENT_SECRET")
    
    # AWS Bedrock Agent 服务配置
    bedrock_agent_runtime_url: str = Field(default="", alias="BEDROCK_AGENT_RUNTIME_URL")
    bedrock_agent_qualifier: str = Field(default="DEFAULT", alias="BEDROCK_AGENT_QUALIFIER")
    bedrock_agent_session_id: str = Field(default="", alias="BEDROCK_AGENT_SESSION_ID")
    bedrock_agent_trace_id: str = Field(default="ad-review-agent", alias="BEDROCK_AGENT_TRACE_ID")
    agent_service_timeout: int = Field(default=30, alias="AGENT_SERVICE_TIMEOUT")
    agent_service_retry_count: int = Field(default=3, alias="AGENT_SERVICE_RETRY_COUNT")
    
    # 日志配置
    log_level: str = Field(default="INFO", alias="LOG_LEVEL")
    access_log_level: str = Field(default="INFO", alias="ACCESS_LOG_LEVEL")
    log_format: str = Field(
        default="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
        alias="LOG_FORMAT"
    )
    
    # JWT 配置
    jwt_algorithm: str = Field(default="RS256", alias="JWT_ALGORITHM")
    jwt_audience: str = Field(default="", alias="JWT_AUDIENCE")
    
    # API 配置
    api_prefix: str = Field(default="/api/v1", alias="API_PREFIX")
    max_request_size: int = Field(default=10485760, alias="MAX_REQUEST_SIZE")  # 10MB
    request_timeout: int = Field(default=30, alias="REQUEST_TIMEOUT")
    
    # S3 配置
    s3_default_bucket: str = Field(default="", alias="S3_DEFAULT_BUCKET")
    s3_accelerate_endpoint: str = Field(default="", alias="S3_ACCELERATE_ENDPOINT")
    s3_upload_role_arn: str = Field(default="", alias="S3_UPLOAD_ROLE_ARN")
    s3_default_object_prefix: str = Field(default="uploads/", alias="S3_DEFAULT_OBJECT_PREFIX")
    s3_max_file_size: int = Field(default=5242880, alias="S3_MAX_FILE_SIZE")  # 5MB
    s3_allowed_file_types: str = Field(
        default="image/jpeg,image/png,image/gif,image/webp",
        alias="S3_ALLOWED_FILE_TYPES"
    )
    
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        env_parse_none_str="",
        env_parse_enums=True,
        extra='ignore',
        env_nested_delimiter='__'
    )
    
    @property
    def allowed_origins(self) -> List[str]:
        """获取解析后的 CORS 允许源列表"""
        if not self.allowed_origins_raw.strip():
            return []
        return [origin.strip() for origin in self.allowed_origins_raw.split(",") if origin.strip()]
    
    def is_development(self) -> bool:
        """检查是否为开发环境"""
        return self.environment.lower() == "development"
    
    def is_production(self) -> bool:
        """检查是否为生产环境"""
        return self.environment.lower() == "production"
    
    def get_cognito_config(self) -> dict:
        """获取 Cognito 配置字典"""
        config = {
            "region": self.aws_region,
            "user_pool_id": self.cognito_user_pool_id,
            "client_id": self.cognito_client_id,
            "client_secret": self.cognito_client_secret,
        }
        
        # Validate required fields
        if not self.cognito_user_pool_id:
            raise ValueError("COGNITO_USER_POOL_ID is required but not set")
        if not self.cognito_client_id:
            raise ValueError("COGNITO_CLIENT_ID is required but not set")
            
        return config
    
    def get_agent_config(self) -> dict:
        """获取 Bedrock Agent 服务配置字典"""
        return {
            "runtime_url": self.bedrock_agent_runtime_url,
            "qualifier": self.bedrock_agent_qualifier,
            "session_id": self.bedrock_agent_session_id,
            "trace_id": self.bedrock_agent_trace_id,
            "timeout": self.agent_service_timeout,
            "retry_count": self.agent_service_retry_count,
        }
    
    def get_s3_config(self) -> dict:
        """获取 S3 配置字典"""
        return {
            "default_bucket": self.s3_default_bucket,
            "accelerate_endpoint": self.s3_accelerate_endpoint,
            "upload_role_arn": self.s3_upload_role_arn,
            "default_object_prefix": self.s3_default_object_prefix,
            "max_file_size": self.s3_max_file_size,
            "allowed_file_types": [
                file_type.strip() 
                for file_type in self.s3_allowed_file_types.split(",")
            ] if self.s3_allowed_file_types else []
        }


@lru_cache()
def get_settings() -> Settings:
    """
    获取应用程序配置实例
    使用 lru_cache 确保单例模式
    """
    return Settings()