"""
简化的 S3 上传服务
直接使用用户凭证生成临时 token，无需 IAM 角色
"""

import json
import logging
from datetime import datetime, timezone

import boto3
from botocore.exceptions import ClientError, BotoCoreError

from src.config.settings import get_settings
from src.models.s3 import S3UploadTokenRequest, S3UploadTokenResponse, S3Credentials, S3UploadPolicy
from src.utils.exceptions import APIError, ExternalServiceError, ValidationError

logger = logging.getLogger(__name__)


class SimpleS3Service:
    """简化的 S3 服务类 - 直接使用用户凭证"""
    
    def __init__(self):
        """初始化服务"""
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
        default_bucket = getattr(self.settings, 's3_default_bucket', None)
        if not default_bucket:
            default_bucket = f"ad-review-uploads-{self.settings.environment}"
        return default_bucket
    
    def _validate_bucket_exists(self, bucket_name: str) -> bool:
        """验证 S3 存储桶是否存在"""
        try:
            self.s3_client.head_bucket(Bucket=bucket_name)
            return True
        except ClientError as e:
            error_code = e.response['Error']['Code']
            if error_code in ['404', '403']:
                logger.warning(f"S3 bucket '{bucket_name}' does not exist or no access")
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
    
    async def generate_upload_token(self, request: S3UploadTokenRequest, user_id: str) -> S3UploadTokenResponse:
        """生成 S3 上传临时凭证 (使用 GetSessionToken)"""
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
            
            # 调用 STS GetSessionToken 获取临时凭证
            logger.info("Calling STS get_session_token")
            
            response = self.sts_client.get_session_token(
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
            
            # 构建上传 URL - 优先使用加速终端节点
            s3_config = self.settings.get_s3_config()
            accelerate_endpoint = s3_config.get("accelerate_endpoint")
            
            if accelerate_endpoint:
                # 使用 S3 传输加速终端节点
                upload_url = f"https://{accelerate_endpoint}"
                logger.info(f"Using S3 Transfer Acceleration endpoint: {upload_url}")
            else:
                # 使用标准 S3 终端节点
                upload_url = f"https://{bucket_name}.s3.{self.settings.aws_region}.amazonaws.com"
                logger.info(f"Using standard S3 endpoint: {upload_url}")
            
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
            raise
        except ClientError as e:
            error_code = e.response['Error']['Code']
            error_message = e.response['Error']['Message']
            
            logger.error(f"AWS STS ClientError: {error_code} - {error_message}")
            
            if error_code == 'AccessDenied':
                raise ExternalServiceError(
                    message="Insufficient permissions to generate session token",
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
                    message="Failed to generate session token",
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
    
    def get_upload_policy(self) -> S3UploadPolicy:
        """获取上传策略信息"""
        s3_config = self.settings.get_s3_config()
        
        return S3UploadPolicy(
            allowed_file_types=s3_config.get("allowed_file_types", [
                "image/jpeg", "image/png", "image/gif", "image/webp"
            ]),
            max_file_size=s3_config.get("max_file_size", 10485760),
            allowed_extensions=[".jpg", ".jpeg", ".png", ".gif", ".webp"]
        )