"""
工具模块
提供异常处理、Cognito 集成等实用功能
"""

from .exceptions import (
    APIError,
    AuthenticationError,
    AuthorizationError,
    ValidationError,
    NotFoundError,
    ConflictError,
    ExternalServiceError,
    ServiceUnavailableError,
    RateLimitError,
    CognitoError,
    CognitoUserExistsError,
    CognitoUserNotFoundError,
    CognitoInvalidPasswordError,
    CognitoUserNotConfirmedError,
    CognitoInvalidTokenError,
    CognitoTokenExpiredError
)

from .cognito_exceptions import (
    map_cognito_error,
    handle_cognito_exception,
    handle_cognito_exception_async,
    get_cognito_error_details,
    is_retryable_cognito_error
)

__all__ = [
    # 基础异常类
    "APIError",
    "AuthenticationError", 
    "AuthorizationError",
    "ValidationError",
    "NotFoundError",
    "ConflictError",
    "ExternalServiceError",
    "ServiceUnavailableError",
    "RateLimitError",
    
    # Cognito 异常类
    "CognitoError",
    "CognitoUserExistsError",
    "CognitoUserNotFoundError", 
    "CognitoInvalidPasswordError",
    "CognitoUserNotConfirmedError",
    "CognitoInvalidTokenError",
    "CognitoTokenExpiredError",
    
    # Cognito 异常处理工具
    "map_cognito_error",
    "handle_cognito_exception",
    "handle_cognito_exception_async",
    "get_cognito_error_details",
    "is_retryable_cognito_error"
]