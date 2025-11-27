"""
AWS STS (Security Token Service) 服务
用于生成临时凭证供前端上传文件到 S3
"""

import json
import logging
from datetime import datetime, timezone
from typing import Optional

import boto3
from botocore.exceptions import ClientError, BotoCoreError

from src.config.settings import get_settings
from src.models.s3 import (
    S3UploadTokenRequest,
    S3UploadTokenResponse,
    S3Credentials,
    S3UploadPolicy
)
from src.utils.exceptions import (
    APIError,
    ExternalServiceError,
    ValidationError
)

logger = logging.getLogger(__name__)


class STSService:
    """AWS STS 服务类"""
    
    def __init__(self):
        """初始化 STS 服务"""
        self.settings = get_settings()
        self._sts_client = None
        self._s3_client = None
    
    @property
    def sts_client(self):
        """获取 STS 客户端（懒加载）"""
        if self._sts_client is None:
            try:
                self._sts_client = boto3.client(
                    'sts',
                    region_name=self.settings.aws_region,
                    aws_access_key_id=self.settings.aws_access_key_id,
                    aws_secret_access_key=self.settings.aws_secret_access_key
                )
                logger.info("STS client initialized successfully")
            except Exception as e:
                logger.error(f"Failed to initialize STS client: {e}")
                raise ExternalServiceError(
                    message="Failed to initialize AWS STS client",
                    error_code="STS_CLIENT_INIT_ERROR",
                    details={"error": str(e)}
                )
        return self._sts_client
    
    @property
    def s3_client(self):
        """获取 S3 客户端（懒加载）"""
        if self._s3_client is None:
            try:
                self._s3_client = boto3.client(
                    's3',
                    region_name=self.settings.aws_region,
                    aws_access_key_id=self.settings.aws_access_key_id,
                    aws_secret_access_key=self.settings.aws_secret_access_key
                )
                logger.info("S3 client initialized successfully")
            except Exception as e:
                logger.error(f"Failed to initialize S3 client: {e}")
                raise ExternalServiceError(
                    message="Failed to initialize AWS S3 client",
                    error_code="S3_CLIENT_INIT_ERROR",
                    details={"error": str(e)}
                )
        return self._s3_client
    
    def _get_default_bucket_name(self) -> str:
        """获取默认的 S3 存储桶名称"""
        # 可以从配置中获取，或者使用约定的命名
        default_bucket = getattr(self.settings, 's3_default_bucket', None)
        if not default_bucket:
            # 如果没有配置默认存储桶，可以基于项目名称生成
            default_bucket = f"ad-review-uploads-{self.settings.environment}"
        return default_bucket
    
    def _create_upload_policy(
        self, 
        bucket_name: str, 
        object_prefix: str,
        user_id: str
    ) -> dict:
        """
        创建 S3 上传策略
        
        Args:
            bucket_name: S3 存储桶名称
            object_prefix: 对象前缀
            user_id: 用户 ID
            
        Returns:
            dict: IAM 策略文档
        """
        # 为用户创建专属的路径前缀
        user_prefix = f"{object_prefix.rstrip('/')}/{user_id}/*"
        
        policy = {
            "Version": "2012-10-17",
            "Statement": [
                {
                    "Effect": "Allow",
                    "Action": [
                        "s3:PutObject",
                        "s3:PutObjectAcl"
                    ],
                    "Resource": f"arn:aws:s3:::{bucket_name}/{user_prefix}"
                },
                {
                    "Effect": "Allow",
                    "Action": [
                        "s3:ListBucket"
                    ],
                    "Resource": f"arn:aws:s3:::{bucket_name}",
                    "Condition": {
                        "StringLike": {
                            "s3:prefix": f"{object_prefix.rstrip('/')}/{user_id}/*"
                        }
                    }
                }
            ]
        }
        
        return policy
    
    def _validate_bucket_exists(self, bucket_name: str) -> bool:
        """
        验证 S3 存储桶是否存在
        
        Args:
            bucket_name: 存储桶名称
            
        Returns:
            bool: 存储桶是否存在
        """
        try:
            self.s3_client.head_bucket(Bucket=bucket_name)
            return True
        except ClientError as e:
            error_code = e.response['Error']['Code']
            if error_code == '404':
                logger.warning(f"S3 bucket '{bucket_name}' does not exist")
                return False
            elif error_code == '403':
                logger.warning(f"No permission to access S3 bucket '{bucket_name}'")
                return False
            else:
                logger.error(f"Error checking S3 bucket '{bucket_name}': {e}")
                raise ExternalServiceError(
                    message=f"Failed to validate S3 bucket: {bucket_name}",
                    error_code="S3_BUCKET_VALIDATION_ERROR",
                    details={"bucket": bucket_name, "error": str(e)}
                )
        except Exception as e:
            logger.error(f"Unexpected error validating S3 bucket '{bucket_name}': {e}")
            raise ExternalServiceError(
                message="Failed to validate S3 bucket",
                error_code="S3_BUCKET_VALIDATION_ERROR",
                details={"bucket": bucket_name, "error": str(e)}
            )
    
    async def generate_upload_token(
        self,
        request: S3UploadTokenRequest,
        user_id: str
    ) -> S3UploadTokenResponse:
        """
        生成 S3 上传临时凭证
        
        Args:
            request: 上传 token 请求
            user_id: 用户 ID
            
        Returns:
            S3UploadTokenResponse: 临时凭证响应
            
        Raises:
            ValidationError: 请求参数验证失败
            ExternalServiceError: AWS 服务调用失败
        """
        try:
            logger.info(f"Generating S3 upload token for user: {user_id}")
            
            # 确定存储桶名称
            bucket_name = request.bucket_name or self._get_default_bucket_name()
            
            # 验证存储桶是否存在
            if not self._validate_bucket_exists(bucket_name):
                raise ValidationError(
                    message=f"S3 bucket '{bucket_name}' does not exist or is not accessible",
                    error_code="INVALID_S3_BUCKET",
                    details={"bucket": bucket_name}
                )
            
            # 获取对象前缀，如果请求中没有提供则使用配置的默认值
            s3_config = self.settings.get_s3_config()
            object_prefix = request.object_prefix or s3_config.get("default_object_prefix", "uploads/")
            
            # 确保对象前缀以 / 结尾
            object_prefix = object_prefix.rstrip('/') + '/'
            
            # 创建上传策略
            policy = self._create_upload_policy(bucket_name, object_prefix, user_id)
            
            # 生成会话名称
            session_name = f"s3-upload-{user_id}-{int(datetime.now().timestamp())}"
            
            # 调用 STS 获取临时凭证
            logger.info(f"Calling STS assume_role for session: {session_name}")
            
            response = self.sts_client.assume_role(
                RoleArn=self._get_upload_role_arn(),
                RoleSessionName=session_name,
                Policy=json.dumps(policy),
                DurationSeconds=request.duration_seconds
            )
            
            credentials = response['Credentials']
            
            # 构建响应
            s3_credentials = S3Credentials(
                access_key_id=credentials['AccessKeyId'],
                secret_access_key=credentials['SecretAccessKey'],
                session_token=credentials['SessionToken'],
                expiration=credentials['Expiration'].replace(tzinfo=timezone.utc)
            )
            
            # 构建上传 URL
            upload_url = f"https://{bucket_name}.s3.{self.settings.aws_region}.amazonaws.com"
            
            # 用户专属前缀
            user_object_prefix = f"{object_prefix}{user_id}/"
            
            upload_response = S3UploadTokenResponse(
                credentials=s3_credentials,
                bucket_name=bucket_name,
                region=self.settings.aws_region,
                object_prefix=user_object_prefix,
                upload_url=upload_url,
                expires_at=s3_credentials.expiration
            )
            
            logger.info(f"S3 upload token generated successfully for user: {user_id}")
            return upload_response
            
        except ValidationError:
            # 重新抛出验证错误
            raise
        except ClientError as e:
            error_code = e.response['Error']['Code']
            error_message = e.response['Error']['Message']
            
            logger.error(f"AWS STS ClientError: {error_code} - {error_message}")
            
            if error_code == 'AccessDenied':
                raise ExternalServiceError(
                    message="Insufficient permissions to generate upload token",
                    error_code="STS_ACCESS_DENIED",
                    details={"aws_error": error_message}
                )
            elif error_code == 'InvalidParameterValue':
                raise ValidationError(
                    message="Invalid parameters for token generation",
                    error_code="STS_INVALID_PARAMETERS",
                    details={"aws_error": error_message}
                )
            else:
                raise ExternalServiceError(
                    message="Failed to generate upload token",
                    error_code="STS_SERVICE_ERROR",
                    details={"aws_error": error_message, "error_code": error_code}
                )
        except BotoCoreError as e:
            logger.error(f"AWS BotoCoreError: {e}")
            raise ExternalServiceError(
                message="AWS service connection error",
                error_code="AWS_CONNECTION_ERROR",
                details={"error": str(e)}
            )
        except Exception as e:
            logger.error(f"Unexpected error generating upload token: {e}")
            raise APIError(
                message="Failed to generate upload token",
                error_code="UPLOAD_TOKEN_GENERATION_ERROR",
                details={"error": str(e)}
            )
    
    def _get_upload_role_arn(self) -> str:
        """
        获取用于上传的 IAM 角色 ARN，如果不存在则自动创建
        
        Returns:
            str: IAM 角色 ARN
        """
        # 可以从配置中获取，或者使用约定的角色名称
        upload_role_arn = getattr(self.settings, 's3_upload_role_arn', None)
        
        if not upload_role_arn:
            # 如果没有配置，自动创建角色
            try:
                identity = self.sts_client.get_caller_identity()
                account_id = identity['Account']
                role_name = "AdReviewS3UploadRole"
                upload_role_arn = f"arn:aws:iam::{account_id}:role/{role_name}"
                
                # 尝试创建角色（如果不存在）
                self._ensure_upload_role_exists(role_name, account_id)
                
            except Exception as e:
                logger.error(f"Failed to get caller identity or create role: {e}")
                raise ExternalServiceError(
                    message="Failed to determine or create upload role ARN",
                    error_code="STS_IDENTITY_ERROR",
                    details={"error": str(e)}
                )
        
        return upload_role_arn
    
    def _ensure_upload_role_exists(self, role_name: str, account_id: str):
        """
        确保上传角色存在，如果不存在则创建
        
        Args:
            role_name: 角色名称
            account_id: AWS 账户 ID
        """
        try:
            import boto3
            iam_client = boto3.client(
                'iam',
                region_name=self.settings.aws_region,
                aws_access_key_id=self.settings.aws_access_key_id,
                aws_secret_access_key=self.settings.aws_secret_access_key
            )
            
            # 检查角色是否存在
            try:
                iam_client.get_role(RoleName=role_name)
                logger.info(f"Upload role {role_name} already exists")
                return
            except iam_client.exceptions.NoSuchEntityException:
                logger.info(f"Upload role {role_name} does not exist, creating...")
            
            # 创建信任策略
            trust_policy = {
                "Version": "2012-10-17",
                "Statement": [
                    {
                        "Effect": "Allow",
                        "Principal": {
                            "AWS": f"arn:aws:iam::{account_id}:root"
                        },
                        "Action": "sts:AssumeRole"
                    }
                ]
            }
            
            # 创建角色
            iam_client.create_role(
                RoleName=role_name,
                AssumeRolePolicyDocument=json.dumps(trust_policy),
                Description="Auto-created role for S3 upload functionality"
            )
            
            # 创建权限策略
            permission_policy = {
                "Version": "2012-10-17",
                "Statement": [
                    {
                        "Effect": "Allow",
                        "Action": [
                            "s3:PutObject",
                            "s3:PutObjectAcl"
                        ],
                        "Resource": "arn:aws:s3:::*/*"
                    },
                    {
                        "Effect": "Allow",
                        "Action": [
                            "s3:ListBucket"
                        ],
                        "Resource": "arn:aws:s3:::*"
                    }
                ]
            }
            
            # 附加权限策略
            iam_client.put_role_policy(
                RoleName=role_name,
                PolicyName="S3UploadPolicy",
                PolicyDocument=json.dumps(permission_policy)
            )
            
            logger.info(f"Successfully created upload role: {role_name}")
            
        except Exception as e:
            logger.warning(f"Failed to create upload role: {e}")
            # 如果创建失败，不抛出异常，让用户手动配置
            pass
    
    def get_upload_policy(self) -> S3UploadPolicy:
        """
        获取上传策略信息
        
        Returns:
            S3UploadPolicy: 上传策略
        """
        # 从配置中获取策略信息
        s3_config = self.settings.get_s3_config()
        
        return S3UploadPolicy(
            allowed_file_types=s3_config.get("allowed_file_types", [
                "image/jpeg", "image/png", "image/gif", "image/webp"
            ]),
            max_file_size=s3_config.get("max_file_size", 10485760),
            allowed_extensions=[".jpg", ".jpeg", ".png", ".gif", ".webp"]  # 可以后续也配置化
        )