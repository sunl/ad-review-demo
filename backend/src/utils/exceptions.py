"""
自定义异常类模块
定义系统中使用的各种异常类型
"""

from typing import Optional, Dict, Any
from fastapi import status


class APIError(Exception):
    """
    API 基础异常类
    所有自定义异常的基类
    """
    
    def __init__(
        self,
        message: str,
        status_code: int = status.HTTP_500_INTERNAL_SERVER_ERROR,
        error_code: Optional[str] = None,
        details: Optional[Dict[str, Any]] = None
    ):
        self.message = message
        self.status_code = status_code
        self.error_code = error_code or self.__class__.__name__.upper()
        self.details = details or {}
        super().__init__(self.message)
    
    def to_dict(self) -> Dict[str, Any]:
        """将异常转换为字典格式"""
        result = {
            "error": {
                "message": self.message,
                "code": self.error_code,
                "status_code": self.status_code
            }
        }
        if self.details:
            result["error"]["details"] = self.details
        return result


class AuthenticationError(APIError):
    """认证相关异常"""
    
    def __init__(
        self,
        message: str = "Authentication failed",
        error_code: Optional[str] = None,
        details: Optional[Dict[str, Any]] = None
    ):
        super().__init__(
            message=message,
            status_code=status.HTTP_401_UNAUTHORIZED,
            error_code=error_code or "AUTH_FAILED",
            details=details
        )


class AuthorizationError(APIError):
    """授权相关异常"""
    
    def __init__(
        self,
        message: str = "Access denied",
        error_code: Optional[str] = None,
        details: Optional[Dict[str, Any]] = None
    ):
        super().__init__(
            message=message,
            status_code=status.HTTP_403_FORBIDDEN,
            error_code=error_code or "ACCESS_DENIED",
            details=details
        )


class ValidationError(APIError):
    """数据验证异常"""
    
    def __init__(
        self,
        message: str = "Validation failed",
        error_code: Optional[str] = None,
        details: Optional[Dict[str, Any]] = None
    ):
        super().__init__(
            message=message,
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code=error_code or "VALIDATION_ERROR",
            details=details
        )


class NotFoundError(APIError):
    """资源未找到异常"""
    
    def __init__(
        self,
        message: str = "Resource not found",
        error_code: Optional[str] = None,
        details: Optional[Dict[str, Any]] = None
    ):
        super().__init__(
            message=message,
            status_code=status.HTTP_404_NOT_FOUND,
            error_code=error_code or "NOT_FOUND",
            details=details
        )


class ConflictError(APIError):
    """资源冲突异常"""
    
    def __init__(
        self,
        message: str = "Resource conflict",
        error_code: Optional[str] = None,
        details: Optional[Dict[str, Any]] = None
    ):
        super().__init__(
            message=message,
            status_code=status.HTTP_409_CONFLICT,
            error_code=error_code or "CONFLICT",
            details=details
        )


class ExternalServiceError(APIError):
    """外部服务调用异常"""
    
    def __init__(
        self,
        message: str = "External service error",
        error_code: Optional[str] = None,
        details: Optional[Dict[str, Any]] = None
    ):
        super().__init__(
            message=message,
            status_code=status.HTTP_502_BAD_GATEWAY,
            error_code=error_code or "EXTERNAL_SERVICE_ERROR",
            details=details
        )


class ServiceUnavailableError(APIError):
    """服务不可用异常"""
    
    def __init__(
        self,
        message: str = "Service temporarily unavailable",
        error_code: Optional[str] = None,
        details: Optional[Dict[str, Any]] = None
    ):
        super().__init__(
            message=message,
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            error_code=error_code or "SERVICE_UNAVAILABLE",
            details=details
        )


class RateLimitError(APIError):
    """请求频率限制异常"""
    
    def __init__(
        self,
        message: str = "Rate limit exceeded",
        error_code: Optional[str] = None,
        details: Optional[Dict[str, Any]] = None
    ):
        super().__init__(
            message=message,
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            error_code=error_code or "RATE_LIMIT_EXCEEDED",
            details=details
        )


# AWS Cognito 特定异常
class CognitoError(APIError):
    """AWS Cognito 服务异常基类"""
    
    def __init__(
        self,
        message: str,
        cognito_error_code: str,
        status_code: int = status.HTTP_400_BAD_REQUEST,
        details: Optional[Dict[str, Any]] = None
    ):
        super().__init__(
            message=message,
            status_code=status_code,
            error_code=f"COGNITO_{cognito_error_code}",
            details=details
        )
        self.cognito_error_code = cognito_error_code


class CognitoUserExistsError(CognitoError):
    """用户已存在异常"""
    
    def __init__(self, message: str = "User already exists"):
        super().__init__(
            message=message,
            cognito_error_code="USER_EXISTS",
            status_code=status.HTTP_409_CONFLICT
        )


class CognitoUserNotFoundError(CognitoError):
    """用户不存在异常"""
    
    def __init__(self, message: str = "User not found"):
        super().__init__(
            message=message,
            cognito_error_code="USER_NOT_FOUND",
            status_code=status.HTTP_404_NOT_FOUND
        )


class CognitoInvalidPasswordError(CognitoError):
    """密码无效异常"""
    
    def __init__(self, message: str = "Invalid password"):
        super().__init__(
            message=message,
            cognito_error_code="INVALID_PASSWORD",
            status_code=status.HTTP_400_BAD_REQUEST
        )


class CognitoUserNotConfirmedError(CognitoError):
    """用户未确认异常"""
    
    def __init__(self, message: str = "User not confirmed"):
        super().__init__(
            message=message,
            cognito_error_code="USER_NOT_CONFIRMED",
            status_code=status.HTTP_400_BAD_REQUEST
        )


class CognitoInvalidTokenError(CognitoError):
    """令牌无效异常"""
    
    def __init__(self, message: str = "Invalid token"):
        super().__init__(
            message=message,
            cognito_error_code="INVALID_TOKEN",
            status_code=status.HTTP_401_UNAUTHORIZED
        )


class CognitoTokenExpiredError(CognitoError):
    """令牌过期异常"""
    
    def __init__(self, message: str = "Token expired"):
        super().__init__(
            message=message,
            cognito_error_code="TOKEN_EXPIRED",
            status_code=status.HTTP_401_UNAUTHORIZED
        )