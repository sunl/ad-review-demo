"""
用户认证相关的 API 路由
"""

import logging
from fastapi import APIRouter, HTTPException, Depends, Request, status
from fastapi.responses import JSONResponse

from src.models.user import (
    UserRegistration,
    UserLogin,
    TokenResponse,
    UserResponse,
    RefreshTokenRequest
)
from src.services.user_service import UserService
from src.utils.exceptions import APIError, AuthenticationError, ValidationError
from src.middleware.auth import get_current_user

logger = logging.getLogger(__name__)

# 创建路由器
router = APIRouter(prefix="/auth", tags=["认证"])

# 用户服务实例
user_service = UserService()


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    summary="用户注册",
    description="创建新用户账户"
)
async def register_user(user_data: UserRegistration) -> UserResponse:
    """
    用户注册端点
    
    Args:
        user_data: 用户注册数据
        
    Returns:
        UserResponse: 注册成功的用户信息
        
    Raises:
        HTTPException: 注册失败时的错误信息
    """
    try:
        logger.info(f"Processing registration request for username: {user_data.username}")
        
        # 调用用户服务进行注册
        user_response = await user_service.register(user_data)
        
        logger.info(f"User registration successful for username: {user_data.username}")
        return user_response
        
    except ValidationError as e:
        logger.warning(f"Validation error during registration: {e.message}")
        raise HTTPException(
            status_code=e.status_code,
            detail={
                "error": e.error_code or "VALIDATION_ERROR",
                "message": e.message,
                "field": getattr(e, 'field', None)
            }
        )
    except APIError as e:
        logger.error(f"API error during registration: {e.message}")
        raise HTTPException(
            status_code=e.status_code,
            detail={
                "error": e.error_code or "REGISTRATION_ERROR",
                "message": e.message
            }
        )
    except Exception as e:
        logger.error(f"Unexpected error during registration: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={
                "error": "INTERNAL_SERVER_ERROR",
                "message": "Registration failed due to internal error"
            }
        )


@router.post(
    "/login",
    response_model=TokenResponse,
    status_code=status.HTTP_200_OK,
    summary="用户登录",
    description="用户身份验证并获取访问令牌"
)
async def login_user(credentials: UserLogin) -> TokenResponse:
    """
    用户登录端点
    
    Args:
        credentials: 用户登录凭据
        
    Returns:
        TokenResponse: 认证令牌信息
        
    Raises:
        HTTPException: 登录失败时的错误信息
    """
    try:
        logger.info(f"Processing login request for username: {credentials.username}")
        
        # 调用用户服务进行登录
        token_response = await user_service.login(credentials)
        
        logger.info(f"User login successful for username: {credentials.username}")
        return token_response
        
    except AuthenticationError as e:
        logger.warning(f"Authentication error during login: {e.message}")
        raise HTTPException(
            status_code=e.status_code,
            detail={
                "error": e.error_code or "AUTHENTICATION_ERROR",
                "message": e.message
            }
        )
    except ValidationError as e:
        logger.warning(f"Validation error during login: {e.message}")
        raise HTTPException(
            status_code=e.status_code,
            detail={
                "error": e.error_code or "VALIDATION_ERROR",
                "message": e.message
            }
        )
    except APIError as e:
        logger.error(f"API error during login: {e.message}")
        raise HTTPException(
            status_code=e.status_code,
            detail={
                "error": e.error_code or "LOGIN_ERROR",
                "message": e.message
            }
        )
    except Exception as e:
        logger.error(f"Unexpected error during login: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={
                "error": "INTERNAL_SERVER_ERROR",
                "message": "Login failed due to internal error"
            }
        )


@router.post(
    "/refresh",
    response_model=TokenResponse,
    status_code=status.HTTP_200_OK,
    summary="刷新令牌",
    description="使用刷新令牌获取新的访问令牌"
)
async def refresh_token(refresh_request: RefreshTokenRequest) -> TokenResponse:
    """
    令牌刷新端点
    
    Args:
        refresh_request: 刷新令牌请求
        
    Returns:
        TokenResponse: 新的令牌信息
        
    Raises:
        HTTPException: 刷新失败时的错误信息
    """
    try:
        logger.info("Processing token refresh request")
        
        # 调用用户服务进行令牌刷新
        token_response = await user_service.refresh_token(refresh_request)
        
        logger.info("Token refresh successful")
        return token_response
        
    except AuthenticationError as e:
        logger.warning(f"Authentication error during token refresh: {e.message}")
        raise HTTPException(
            status_code=e.status_code,
            detail={
                "error": e.error_code or "AUTHENTICATION_ERROR",
                "message": e.message
            }
        )
    except ValidationError as e:
        logger.warning(f"Validation error during token refresh: {e.message}")
        raise HTTPException(
            status_code=e.status_code,
            detail={
                "error": e.error_code or "VALIDATION_ERROR",
                "message": e.message
            }
        )
    except APIError as e:
        logger.error(f"API error during token refresh: {e.message}")
        raise HTTPException(
            status_code=e.status_code,
            detail={
                "error": e.error_code or "TOKEN_REFRESH_ERROR",
                "message": e.message
            }
        )
    except Exception as e:
        logger.error(f"Unexpected error during token refresh: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={
                "error": "INTERNAL_SERVER_ERROR",
                "message": "Token refresh failed due to internal error"
            }
        )


@router.post(
    "/logout",
    status_code=status.HTTP_200_OK,
    summary="用户退出",
    description="撤销用户的访问令牌和刷新令牌"
)
async def logout_user(request: Request) -> JSONResponse:
    """
    用户退出端点
    
    Args:
        request: HTTP 请求对象，包含认证信息
        
    Returns:
        JSONResponse: 退出结果
        
    Raises:
        HTTPException: 退出失败时的错误信息
    """
    try:
        logger.info("Processing logout request")
        
        # 从请求中获取当前用户信息（通过认证中间件）
        user_info = get_current_user(request)
        
        # 从请求头中提取访问令牌
        authorization = request.headers.get("Authorization")
        if not authorization or not authorization.startswith("Bearer "):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail={
                    "error": "MISSING_TOKEN",
                    "message": "Access token is required for logout"
                }
            )
        
        access_token = authorization.split(" ")[1]
        
        # 调用用户服务进行退出
        success = await user_service.logout(access_token)
        
        if success:
            logger.info(f"User logout successful for user: {user_info.get('username')}")
            return JSONResponse(
                status_code=status.HTTP_200_OK,
                content={
                    "message": "Logout successful",
                    "success": True
                }
            )
        else:
            logger.warning(f"Logout completed but token revocation may have failed for user: {user_info.get('username')}")
            return JSONResponse(
                status_code=status.HTTP_200_OK,
                content={
                    "message": "Logout completed",
                    "success": True,
                    "warning": "Token revocation may have failed"
                }
            )
        
    except AuthenticationError as e:
        logger.warning(f"Authentication error during logout: {e.message}")
        raise HTTPException(
            status_code=e.status_code,
            detail={
                "error": e.error_code or "AUTHENTICATION_ERROR",
                "message": e.message
            }
        )
    except HTTPException:
        # Re-raise HTTPException from get_current_user
        raise
    except APIError as e:
        logger.error(f"API error during logout: {e.message}")
        raise HTTPException(
            status_code=e.status_code,
            detail={
                "error": e.error_code or "LOGOUT_ERROR",
                "message": e.message
            }
        )
    except Exception as e:
        logger.error(f"Unexpected error during logout: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={
                "error": "INTERNAL_SERVER_ERROR",
                "message": "Logout failed due to internal error"
            }
        )


@router.get(
    "/profile",
    response_model=UserResponse,
    status_code=status.HTTP_200_OK,
    summary="获取用户资料",
    description="获取当前认证用户的资料信息"
)
async def get_user_profile(request: Request) -> UserResponse:
    """
    获取用户资料端点
    
    Args:
        request: HTTP 请求对象，包含认证信息
        
    Returns:
        UserResponse: 用户资料信息
        
    Raises:
        HTTPException: 获取失败时的错误信息
    """
    try:
        logger.info("Processing get user profile request")
        
        # 从请求中获取当前用户信息（通过认证中间件）
        user_info = get_current_user(request)
        
        # 从请求头中提取访问令牌
        authorization = request.headers.get("Authorization")
        if not authorization or not authorization.startswith("Bearer "):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail={
                    "error": "MISSING_TOKEN",
                    "message": "Access token is required"
                }
            )
        
        access_token = authorization.split(" ")[1]
        
        # 调用用户服务获取用户资料
        user_response = await user_service.get_user_profile(access_token)
        
        logger.info(f"User profile retrieved for user: {user_info.get('username')}")
        return user_response
        
    except AuthenticationError as e:
        logger.warning(f"Authentication error getting user profile: {e.message}")
        raise HTTPException(
            status_code=e.status_code,
            detail={
                "error": e.error_code or "AUTHENTICATION_ERROR",
                "message": e.message
            }
        )
    except HTTPException:
        # Re-raise HTTPException from get_current_user
        raise
    except APIError as e:
        logger.error(f"API error getting user profile: {e.message}")
        raise HTTPException(
            status_code=e.status_code,
            detail={
                "error": e.error_code or "PROFILE_ERROR",
                "message": e.message
            }
        )
    except Exception as e:
        logger.error(f"Unexpected error getting user profile: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={
                "error": "INTERNAL_SERVER_ERROR",
                "message": "Failed to get user profile due to internal error"
            }
        )