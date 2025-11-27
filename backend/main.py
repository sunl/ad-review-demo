"""
广告审核后端系统主入口文件
基于 FastAPI 的用户管理和广告审核服务
"""

import logging
import logging.config
import sys
import time
from datetime import datetime, timezone
from typing import Dict, Any

from fastapi import FastAPI, Request, Response, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from contextlib import asynccontextmanager
from starlette.exceptions import HTTPException as StarletteHTTPException

from src.config.settings import get_settings
from src.middleware.auth import AuthMiddleware, get_current_user
from src.middleware.exception_handlers import (
    api_error_handler,
    validation_exception_handler,
    http_exception_handler,
    general_exception_handler
)
from src.routes.auth import router as auth_router
from src.routes.ads import router as ads_router
from src.routes.s3 import router as s3_router
from src.utils.exceptions import APIError


def setup_logging(settings) -> None:
    """
    配置应用程序日志系统
    
    Args:
        settings: 应用程序配置
    """
    log_config = {
        "version": 1,
        "disable_existing_loggers": False,
        "formatters": {
            "default": {
                "format": settings.log_format,
                "datefmt": "%Y-%m-%d %H:%M:%S"
            },
            "detailed": {
                "format": "%(asctime)s - %(name)s - %(levelname)s - %(filename)s:%(lineno)d - %(message)s",
                "datefmt": "%Y-%m-%d %H:%M:%S"
            }
        },
        "handlers": {
            "console": {
                "class": "logging.StreamHandler",
                "level": settings.log_level,
                "formatter": "default" if settings.is_production() else "detailed",
                "stream": sys.stdout
            }
        },
        "root": {
            "level": settings.log_level,
            "handlers": ["console"]
        },
        "loggers": {
            "uvicorn": {
                "level": "INFO",
                "handlers": ["console"],
                "propagate": False
            },
            "uvicorn.access": {
                "level": settings.access_log_level,
                "handlers": ["console"],
                "propagate": False
            },
            "fastapi": {
                "level": "INFO",
                "handlers": ["console"],
                "propagate": False
            }
        }
    }
    
    logging.config.dictConfig(log_config)


# 获取配置并设置日志
settings = get_settings()
setup_logging(settings)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    应用程序生命周期管理
    处理启动和关闭事件
    """
    # 启动时执行
    startup_time = time.time()
    logger.info("=" * 60)
    logger.info("广告审核后端系统启动中...")
    logger.info(f"环境: {settings.environment}")
    logger.info(f"调试模式: {settings.debug}")
    logger.info(f"主机: {settings.host}:{settings.port}")
    logger.info(f"日志级别: {settings.log_level}")
    logger.info(f"AWS 区域: {settings.aws_region}")
    logger.info(f"Bedrock Agent 服务 URL: {settings.bedrock_agent_runtime_url}")
    
    # 验证关键配置
    if not settings.cognito_user_pool_id:
        logger.warning("Cognito User Pool ID 未配置")
    if not settings.cognito_client_id:
        logger.warning("Cognito Client ID 未配置")
    
    # 设置应用程序状态
    app.state.startup_time = startup_time
    app.state.settings = settings
    
    logger.info(f"系统启动完成，耗时: {time.time() - startup_time:.2f}秒")
    logger.info("=" * 60)
    
    yield
    
    # 关闭时执行
    logger.info("=" * 60)
    logger.info("广告审核后端系统关闭中...")
    
    # 清理资源
    if hasattr(app.state, 'startup_time'):
        uptime = time.time() - app.state.startup_time
        logger.info(f"系统运行时间: {uptime:.2f}秒")
    
    logger.info("系统关闭完成")
    logger.info("=" * 60)


# 创建 FastAPI 应用实例
app = FastAPI(
    title="广告审核后端系统",
    description="基于 FastAPI 的用户管理和广告审核服务",
    version="0.1.0",
    docs_url="/docs" if not settings.is_production() else None,
    redoc_url="/redoc" if not settings.is_production() else None,
    openapi_url="/openapi.json" if not settings.is_production() else None,
    lifespan=lifespan,
    debug=settings.debug
)


def setup_middleware(app: FastAPI, settings) -> None:
    """
    配置应用程序中间件
    
    Args:
        app: FastAPI 应用实例
        settings: 应用程序配置
    """
    # 1. 信任主机中间件（安全）
    if settings.is_production():
        app.add_middleware(
            TrustedHostMiddleware,
            allowed_hosts=["*"]  # 生产环境中应该配置具体的主机名
        )
    
    # 2. GZIP 压缩中间件
    app.add_middleware(
        GZipMiddleware,
        minimum_size=1000
    )
    
    # 3. CORS 中间件
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["*"],
        expose_headers=["*"]
    )
    
    # 4. 认证中间件
    app.add_middleware(
        AuthMiddleware,
        exclude_paths=[
            "/",
            "/health",
            "/metrics",
            "/status",
            "/docs",
            "/redoc", 
            "/openapi.json",
            "/auth/register",
            "/auth/login",
            "/auth/refresh",
            # 添加带 API 前缀的路径
            "/api/v1/auth/register",
            "/api/v1/auth/login",
            "/api/v1/auth/refresh"
        ]
    )


def setup_exception_handlers(app: FastAPI) -> None:
    """
    配置全局异常处理器
    
    Args:
        app: FastAPI 应用实例
    """
    # 自定义 API 异常处理器
    app.add_exception_handler(APIError, api_error_handler)
    
    # 请求验证异常处理器
    app.add_exception_handler(RequestValidationError, validation_exception_handler)
    
    # HTTP 异常处理器
    app.add_exception_handler(StarletteHTTPException, http_exception_handler)
    
    # 通用异常处理器
    app.add_exception_handler(Exception, general_exception_handler)
    
    logger.info("全局异常处理器配置完成")


def setup_routes(app: FastAPI, settings) -> None:
    """
    配置应用程序路由
    
    Args:
        app: FastAPI 应用实例
        settings: 应用程序配置
    """
    # 使用 API 前缀（如果配置了）
    api_prefix = settings.api_prefix if hasattr(settings, 'api_prefix') else ""
    
    # 注册认证路由
    app.include_router(auth_router, prefix=api_prefix)
    
    # 注册广告审核路由
    app.include_router(ads_router, prefix=api_prefix)
    
    # 注册 S3 文件上传路由
    app.include_router(s3_router, prefix=api_prefix)
    
    logger.info(f"路由注册完成，API 前缀: {api_prefix or '无'}")


# 设置中间件
setup_middleware(app, settings)

# 设置异常处理器
setup_exception_handlers(app)

# 设置路由
setup_routes(app, settings)

# 系统监控和健康检查端点
@app.get("/")
async def root():
    """根路径端点"""
    return {
        "message": "广告审核后端系统运行正常",
        "service": "ad-review-backend",
        "version": "0.1.0",
        "status": "healthy",
        "timestamp": datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z')
    }


@app.get("/health")
async def health_check(request: Request):
    """
    健康检查端点
    提供系统健康状态信息
    """
    try:
        uptime = time.time() - request.app.state.startup_time if hasattr(request.app.state, 'startup_time') else 0
        
        health_data = {
            "status": "healthy",
            "service": "ad-review-backend",
            "version": "0.1.0",
            "timestamp": datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z'),
            "uptime_seconds": round(uptime, 2),
            "environment": settings.environment,
            "debug": settings.debug
        }
        
        return health_data
        
    except Exception as e:
        logger.error(f"Health check failed: {e}")
        return JSONResponse(
            status_code=503,
            content={
                "status": "unhealthy",
                "service": "ad-review-backend",
                "timestamp": datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z'),
                "error": str(e)
            }
        )


@app.get("/status")
async def status_check(request: Request):
    """
    详细状态检查端点
    提供更详细的系统状态信息
    """
    try:
        uptime = time.time() - request.app.state.startup_time if hasattr(request.app.state, 'startup_time') else 0
        
        status_data = {
            "service": "ad-review-backend",
            "version": "0.1.0",
            "status": "operational",
            "timestamp": datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z'),
            "uptime_seconds": round(uptime, 2),
            "environment": settings.environment,
            "configuration": {
                "debug": settings.debug,
                "host": settings.host,
                "port": settings.port,
                "log_level": settings.log_level,
                "aws_region": settings.aws_region,
                "agent_service_configured": bool(settings.bedrock_agent_runtime_url),
                "cognito_configured": bool(settings.cognito_user_pool_id and settings.cognito_client_id)
            },
            "dependencies": {
                "aws_cognito": "configured" if settings.cognito_user_pool_id else "not_configured",
                "agent_service": "configured" if settings.bedrock_agent_runtime_url else "not_configured"
            }
        }
        
        return status_data
        
    except Exception as e:
        logger.error(f"Status check failed: {e}")
        return JSONResponse(
            status_code=503,
            content={
                "service": "ad-review-backend",
                "status": "error",
                "timestamp": datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z'),
                "error": str(e)
            }
        )


@app.get("/metrics")
async def metrics(request: Request):
    """
    基础指标端点
    提供系统运行指标
    """
    try:
        uptime = time.time() - request.app.state.startup_time if hasattr(request.app.state, 'startup_time') else 0
        
        metrics_data = {
            "service": "ad-review-backend",
            "timestamp": datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z'),
            "metrics": {
                "uptime_seconds": round(uptime, 2),
                "memory_usage": "N/A",  # 可以添加实际的内存使用情况
                "cpu_usage": "N/A",     # 可以添加实际的 CPU 使用情况
                "active_connections": "N/A"  # 可以添加活跃连接数
            },
            "counters": {
                "total_requests": "N/A",  # 可以添加请求计数器
                "successful_requests": "N/A",
                "failed_requests": "N/A"
            }
        }
        
        return metrics_data
        
    except Exception as e:
        logger.error(f"Metrics collection failed: {e}")
        return JSONResponse(
            status_code=503,
            content={
                "service": "ad-review-backend",
                "status": "error",
                "timestamp": datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z'),
                "error": str(e)
            }
        )


@app.get("/protected")
async def protected_endpoint(request: Request):
    """受保护的端点示例"""
    user = get_current_user(request)
    return {
        "message": "Access granted",
        "user": {
            "user_id": user["user_id"],
            "username": user["username"],
            "email": user.get("email")
        }
    }


if __name__ == "__main__":
    import uvicorn
    
    settings = get_settings()
    uvicorn.run(
        "main:app",
        host=settings.host,
        port=settings.port,
        reload=settings.debug,
        log_level="info" if not settings.debug else "debug"
    )