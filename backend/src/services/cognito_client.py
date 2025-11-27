"""
AWS Cognito 客户端实现
封装与 AWS Cognito User Pool 的交互逻辑
"""

import json
import logging
import hmac
import hashlib
import base64
from typing import Dict, Optional
from datetime import datetime, timezone

import boto3
from botocore.exceptions import ClientError
import jwt
from jwt import PyJWKClient
from pydantic import BaseModel

from src.utils.exceptions import APIError, AuthenticationError, ValidationError
from src.utils.cognito_exceptions import map_cognito_error
from src.config.settings import get_settings

logger = logging.getLogger(__name__)


class CognitoTokens(BaseModel):
    """Cognito 令牌响应模型"""
    access_token: str
    refresh_token: str
    id_token: str
    token_type: str = "Bearer"
    expires_in: int


class CognitoUserInfo(BaseModel):
    """Cognito 用户信息模型"""
    user_id: str
    username: str
    email: str
    email_verified: bool
    status: str


class CognitoClient:
    """AWS Cognito User Pool 客户端"""
    
    def __init__(self):
        self.settings = get_settings()
        self.client = boto3.client(
            'cognito-idp',
            region_name=self.settings.aws_region,
            aws_access_key_id=self.settings.aws_access_key_id,
            aws_secret_access_key=self.settings.aws_secret_access_key
        )
        self.user_pool_id = self.settings.cognito_user_pool_id
        self.client_id = self.settings.cognito_client_id
        self.client_secret = self.settings.cognito_client_secret
        
        # JWT 验证客户端 - 配置 SSL 上下文
        try:
            import ssl
            import certifi
            import urllib3
            
            # 创建 SSL 上下文，使用 certifi 提供的证书
            ssl_context = ssl.create_default_context(cafile=certifi.where())
            
            # 创建带有SSL配置的HTTP适配器
            import requests
            from requests.adapters import HTTPAdapter
            from urllib3.util.ssl_ import create_urllib3_context
            
            # 创建自定义的urllib3 SSL上下文
            urllib3_ssl_context = create_urllib3_context()
            urllib3_ssl_context.load_verify_locations(cafile=certifi.where())
            
            # 创建PyJWKClient，并配置SSL验证
            self.jwks_client = PyJWKClient(
                f"https://cognito-idp.{self.settings.aws_region}.amazonaws.com/"
                f"{self.user_pool_id}/.well-known/jwks.json",
                ssl_context=ssl_context
            )
            
            logger.info("PyJWKClient initialized with SSL context using certifi certificates")
            
        except ImportError as e:
            # 如果 certifi 不可用，使用默认设置
            logger.warning(f"certifi or other SSL dependencies not available: {e}, using default SSL context")
            self.jwks_client = PyJWKClient(
                f"https://cognito-idp.{self.settings.aws_region}.amazonaws.com/"
                f"{self.user_pool_id}/.well-known/jwks.json"
            )
        except Exception as e:
            # 如果SSL配置失败，回退到默认配置
            logger.warning(f"Failed to configure SSL context: {e}, using default configuration")
            self.jwks_client = PyJWKClient(
                f"https://cognito-idp.{self.settings.aws_region}.amazonaws.com/"
                f"{self.user_pool_id}/.well-known/jwks.json"
            )
    
    def _calculate_secret_hash(self, username: str) -> Optional[str]:
        """
        计算 SECRET_HASH（如果配置了客户端密钥）
        
        Args:
            username: 用户名
            
        Returns:
            Optional[str]: SECRET_HASH 或 None
        """
        if not self.client_secret:
            return None
            
        message = username + self.client_id
        return base64.b64encode(
            hmac.new(
                self.client_secret.encode(),
                message.encode(),
                digestmod=hashlib.sha256
            ).digest()
        ).decode()
    
    async def _check_email_uniqueness(self, email: str) -> None:
        """
        检查邮箱是否已被使用
        
        Args:
            email: 要检查的邮箱地址
            
        Raises:
            ValidationError: 邮箱已被使用
        """
        try:
            # 使用 list_users 搜索具有相同邮箱的用户
            response = self.client.list_users(
                UserPoolId=self.user_pool_id,
                Filter=f'email = "{email}"',
                Limit=1
            )
            
            if response['Users']:
                existing_user = response['Users'][0]
                logger.warning(f"Email {email} already exists for user: {existing_user['Username']}")
                raise ValidationError(
                    status_code=409,
                    message=f"邮箱 {email} 已被使用",
                    error_code="EMAIL_ALREADY_EXISTS"
                )
                
        except ClientError as e:
            # 如果是权限问题或其他 AWS 错误，记录但不阻止注册
            logger.warning(f"Could not check email uniqueness: {e}")
        except ValidationError:
            # 重新抛出验证错误
            raise
        except Exception as e:
            logger.warning(f"Unexpected error checking email uniqueness: {e}")
    
    async def create_user(self, username: str, email: str, password: str) -> CognitoUserInfo:
        """
        创建新用户
        
        Args:
            username: 用户名
            email: 邮箱地址
            password: 密码
            
        Returns:
            CognitoUserInfo: 创建的用户信息
            
        Raises:
            ValidationError: 输入参数无效
            APIError: Cognito 服务错误
        """
        try:
            logger.info(f"Creating user: {username}")
            
            # 检查邮箱是否已存在
            await self._check_email_uniqueness(email)
            
            # 创建用户
            response = self.client.admin_create_user(
                UserPoolId=self.user_pool_id,
                Username=username,
                UserAttributes=[
                    {'Name': 'email', 'Value': email},
                    {'Name': 'email_verified', 'Value': 'true'}
                ],
                TemporaryPassword=password,
                MessageAction='SUPPRESS'  # 不发送欢迎邮件
            )
            
            # 设置永久密码
            self.client.admin_set_user_password(
                UserPoolId=self.user_pool_id,
                Username=username,
                Password=password,
                Permanent=True
            )
            
            user_info = response['User']
            
            return CognitoUserInfo(
                user_id=user_info['Username'],
                username=username,
                email=email,
                email_verified=True,
                status=user_info['UserStatus']
            )
            
        except ClientError as e:
            logger.error(f"Failed to create user {username}: {e}")
            raise map_cognito_error(e)
        except Exception as e:
            logger.error(f"Unexpected error creating user {username}: {e}")
            raise APIError(f"Failed to create user: {str(e)}", 500)
    
    async def authenticate_user(self, username: str, password: str) -> CognitoTokens:
        """
        用户认证
        
        Args:
            username: 用户名
            password: 密码
            
        Returns:
            CognitoTokens: 认证令牌
            
        Raises:
            AuthenticationError: 认证失败
            APIError: Cognito 服务错误
        """
        try:
            logger.info(f"Authenticating user: {username}")
            
            # 准备认证参数
            auth_params = {
                'USERNAME': username,
                'PASSWORD': password
            }
            
            # 添加 SECRET_HASH（如果需要）
            secret_hash = self._calculate_secret_hash(username)
            if secret_hash:
                auth_params['SECRET_HASH'] = secret_hash
            # logger.info(f'****************** user_pool_id: {self.user_pool_id}')
            # logger.info(f'****************** client_id: {self.client_id}')
            # logger.info(f'****************** username: {username}')
            # logger.info(f'****************** password: {password}')
            # logger.info(f'****************** secret_hash: {secret_hash}')
            response = self.client.admin_initiate_auth(
                UserPoolId=self.user_pool_id,
                ClientId=self.client_id,
                AuthFlow='ADMIN_USER_PASSWORD_AUTH',
                AuthParameters=auth_params
            )
            
            # 检查是否需要处理挑战（如新密码要求）
            if 'ChallengeName' in response:
                challenge_name = response['ChallengeName']
                if challenge_name == 'NEW_PASSWORD_REQUIRED':
                    logger.info(f"User {username} requires password change")
                    # 使用相同的密码完成新密码挑战
                    challenge_response = {
                        'USERNAME': username,
                        'NEW_PASSWORD': password
                    }
                    
                    if secret_hash:
                        challenge_response['SECRET_HASH'] = secret_hash
                    
                    response = self.client.admin_respond_to_auth_challenge(
                        UserPoolId=self.user_pool_id,
                        ClientId=self.client_id,
                        ChallengeName=challenge_name,
                        Session=response['Session'],
                        ChallengeResponses=challenge_response
                    )
                else:
                    raise AuthenticationError(f"Unsupported challenge: {challenge_name}")
            
            auth_result = response['AuthenticationResult']
            
            return CognitoTokens(
                access_token=auth_result['AccessToken'],
                refresh_token=auth_result['RefreshToken'],
                id_token=auth_result['IdToken'],
                expires_in=auth_result['ExpiresIn']
            )
            
        except ClientError as e:
            logger.error(f"Failed to authenticate user {username}: {e}")
            raise map_cognito_error(e)
        except Exception as e:
            logger.error(f"Unexpected error authenticating user {username}: {e}")
            raise APIError(f"Authentication failed: {str(e)}", 500)

    async def refresh_access_token(self, refresh_token: str, username: Optional[str] = None) -> CognitoTokens:
        """
        刷新访问令牌
        
        Args:
            refresh_token: 刷新令牌
            username: 用户名（如果需要 SECRET_HASH）
            
        Returns:
            CognitoTokens: 新的令牌
            
        Raises:
            AuthenticationError: 刷新令牌无效
            APIError: Cognito 服务错误
        """
        try:
            logger.info("Refreshing access token")
            
            # 如果没有提供用户名但需要 SECRET_HASH，尝试从刷新令牌中解析
            if self.client_secret and not username:
                try:
                    # 解码刷新令牌获取用户名（不验证签名）
                    decoded = jwt.decode(refresh_token, options={"verify_signature": False})
                    username = decoded.get('username') or decoded.get('cognito:username')
                    if not username:
                        # 尝试从其他字段获取用户名
                        username = decoded.get('sub') or decoded.get('aud')
                    logger.info(f"Extracted username from refresh token: {username}")
                except Exception as e:
                    logger.warning(f"Could not extract username from refresh token: {e}")
                    # 如果无法提取用户名，尝试不使用 SECRET_HASH
                    logger.info("Attempting refresh without SECRET_HASH")
            
            # 使用 InitiateAuth 而不是 AdminInitiateAuth 来刷新令牌
            auth_params = {
                'REFRESH_TOKEN': refresh_token
            }
            
            # 添加 SECRET_HASH（如果需要且有用户名）
            if self.client_secret and username:
                secret_hash = self._calculate_secret_hash(username)
                if secret_hash:
                    auth_params['SECRET_HASH'] = secret_hash
            
            response = self.client.initiate_auth(
                ClientId=self.client_id,
                AuthFlow='REFRESH_TOKEN_AUTH',
                AuthParameters=auth_params
            )
            
            auth_result = response['AuthenticationResult']
            
            return CognitoTokens(
                access_token=auth_result['AccessToken'],
                refresh_token=refresh_token,  # 刷新令牌通常保持不变
                id_token=auth_result.get('IdToken', ''),
                expires_in=auth_result['ExpiresIn']
            )
            
        except ClientError as e:
            logger.error(f"Failed to refresh token: {e}")
            raise map_cognito_error(e)
        except Exception as e:
            logger.error(f"Unexpected error refreshing token: {e}")
            raise APIError(f"Token refresh failed: {str(e)}", 500)
    
    async def revoke_token(self, access_token: str) -> bool:
        """
        撤销令牌
        
        Args:
            access_token: 访问令牌
            
        Returns:
            bool: 撤销是否成功
            
        Raises:
            APIError: Cognito 服务错误
        """
        try:
            logger.info("Revoking access token")
            
            # 从访问令牌中获取用户名
            decoded_token = jwt.decode(
                access_token, 
                options={"verify_signature": False}
            )
            username = decoded_token.get('username')
            
            if not username:
                raise AuthenticationError("Invalid token: username not found")
            
            # 全局登出用户（撤销所有令牌）
            self.client.admin_user_global_sign_out(
                UserPoolId=self.user_pool_id,
                Username=username
            )
            
            logger.info(f"Successfully revoked tokens for user: {username}")
            return True
            
        except ClientError as e:
            logger.error(f"Failed to revoke token: {e}")
            raise map_cognito_error(e)
        except jwt.DecodeError as e:
            logger.error(f"Invalid token format: {e}")
            raise AuthenticationError("Invalid token format")
        except Exception as e:
            logger.error(f"Unexpected error revoking token: {e}")
            raise APIError(f"Token revocation failed: {str(e)}", 500)
    
    async def verify_jwt_token(self, token: str) -> Dict:
        """
        验证 JWT 令牌
        
        Args:
            token: JWT 访问令牌
            
        Returns:
            Dict: 解码后的令牌信息
            
        Raises:
            AuthenticationError: 令牌无效或过期
            APIError: 验证过程中的错误
        """
        try:
            logger.debug("Verifying JWT token")
            
            # 获取令牌头部信息
            unverified_header = jwt.get_unverified_header(token)
            
            # 获取公钥
            signing_key = self.jwks_client.get_signing_key_from_jwt(token)
            
            # 验证令牌
            decoded_token = jwt.decode(
                token,
                signing_key.key,
                algorithms=['RS256'],
                audience=self.client_id,
                issuer=f"https://cognito-idp.{self.settings.aws_region}.amazonaws.com/{self.user_pool_id}"
            )
            
            # 检查令牌类型
            if decoded_token.get('token_use') != 'access':
                raise AuthenticationError("Invalid token type")
            
            # 检查过期时间
            exp = decoded_token.get('exp')
            if exp and datetime.fromtimestamp(exp, tz=timezone.utc) < datetime.now(timezone.utc):
                raise AuthenticationError("Token has expired")
            
            logger.debug(f"Token verified for user: {decoded_token.get('username')}")
            return decoded_token
            
        except jwt.ExpiredSignatureError:
            logger.warning("Token has expired")
            raise AuthenticationError("Token has expired")
        except jwt.InvalidTokenError as e:
            logger.warning(f"Invalid token: {e}")
            raise AuthenticationError(f"Invalid token: {str(e)}")
        except Exception as e:
            logger.error(f"Unexpected error verifying token: {e}")
            raise APIError(f"Token verification failed: {str(e)}", 500)
    
    async def get_user_info(self, access_token: str) -> CognitoUserInfo:
        """
        获取用户信息
        
        Args:
            access_token: 访问令牌
            
        Returns:
            CognitoUserInfo: 用户信息
            
        Raises:
            AuthenticationError: 令牌无效
            APIError: Cognito 服务错误
        """
        try:
            logger.debug("Getting user info from token")
            
            response = self.client.get_user(AccessToken=access_token)
            
            # 解析用户属性
            attributes = {attr['Name']: attr['Value'] for attr in response['UserAttributes']}
            
            return CognitoUserInfo(
                user_id=response['Username'],
                username=response['Username'],
                email=attributes.get('email', ''),
                email_verified=attributes.get('email_verified', 'false').lower() == 'true',
                status='CONFIRMED'  # 如果能获取到用户信息，说明用户已确认
            )
            
        except ClientError as e:
            logger.error(f"Failed to get user info: {e}")
            raise map_cognito_error(e)
        except Exception as e:
            logger.error(f"Unexpected error getting user info: {e}")
            raise APIError(f"Failed to get user info: {str(e)}", 500)