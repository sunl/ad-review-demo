"""
用户服务业务逻辑
处理用户相关的业务逻辑，包括注册、登录、令牌管理等
"""

import logging
from typing import Optional
from datetime import datetime, timezone

from src.models.user import (
    UserRegistration, 
    UserLogin, 
    TokenResponse, 
    UserResponse,
    RefreshTokenRequest
)
from src.services.cognito_client import CognitoClient, CognitoTokens, CognitoUserInfo
from src.utils.exceptions import (
    APIError, 
    AuthenticationError, 
    ValidationError,
    ExternalServiceError
)

logger = logging.getLogger(__name__)


class UserService:
    """
    用户服务类
    处理用户相关的业务逻辑
    """
    
    def __init__(self, cognito_client: Optional[CognitoClient] = None):
        """
        初始化用户服务
        
        Args:
            cognito_client: Cognito 客户端实例，如果为 None 则创建新实例
        """
        self.cognito_client = cognito_client or CognitoClient()
    
    async def register(self, user_data: UserRegistration) -> UserResponse:
        """
        用户注册服务方法
        
        Args:
            user_data: 用户注册数据
            
        Returns:
            UserResponse: 注册成功的用户信息
            
        Raises:
            ValidationError: 输入数据验证失败
            APIError: 注册过程中的其他错误
        """
        try:
            logger.info(f"Starting user registration for username: {user_data.username}")
            
            # 调用 CognitoClient 创建用户
            cognito_user = await self.cognito_client.create_user(
                username=user_data.username,
                email=user_data.email,
                password=user_data.password
            )
            
            # 转换为 UserResponse 格式
            user_response = UserResponse(
                user_id=cognito_user.user_id,
                username=cognito_user.username,
                email=cognito_user.email,
                status=cognito_user.status,
                created_at=datetime.now(timezone.utc)
            )
            
            logger.info(f"User registration successful for username: {user_data.username}")
            return user_response
            
        except ValidationError:
            # 重新抛出验证错误
            raise
        except APIError:
            # 重新抛出 API 错误（包括 Cognito 错误）
            raise
        except Exception as e:
            logger.error(f"Unexpected error during user registration: {e}")
            raise APIError(
                message=f"Registration failed: {str(e)}",
                status_code=500,
                error_code="REGISTRATION_FAILED"
            )
    
    async def login(self, credentials: UserLogin) -> TokenResponse:
        """
        用户登录服务方法
        
        Args:
            credentials: 用户登录凭据
            
        Returns:
            TokenResponse: 认证令牌信息
            
        Raises:
            AuthenticationError: 认证失败
            APIError: 登录过程中的其他错误
        """
        try:
            logger.info(f"Starting user login for username: {credentials.username}")
            
            # 调用 CognitoClient 进行用户认证
            cognito_tokens = await self.cognito_client.authenticate_user(
                username=credentials.username,
                password=credentials.password
            )
            
            # 转换为 TokenResponse 格式
            token_response = TokenResponse(
                access_token=cognito_tokens.access_token,
                refresh_token=cognito_tokens.refresh_token,
                token_type=cognito_tokens.token_type.lower(),
                expires_in=cognito_tokens.expires_in
            )
            
            logger.info(f"User login successful for username: {credentials.username}")
            return token_response
            
        except AuthenticationError:
            # 重新抛出认证错误
            raise
        except APIError:
            # 重新抛出 API 错误
            raise
        except Exception as e:
            logger.error(f"Unexpected error during user login: {e}")
            raise APIError(
                message=f"Login failed: {str(e)}",
                status_code=500,
                error_code="LOGIN_FAILED"
            )
    
    async def refresh_token(self, refresh_token_request: RefreshTokenRequest) -> TokenResponse:
        """
        令牌刷新服务方法
        
        Args:
            refresh_token_request: 刷新令牌请求
            
        Returns:
            TokenResponse: 新的令牌信息
            
        Raises:
            AuthenticationError: 刷新令牌无效或过期
            APIError: 刷新过程中的其他错误
        """
        try:
            logger.info("Starting token refresh")
            
            # 调用 CognitoClient 刷新令牌
            cognito_tokens = await self.cognito_client.refresh_access_token(
                refresh_token=refresh_token_request.refresh_token,
                username=refresh_token_request.username
            )
            
            # 转换为 TokenResponse 格式
            token_response = TokenResponse(
                access_token=cognito_tokens.access_token,
                refresh_token=cognito_tokens.refresh_token,
                token_type=cognito_tokens.token_type.lower(),
                expires_in=cognito_tokens.expires_in
            )
            
            logger.info("Token refresh successful")
            return token_response
            
        except AuthenticationError:
            # 重新抛出认证错误
            raise
        except APIError:
            # 重新抛出 API 错误
            raise
        except Exception as e:
            logger.error(f"Unexpected error during token refresh: {e}")
            raise APIError(
                message=f"Token refresh failed: {str(e)}",
                status_code=500,
                error_code="TOKEN_REFRESH_FAILED"
            )
    
    async def logout(self, access_token: str) -> bool:
        """
        用户退出服务方法
        
        Args:
            access_token: 访问令牌
            
        Returns:
            bool: 退出是否成功
            
        Raises:
            AuthenticationError: 令牌无效
            APIError: 退出过程中的其他错误
        """
        try:
            logger.info("Starting user logout")
            
            # 调用 CognitoClient 撤销令牌
            success = await self.cognito_client.revoke_token(access_token)
            
            if success:
                logger.info("User logout successful")
            else:
                logger.warning("User logout completed but revocation may have failed")
            
            return success
            
        except AuthenticationError:
            # 重新抛出认证错误
            raise
        except APIError:
            # 重新抛出 API 错误
            raise
        except Exception as e:
            logger.error(f"Unexpected error during user logout: {e}")
            raise APIError(
                message=f"Logout failed: {str(e)}",
                status_code=500,
                error_code="LOGOUT_FAILED"
            )
    
    async def get_user_profile(self, access_token: str) -> UserResponse:
        """
        获取用户资料
        
        Args:
            access_token: 访问令牌
            
        Returns:
            UserResponse: 用户信息
            
        Raises:
            AuthenticationError: 令牌无效
            APIError: 获取用户信息过程中的错误
        """
        try:
            logger.info("Getting user profile")
            
            # 调用 CognitoClient 获取用户信息
            cognito_user = await self.cognito_client.get_user_info(access_token)
            
            # 转换为 UserResponse 格式
            user_response = UserResponse(
                user_id=cognito_user.user_id,
                username=cognito_user.username,
                email=cognito_user.email,
                status=cognito_user.status
            )
            
            logger.info(f"User profile retrieved for user: {cognito_user.username}")
            return user_response
            
        except AuthenticationError:
            # 重新抛出认证错误
            raise
        except APIError:
            # 重新抛出 API 错误
            raise
        except Exception as e:
            logger.error(f"Unexpected error getting user profile: {e}")
            raise APIError(
                message=f"Failed to get user profile: {str(e)}",
                status_code=500,
                error_code="GET_PROFILE_FAILED"
            )
    
    async def verify_user_token(self, access_token: str) -> dict:
        """
        验证用户令牌
        
        Args:
            access_token: 访问令牌
            
        Returns:
            dict: 解码后的令牌信息
            
        Raises:
            AuthenticationError: 令牌无效或过期
            APIError: 验证过程中的错误
        """
        try:
            logger.debug("Verifying user token")
            
            # 调用 CognitoClient 验证令牌
            decoded_token = await self.cognito_client.verify_jwt_token(access_token)
            
            logger.debug(f"Token verified for user: {decoded_token.get('username')}")
            return decoded_token
            
        except AuthenticationError:
            # 重新抛出认证错误
            raise
        except APIError:
            # 重新抛出 API 错误
            raise
        except Exception as e:
            logger.error(f"Unexpected error verifying token: {e}")
            raise APIError(
                message=f"Token verification failed: {str(e)}",
                status_code=500,
                error_code="TOKEN_VERIFICATION_FAILED"
            )