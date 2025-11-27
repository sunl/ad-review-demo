"""
全局异常处理器模块
处理应用程序中的各种异常并返回统一的错误响应
"""

import logging
from typing import Dict, Any
from fastapi import Request, HTTPException, status
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException
from pydantic import ValidationError as PydanticValidationError

from ..utils.exceptions import APIError, ValidationError
from ..config.settings import get_settings

# 获取日志记录器
logger = logging.getLogger(__name__)
settings = get_settings()


async def api_error_handler(request: Request, exc: APIError) -> JSONResponse:
    """
    处理自定义 API 异常
    
    Args:
        request: FastAPI 请求对象
        exc: API 异常实例
        
    Returns:
        JSONResponse: 格式化的错误响应
    """
    logger.error(
        f"API Error: {exc.message} | "
        f"Status: {exc.status_code} | "
        f"Code: {exc.error_code} | "
        f"Path: {request.url.path} | "
        f"Method: {request.method}"
    )
    
    return JSONResponse(
        status_code=exc.status_code,
        content=exc.to_dict()
    )


async def http_exception_handler(request: Request, exc: HTTPException) -> JSONResponse:
    """
    处理 FastAPI HTTP 异常
    
    Args:
        request: FastAPI 请求对象
        exc: HTTP 异常实例
        
    Returns:
        JSONResponse: 格式化的错误响应
    """
    logger.warning(
        f"HTTP Exception: {exc.detail} | "
        f"Status: {exc.status_code} | "
        f"Path: {request.url.path} | "
        f"Method: {request.method}"
    )
    
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error": {
                "message": exc.detail,
                "code": f"HTTP_{exc.status_code}",
                "status_code": exc.status_code
            }
        }
    )


async def starlette_http_exception_handler(request: Request, exc: StarletteHTTPException) -> JSONResponse:
    """
    处理 Starlette HTTP 异常
    
    Args:
        request: FastAPI 请求对象
        exc: Starlette HTTP 异常实例
        
    Returns:
        JSONResponse: 格式化的错误响应
    """
    logger.warning(
        f"Starlette HTTP Exception: {exc.detail} | "
        f"Status: {exc.status_code} | "
        f"Path: {request.url.path} | "
        f"Method: {request.method}"
    )
    
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error": {
                "message": exc.detail,
                "code": f"HTTP_{exc.status_code}",
                "status_code": exc.status_code
            }
        }
    )


async def validation_exception_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    """
    处理请求验证异常
    
    Args:
        request: FastAPI 请求对象
        exc: 请求验证异常实例
        
    Returns:
        JSONResponse: 格式化的错误响应
    """
    logger.warning(
        f"Validation Error: {exc.errors()} | "
        f"Path: {request.url.path} | "
        f"Method: {request.method}"
    )
    
    # 格式化验证错误信息
    validation_errors = []
    for error in exc.errors():
        field_path = " -> ".join(str(loc) for loc in error["loc"])
        validation_errors.append({
            "field": field_path,
            "message": error["msg"],
            "type": error["type"]
        })
    
    validation_error = ValidationError(
        message="Request validation failed",
        details={"validation_errors": validation_errors}
    )
    
    return JSONResponse(
        status_code=validation_error.status_code,
        content=validation_error.to_dict()
    )


async def pydantic_validation_exception_handler(request: Request, exc: PydanticValidationError) -> JSONResponse:
    """
    处理 Pydantic 验证异常
    
    Args:
        request: FastAPI 请求对象
        exc: Pydantic 验证异常实例
        
    Returns:
        JSONResponse: 格式化的错误响应
    """
    logger.warning(
        f"Pydantic Validation Error: {exc.errors()} | "
        f"Path: {request.url.path} | "
        f"Method: {request.method}"
    )
    
    # 格式化验证错误信息
    validation_errors = []
    for error in exc.errors():
        field_path = " -> ".join(str(loc) for loc in error["loc"])
        validation_errors.append({
            "field": field_path,
            "message": error["msg"],
            "type": error["type"]
        })
    
    validation_error = ValidationError(
        message="Data validation failed",
        details={"validation_errors": validation_errors}
    )
    
    return JSONResponse(
        status_code=validation_error.status_code,
        content=validation_error.to_dict()
    )


async def general_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    """
    处理未捕获的通用异常
    
    Args:
        request: FastAPI 请求对象
        exc: 异常实例
        
    Returns:
        JSONResponse: 格式化的错误响应
    """
    logger.error(
        f"Unhandled Exception: {str(exc)} | "
        f"Type: {type(exc).__name__} | "
        f"Path: {request.url.path} | "
        f"Method: {request.method}",
        exc_info=True
    )
    
    # 在生产环境中隐藏详细错误信息
    if settings.is_production():
        error_message = "Internal server error"
        error_details = {}
    else:
        error_message = str(exc)
        error_details = {
            "exception_type": type(exc).__name__,
            "exception_args": list(exc.args) if exc.args else []
        }
    
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={
            "error": {
                "message": error_message,
                "code": "INTERNAL_SERVER_ERROR",
                "status_code": status.HTTP_500_INTERNAL_SERVER_ERROR,
                "details": error_details
            }
        }
    )


def get_exception_handlers() -> Dict[Any, Any]:
    """
    获取所有异常处理器的映射
    
    Returns:
        Dict: 异常类型到处理器函数的映射
    """
    return {
        APIError: api_error_handler,
        HTTPException: http_exception_handler,
        StarletteHTTPException: starlette_http_exception_handler,
        RequestValidationError: validation_exception_handler,
        PydanticValidationError: pydantic_validation_exception_handler,
        Exception: general_exception_handler,
    }


def setup_exception_handlers(app):
    """
    为 FastAPI 应用设置异常处理器
    
    Args:
        app: FastAPI 应用实例
    """
    exception_handlers = get_exception_handlers()
    
    for exception_type, handler in exception_handlers.items():
        app.add_exception_handler(exception_type, handler)
    
    logger.info("Exception handlers registered successfully")