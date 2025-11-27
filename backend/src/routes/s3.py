"""
S3 相关的 API 路由
"""

import logging
from fastapi import APIRouter, HTTPException, Request, status
from fastapi.responses import JSONResponse

from src.models.s3 import (
    S3UploadTokenRequest,
    S3UploadTokenResponse,
    S3UploadPolicy
)
from src.services.sts_service import STSService
from src.services.simple_s3_service import SimpleS3Service
from src.utils.exceptions import (
    APIError,
    AuthenticationError,
    ValidationError,
    ExternalServiceError
)
from src.middleware.auth import get_current_user

logger = logging.getLogger(__name__)

# 创建路由器
router = APIRouter(prefix="/s3", tags=["S3 文件上传"])


@router.post(
    "/upload-token",
    response_model=S3UploadTokenResponse,
    status_code=status.HTTP_200_OK,
    summary="获取 S3 上传临时凭证",
    description="""生成用于前端直接上传文件到 S3 的临时凭证，需要用户认证。

**功能特性：**
- 支持 S3 传输加速终端节点，提升全球用户上传速度
- 自动为每个用户生成独立的对象前缀路径
- 临时凭证有效期可配置（15分钟-12小时）
- 如果配置了 S3_ACCELERATE_ENDPOINT，将优先使用加速终端节点

**上传 URL 格式：**
- 加速终端节点：`https://{bucket}.s3-accelerate.amazonaws.com`
- 标准终端节点：`https://{bucket}.s3.{region}.amazonaws.com`

**传输加速优势：**
- 全球用户上传速度提升 50-500%
- 自动选择最优网络路径
- 特别适合跨地区文件上传"""
)
async def get_upload_token(
    request_data: S3UploadTokenRequest,
    request: Request
) -> S3UploadTokenResponse:
    """
    获取 S3 上传临时凭证端点
    
    生成用于前端直接上传文件到 S3 的临时凭证。如果系统配置了 S3 传输加速终端节点，
    将优先使用加速 URL 以提升全球用户的上传速度。
    
    Args:
        request_data: 上传凭证请求数据，包含存储桶、前缀和有效期等信息
        request: HTTP 请求对象，包含认证信息
        
    Returns:
        S3UploadTokenResponse: 临时凭证信息，包含：
            - credentials: AWS 临时凭证
            - upload_url: S3 上传 URL（可能是加速终端节点）
            - bucket_name: 存储桶名称
            - object_prefix: 用户专属对象前缀
            - expires_at: 凭证过期时间
        
    Raises:
        HTTPException: 获取凭证失败时的错误信息
        
    Note:
        - 如果配置了 S3_ACCELERATE_ENDPOINT，返回的 upload_url 将使用传输加速格式
        - 对象前缀会自动添加用户ID，确保文件隔离
        - 临时凭证支持标准的 S3 API 操作
    """
    try:
        logger.info("Processing S3 upload token request")
        
        # 从请求中获取当前用户信息（通过认证中间件）
        user_info = get_current_user(request)
        user_id = user_info.get("user_id")
        
        if not user_id:
            logger.error("User ID not found in authenticated user info")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail={
                    "error": "INVALID_USER_INFO",
                    "message": "User information is invalid"
                }
            )
        
        logger.info(f"S3 upload token request from user: {user_info.get('username')} (ID: {user_id})")
        
        # 创建 STS 服务实例 (可以选择使用简化版本)
        # sts_service = STSService()  # 需要 IAM 角色
        sts_service = SimpleS3Service()  # 直接使用用户凭证
        
        # 生成上传凭证
        upload_token = await sts_service.generate_upload_token(request_data, user_id)
        
        logger.info(f"S3 upload token generated successfully for user: {user_id}")
        logger.info(f"Token expires at: {upload_token.expires_at}")
        
        return upload_token
        
    except ValidationError as e:
        logger.warning(f"Validation error during S3 upload token generation: {e.message}")
        raise HTTPException(
            status_code=e.status_code,
            detail={
                "error": e.error_code or "VALIDATION_ERROR",
                "message": e.message,
                "details": getattr(e, 'details', None)
            }
        )
    except ExternalServiceError as e:
        logger.error(f"External service error during S3 upload token generation: {e.message}")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail={
                "error": e.error_code or "EXTERNAL_SERVICE_ERROR",
                "message": e.message,
                "details": getattr(e, 'details', None)
            }
        )
    except AuthenticationError as e:
        logger.warning(f"Authentication error during S3 upload token generation: {e.message}")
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
        logger.error(f"API error during S3 upload token generation: {e.message}")
        raise HTTPException(
            status_code=e.status_code,
            detail={
                "error": e.error_code or "S3_TOKEN_ERROR",
                "message": e.message,
                "details": getattr(e, 'details', None)
            }
        )
    except Exception as e:
        logger.error(f"Unexpected error during S3 upload token generation: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={
                "error": "INTERNAL_SERVER_ERROR",
                "message": "Failed to generate S3 upload token due to internal error"
            }
        )


@router.get(
    "/upload-policy",
    response_model=S3UploadPolicy,
    status_code=status.HTTP_200_OK,
    summary="获取上传策略",
    description="获取文件上传的策略信息，包括允许的文件类型和大小限制"
)
async def get_upload_policy(request: Request) -> S3UploadPolicy:
    """
    获取上传策略端点
    
    Args:
        request: HTTP 请求对象，包含认证信息
        
    Returns:
        S3UploadPolicy: 上传策略信息
        
    Raises:
        HTTPException: 获取策略失败时的错误信息
    """
    try:
        logger.info("Processing S3 upload policy request")
        
        # 验证用户认证（虽然策略信息相对不敏感，但仍需要认证）
        user_info = get_current_user(request)
        
        logger.info(f"S3 upload policy request from user: {user_info.get('username')}")
        
        # 创建 STS 服务实例 (可以选择使用简化版本)
        # sts_service = STSService()  # 需要 IAM 角色
        sts_service = SimpleS3Service()  # 直接使用用户凭证
        
        # 获取上传策略
        upload_policy = sts_service.get_upload_policy()
        
        logger.info("S3 upload policy retrieved successfully")
        
        return upload_policy
        
    except AuthenticationError as e:
        logger.warning(f"Authentication error during S3 upload policy retrieval: {e.message}")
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
        logger.error(f"API error during S3 upload policy retrieval: {e.message}")
        raise HTTPException(
            status_code=e.status_code,
            detail={
                "error": e.error_code or "S3_POLICY_ERROR",
                "message": e.message
            }
        )
    except Exception as e:
        logger.error(f"Unexpected error during S3 upload policy retrieval: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={
                "error": "INTERNAL_SERVER_ERROR",
                "message": "Failed to get S3 upload policy due to internal error"
            }
        )