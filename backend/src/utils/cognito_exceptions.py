"""
AWS Cognito 异常映射模块
将 AWS Cognito 异常转换为自定义 API 异常
"""

from typing import Dict, Type
from botocore.exceptions import ClientError
from .exceptions import (
    CognitoError,
    CognitoUserExistsError,
    CognitoUserNotFoundError,
    CognitoInvalidPasswordError,
    CognitoUserNotConfirmedError,
    CognitoInvalidTokenError,
    CognitoTokenExpiredError,
    AuthenticationError,
    ValidationError,
    ExternalServiceError
)


# Cognito 错误代码到异常类的映射
COGNITO_ERROR_MAPPING: Dict[str, Type[CognitoError]] = {
    # 用户相关错误
    "UsernameExistsException": CognitoUserExistsError,
    "UserNotFoundException": CognitoUserNotFoundError,
    "UserNotConfirmedException": CognitoUserNotConfirmedError,
    
    # 密码相关错误
    "InvalidPasswordException": CognitoInvalidPasswordError,
    "PasswordResetRequiredException": CognitoInvalidPasswordError,
    "TemporaryPasswordException": CognitoInvalidPasswordError,
    
    # 认证相关错误
    "NotAuthorizedException": AuthenticationError,
    "InvalidParameterException": ValidationError,
    
    # 令牌相关错误
    "TokenValidationException": CognitoInvalidTokenError,
    "ExpiredCodeException": CognitoTokenExpiredError,
    "CodeMismatchException": CognitoInvalidTokenError,
    
    # 其他常见错误
    "TooManyRequestsException": ValidationError,
    "LimitExceededException": ValidationError,
    "InvalidUserPoolConfigurationException": ExternalServiceError,
    "InternalErrorException": ExternalServiceError,
}


def map_cognito_error(error: ClientError) -> CognitoError:
    """
    将 AWS Cognito ClientError 映射为自定义异常
    
    Args:
        error: AWS Cognito ClientError 异常
        
    Returns:
        CognitoError: 映射后的自定义异常
    """
    error_code = error.response.get("Error", {}).get("Code", "UnknownError")
    error_message = error.response.get("Error", {}).get("Message", "Unknown error occurred")
    
    # 获取对应的异常类
    exception_class = COGNITO_ERROR_MAPPING.get(error_code)
    
    if exception_class:
        # 如果是直接的异常类映射
        if exception_class in [AuthenticationError, ValidationError, ExternalServiceError]:
            return exception_class(message=error_message)
        else:
            # 如果是 Cognito 特定异常
            return exception_class(message=error_message)
    else:
        # 未知错误，返回通用 Cognito 错误
        return CognitoError(
            message=error_message,
            cognito_error_code=error_code
        )


def handle_cognito_exception(func):
    """
    装饰器：自动处理 Cognito 异常
    将 Cognito ClientError 转换为自定义异常
    """
    def wrapper(*args, **kwargs):
        try:
            return func(*args, **kwargs)
        except ClientError as e:
            raise map_cognito_error(e)
    
    return wrapper


def handle_cognito_exception_async(func):
    """
    异步装饰器：自动处理 Cognito 异常
    将 Cognito ClientError 转换为自定义异常
    """
    async def wrapper(*args, **kwargs):
        try:
            return await func(*args, **kwargs)
        except ClientError as e:
            raise map_cognito_error(e)
    
    return wrapper


def get_cognito_error_details(error: ClientError) -> Dict[str, str]:
    """
    提取 Cognito 错误的详细信息
    
    Args:
        error: AWS Cognito ClientError 异常
        
    Returns:
        Dict: 包含错误详细信息的字典
    """
    error_response = error.response.get("Error", {})
    
    return {
        "aws_error_code": error_response.get("Code", "UnknownError"),
        "aws_error_message": error_response.get("Message", "Unknown error occurred"),
        "request_id": error.response.get("ResponseMetadata", {}).get("RequestId", ""),
        "http_status_code": str(error.response.get("ResponseMetadata", {}).get("HTTPStatusCode", 500))
    }


def is_retryable_cognito_error(error: ClientError) -> bool:
    """
    判断 Cognito 错误是否可重试
    
    Args:
        error: AWS Cognito ClientError 异常
        
    Returns:
        bool: 是否可重试
    """
    error_code = error.response.get("Error", {}).get("Code", "")
    
    # 可重试的错误类型
    retryable_errors = {
        "InternalErrorException",
        "ServiceUnavailableException",
        "ThrottlingException",
        "TooManyRequestsException"
    }
    
    return error_code in retryable_errors