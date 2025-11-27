"""
广告审核相关的 API 路由
"""

import logging
from fastapi import APIRouter, HTTPException, Depends, Request, status
from fastapi.responses import JSONResponse

from src.models.ad import AdReviewRequest, ReviewResult
from src.services.ad_review_service import AdReviewService
from src.utils.exceptions import (
    APIError, 
    AuthenticationError, 
    ValidationError,
    ExternalServiceError,
    ServiceUnavailableError
)
from src.middleware.auth import get_current_user

logger = logging.getLogger(__name__)

# 创建路由器
router = APIRouter(prefix="/ads", tags=["广告审核"])


@router.post(
    "/review",
    response_model=ReviewResult,
    status_code=status.HTTP_200_OK,
    summary="广告审核",
    description="提交广告内容进行审核，需要用户认证"
)
async def review_ad(
    review_request: AdReviewRequest,
    request: Request
) -> ReviewResult:
    """
    广告审核端点
    
    Args:
        review_request: 广告审核请求数据
        request: HTTP 请求对象，包含认证信息
        
    Returns:
        ReviewResult: 审核结果
        
    Raises:
        HTTPException: 审核失败时的错误信息
    """
    try:
        logger.info("Processing ad review request")
        
        # 从请求中获取当前用户信息（通过认证中间件）
        user_info = get_current_user(request)
        user_id = user_info.get("user_id")
        logger.info(f"******** user_id: {user_id}")
        if not user_id:
            logger.error("User ID not found in authenticated user info")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail={
                    "error": "INVALID_USER_INFO",
                    "message": "User information is invalid"
                }
            )
        
        # 从请求头中提取访问令牌
        authorization_header = request.headers.get("Authorization")
        if not authorization_header or not authorization_header.startswith("Bearer "):
            logger.error("Access token not found in request headers")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail={
                    "error": "MISSING_ACCESS_TOKEN",
                    "message": "Access token is required"
                }
            )
        
        access_token = authorization_header[7:]  # 移除 "Bearer " 前缀
        
        logger.info(f"Ad review request from user: {user_info.get('username')} (ID: {user_id})")
        
        # 使用异步上下文管理器创建广告审核服务
        async with AdReviewService() as ad_review_service:
            # 调用广告审核服务
            review_result = await ad_review_service.review_ad(
                review_request.ad_content, 
                user_id,
                access_token
            )
        
        logger.info(f"Ad review completed: {review_result.review_id} - {review_result.status}")
        return review_result
        
    except ValidationError as e:
        logger.warning(f"Validation error during ad review: {e.message}")
        raise HTTPException(
            status_code=e.status_code,
            detail={
                "error": e.error_code or "VALIDATION_ERROR",
                "message": e.message,
                "details": getattr(e, 'details', None)
            }
        )
    except ServiceUnavailableError as e:
        logger.error(f"Service unavailable during ad review: {e.message}")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "error": e.error_code or "SERVICE_UNAVAILABLE",
                "message": e.message,
                "details": getattr(e, 'details', None)
            }
        )
    except ExternalServiceError as e:
        logger.error(f"External service error during ad review: {e.message}")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail={
                "error": e.error_code or "EXTERNAL_SERVICE_ERROR",
                "message": e.message,
                "details": getattr(e, 'details', None)
            }
        )
    except AuthenticationError as e:
        logger.warning(f"Authentication error during ad review: {e.message}")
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
        logger.error(f"API error during ad review: {e.message}")
        raise HTTPException(
            status_code=e.status_code,
            detail={
                "error": e.error_code or "AD_REVIEW_ERROR",
                "message": e.message,
                "details": getattr(e, 'details', None)
            }
        )
    except Exception as e:
        logger.error(f"Unexpected error during ad review: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={
                "error": "INTERNAL_SERVER_ERROR",
                "message": "Ad review failed due to internal error"
            }
        )