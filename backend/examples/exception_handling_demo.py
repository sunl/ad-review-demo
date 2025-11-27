"""
异常处理系统演示
展示如何使用自定义异常和 Cognito 异常映射
"""

import asyncio
from botocore.exceptions import ClientError
from src.utils import (
    APIError,
    AuthenticationError,
    ValidationError,
    CognitoUserExistsError,
    map_cognito_error,
    handle_cognito_exception,
    handle_cognito_exception_async
)


def demo_basic_exceptions():
    """演示基础异常使用"""
    print("=== 基础异常演示 ===")
    
    # 创建基础 API 异常
    try:
        raise APIError(
            message="Something went wrong",
            status_code=500,
            error_code="DEMO_ERROR",
            details={"context": "demo"}
        )
    except APIError as e:
        print(f"捕获到 API 异常: {e.message}")
        print(f"状态码: {e.status_code}")
        print(f"错误代码: {e.error_code}")
        print(f"异常字典: {e.to_dict()}")
    
    print()
    
    # 创建认证异常
    try:
        raise AuthenticationError("Invalid credentials")
    except AuthenticationError as e:
        print(f"捕获到认证异常: {e.message}")
        print(f"状态码: {e.status_code}")
    
    print()
    
    # 创建验证异常
    try:
        raise ValidationError(
            message="Form validation failed",
            details={
                "validation_errors": [
                    {"field": "email", "message": "Invalid email format"},
                    {"field": "password", "message": "Password too short"}
                ]
            }
        )
    except ValidationError as e:
        print(f"捕获到验证异常: {e.message}")
        print(f"验证详情: {e.details}")


def demo_cognito_error_mapping():
    """演示 Cognito 错误映射"""
    print("=== Cognito 错误映射演示 ===")
    
    # 模拟 Cognito 用户已存在错误
    cognito_error = ClientError(
        {
            "Error": {
                "Code": "UsernameExistsException",
                "Message": "An account with the given email already exists."
            },
            "ResponseMetadata": {
                "RequestId": "demo-request-id",
                "HTTPStatusCode": 400
            }
        },
        "AdminCreateUser"
    )
    
    try:
        # 映射 Cognito 错误
        mapped_error = map_cognito_error(cognito_error)
        raise mapped_error
    except CognitoUserExistsError as e:
        print(f"捕获到 Cognito 用户存在异常: {e.message}")
        print(f"Cognito 错误代码: {e.cognito_error_code}")
        print(f"状态码: {e.status_code}")
    
    print()
    
    # 模拟未知 Cognito 错误
    unknown_error = ClientError(
        {
            "Error": {
                "Code": "UnknownCognitoError",
                "Message": "Unknown error occurred"
            }
        },
        "TestOperation"
    )
    
    try:
        mapped_error = map_cognito_error(unknown_error)
        raise mapped_error
    except Exception as e:
        print(f"捕获到未知 Cognito 错误: {e.message}")
        print(f"错误类型: {type(e).__name__}")


@handle_cognito_exception
def demo_cognito_decorator():
    """演示 Cognito 装饰器使用"""
    print("=== Cognito 装饰器演示 ===")
    
    # 模拟抛出 Cognito 错误
    cognito_error = ClientError(
        {
            "Error": {
                "Code": "NotAuthorizedException",
                "Message": "Incorrect username or password."
            }
        },
        "InitiateAuth"
    )
    
    raise cognito_error


@handle_cognito_exception_async
async def demo_async_cognito_decorator():
    """演示异步 Cognito 装饰器使用"""
    print("=== 异步 Cognito 装饰器演示 ===")
    
    # 模拟异步操作中的 Cognito 错误
    await asyncio.sleep(0.1)  # 模拟异步操作
    
    cognito_error = ClientError(
        {
            "Error": {
                "Code": "UserNotFoundException",
                "Message": "User does not exist."
            }
        },
        "AdminGetUser"
    )
    
    raise cognito_error


async def main():
    """主演示函数"""
    print("广告审核系统异常处理演示\n")
    
    # 演示基础异常
    demo_basic_exceptions()
    print()
    
    # 演示 Cognito 错误映射
    demo_cognito_error_mapping()
    print()
    
    # 演示装饰器
    try:
        demo_cognito_decorator()
    except AuthenticationError as e:
        print(f"装饰器捕获到认证异常: {e.message}")
    
    print()
    
    # 演示异步装饰器
    try:
        await demo_async_cognito_decorator()
    except Exception as e:
        print(f"异步装饰器捕获到异常: {e.message}")
        print(f"异常类型: {type(e).__name__}")
    
    print("\n演示完成！")


if __name__ == "__main__":
    asyncio.run(main())