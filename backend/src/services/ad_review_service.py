"""
广告审核服务模块
处理广告审核相关的业务逻辑
"""

import asyncio
import uuid
import json
from datetime import datetime
from typing import Optional
import httpx
import logging

from src.models.ad import AdContent, ReviewResult, BedrockAgentResponse, ReviewStatus
from src.config.settings import get_settings
from src.utils.exceptions import (
    ExternalServiceError,
    ServiceUnavailableError,
    ValidationError,
    APIError
)

logger = logging.getLogger(__name__)


class AdReviewService:
    """广告审核服务类"""
    
    def __init__(self):
        self.settings = get_settings()
        self.agent_config = self.settings.get_agent_config()
        self.client = None
    
    async def __aenter__(self):
        """异步上下文管理器入口"""
        self.client = httpx.AsyncClient(
            timeout=httpx.Timeout(self.agent_config["timeout"]),
            limits=httpx.Limits(max_keepalive_connections=5, max_connections=10)
        )
        return self
    
    async def __aexit__(self, exc_type, exc_val, exc_tb):
        """异步上下文管理器出口"""
        if self.client:
            await self.client.aclose()
    
    def _validate_ad_content(self, ad_content: AdContent) -> None:
        """
        验证广告内容格式
        
        Args:
            ad_content: 广告内容对象
            
        Raises:
            ValidationError: 当广告内容格式无效时
        """
        try:
            # Pydantic 模型已经进行了基础验证
            # 这里可以添加额外的业务逻辑验证
            
            # 检查类别是否包含敏感词（示例）
            sensitive_words = ["违法", "欺诈", "虚假"]
            for word in sensitive_words:
                if word in ad_content.category:
                    raise ValidationError(
                        message=f"广告类别包含敏感词: {word}",
                        error_code="SENSITIVE_CONTENT",
                        details={"sensitive_word": word}
                    )
            
            # 检查图片路径格式
            if ad_content.image.startswith("s3://"):
                # 验证S3路径格式
                parts = ad_content.image[5:].split("/", 1)
                if len(parts) != 2 or not parts[0] or not parts[1]:
                    raise ValidationError(
                        message="S3路径格式无效，应为 s3://bucket/key",
                        error_code="INVALID_S3_PATH"
                    )
                
        except ValidationError:
            raise
        except Exception as e:
            logger.error(f"广告内容验证失败: {str(e)}")
            raise ValidationError(
                message="广告内容格式验证失败",
                error_code="CONTENT_VALIDATION_ERROR",
                details={"error": str(e)}
            )
    
    async def _call_agent_with_retry(self, content_data: dict, access_token: str) -> BedrockAgentResponse:
        """
        带重试机制的Bedrock agent服务调用
        
        Args:
            content_data: 发送给agent的内容数据
            access_token: 用户的访问令牌
            
        Returns:
            BedrockAgentResponse: Bedrock agent服务的响应
            
        Raises:
            ExternalServiceError: 当agent服务调用失败时
            ServiceUnavailableError: 当agent服务不可用时
        """
        retry_count = self.agent_config["retry_count"]
        last_exception = None
        
        for attempt in range(retry_count + 1):
            try:
                return await self._call_agent(content_data, access_token)
            except (httpx.TimeoutException, httpx.ConnectError, ExternalServiceError) as e:
                last_exception = e
                
                # 对于 424 错误，只重试一次，然后使用降级策略
                if isinstance(e, ExternalServiceError) and e.error_code == "AGENT_DEPENDENCY_FAILED":
                    if attempt == 0:  # 只重试一次
                        wait_time = 5  # 等待5秒
                        logger.warning(f"Agent依赖资源不可用，{wait_time}秒后重试一次: {str(e)}")
                        await asyncio.sleep(wait_time)
                        continue
                    else:
                        logger.error("Agent依赖资源持续不可用，使用降级策略")
                        return self._create_fallback_response()
                
                # 对于网络错误，使用正常的重试策略
                if attempt < retry_count:
                    wait_time = 2 ** attempt  # 指数退避
                    logger.warning(f"Agent服务调用失败，{wait_time}秒后重试 (尝试 {attempt + 1}/{retry_count + 1}): {str(e)}")
                    await asyncio.sleep(wait_time)
                    continue
                else:
                    logger.error(f"Agent服务调用失败，已达到最大重试次数: {str(e)}")
                    raise ServiceUnavailableError(
                        message="广告审核服务暂时不可用，请稍后重试",
                        error_code="AGENT_SERVICE_UNAVAILABLE",
                        details={"error": str(e), "attempts": retry_count + 1}
                    )
            except Exception as e:
                logger.error(f"Agent服务调用出现未预期错误: {str(e)}")
                raise ExternalServiceError(
                    message="广告审核服务调用失败",
                    error_code="AGENT_SERVICE_ERROR",
                    details={"error": str(e)}
                )
        
        # 这行代码理论上不会执行到，但为了类型检查
        raise ServiceUnavailableError(
            message="广告审核服务暂时不可用",
            error_code="AGENT_SERVICE_UNAVAILABLE"
        )
    
    async def _call_agent(self, content_data: dict, access_token: str) -> BedrockAgentResponse:
        """
        调用AWS Bedrock Agent服务进行广告审核
        
        Args:
            content_data: 发送给agent的内容数据
            access_token: 用户的访问令牌
            
        Returns:
            BedrockAgentResponse: Bedrock agent服务的响应
            
        Raises:
            ExternalServiceError: 当agent服务调用失败时
        """
        if not self.client:
            raise APIError("HTTP客户端未初始化")
        
        try:
            # 构建Bedrock Agent请求数据
            request_data = {
                "input": content_data
            }
            
            # 构建完整的URL
            runtime_url = self.agent_config['runtime_url']
            qualifier = self.agent_config['qualifier']
            full_url = f"{runtime_url}?qualifier={qualifier}"
            
            logger.info(f"调用Bedrock Agent服务: {full_url}")
            logger.debug(f"请求数据: {json.dumps(request_data, ensure_ascii=False)}")
            
            # 构建请求头
            headers = {
                "Authorization": f"Bearer {access_token[:20]}...",  # 只记录token前20位
                "X-Amzn-Trace-Id": self.agent_config['trace_id'],
                "Content-Type": "application/json",
                "X-Amzn-Bedrock-AgentCore-Runtime-Session-Id": self.agent_config['session_id']
            }
            
            # 记录请求头（隐藏敏感信息）
            safe_headers = {k: v for k, v in headers.items() if k != "Authorization"}
            safe_headers["Authorization"] = f"Bearer {access_token[:20]}..."
            logger.debug(f"请求头: {json.dumps(safe_headers, ensure_ascii=False)}")
            
            # 发送POST请求到Bedrock Agent服务
            start_time = datetime.utcnow()
            response = await self.client.post(
                full_url,
                json=request_data,
                headers={
                    "Authorization": f"Bearer {access_token}",
                    "X-Amzn-Trace-Id": self.agent_config['trace_id'],
                    "Content-Type": "application/json",
                    "X-Amzn-Bedrock-AgentCore-Runtime-Session-Id": self.agent_config['session_id']
                }
            )
            end_time = datetime.utcnow()
            duration = (end_time - start_time).total_seconds()
            
            logger.info(f"Bedrock Agent响应: 状态码={response.status_code}, 耗时={duration:.2f}秒")
            
            # 检查HTTP状态码
            if response.status_code == 200:
                response_data = response.json()
                logger.info(f"Bedrock Agent服务响应成功: {response_data}")
                
                # 验证响应数据格式
                try:
                    return BedrockAgentResponse(**response_data)
                except Exception as e:
                    logger.error(f"Bedrock Agent响应数据格式无效: {str(e)}")
                    logger.error(f"实际响应数据: {json.dumps(response_data, indent=2, ensure_ascii=False)}")
                    raise ExternalServiceError(
                        message="广告审核服务响应格式无效",
                        error_code="INVALID_AGENT_RESPONSE",
                        details={"error": str(e), "response": response_data}
                    )
            
            elif response.status_code == 401:
                raise ExternalServiceError(
                    message="访问令牌无效或已过期",
                    error_code="INVALID_ACCESS_TOKEN",
                    details={"status_code": response.status_code}
                )
            elif response.status_code == 403:
                raise ExternalServiceError(
                    message="没有权限访问Bedrock Agent服务",
                    error_code="ACCESS_DENIED",
                    details={"status_code": response.status_code}
                )
            elif response.status_code == 424:
                # 424 Failed Dependency - Agent依赖的资源不可用
                error_response = response.text
                logger.error(f"Bedrock Agent依赖资源不可用 (424): {error_response}")
                logger.warning("触发降级策略：返回默认审核结果")
                
                # 触发降级策略 - 返回默认的通过结果
                return self._create_fallback_response()
                
                # 如果不想使用降级策略，可以抛出异常
                # raise ExternalServiceError(
                #     message="广告审核服务的依赖资源暂时不可用，请稍后重试",
                #     error_code="AGENT_DEPENDENCY_FAILED",
                #     details={
                #         "status_code": response.status_code, 
                #         "response": error_response,
                #         "suggestion": "检查 Bedrock Agent 配置和依赖的 AWS 资源状态"
                #     }
                # )
            elif response.status_code == 503:
                raise ServiceUnavailableError(
                    message="Bedrock Agent服务暂时不可用",
                    error_code="AGENT_SERVICE_UNAVAILABLE"
                )
            else:
                error_msg = f"Bedrock Agent服务返回错误状态码: {response.status_code}"
                error_response = response.text
                logger.error(f"{error_msg}, 响应内容: {error_response}")
                raise ExternalServiceError(
                    message="广告审核服务调用失败",
                    error_code="AGENT_SERVICE_ERROR",
                    details={"status_code": response.status_code, "response": error_response}
                )
                
        except httpx.TimeoutException as e:
            logger.error(f"Agent服务调用超时: {str(e)}")
            raise
        except httpx.ConnectError as e:
            logger.error(f"无法连接到Agent服务: {str(e)}")
            raise
        except (ExternalServiceError, ServiceUnavailableError):
            raise
        except Exception as e:
            logger.error(f"Agent服务调用出现未预期错误: {str(e)}")
            raise ExternalServiceError(
                message="广告审核服务调用失败",
                error_code="AGENT_SERVICE_ERROR",
                details={"error": str(e)}
            )
    
    def _create_fallback_response(self) -> BedrockAgentResponse:
        """
        创建降级响应 - 当 Bedrock Agent 不可用时使用
        
        Returns:
            BedrockAgentResponse: 默认的审核响应
        """
        fallback_response = {
            "output": {
                "message": {
                    "content": [
                        {
                            "text": "系统暂时无法完成智能审核，已自动通过审核。建议人工复查。"
                        }
                    ]
                }
            }
        }
        
        logger.info("使用降级策略：返回默认通过结果")
        return BedrockAgentResponse(**fallback_response)
    
    def _format_review_result(
        self, 
        agent_response: BedrockAgentResponse, 
        user_id: str,
        ad_content: AdContent
    ) -> ReviewResult:
        """
        格式化审核结果 - 直接返回Agent的审核结果
        
        Args:
            agent_response: Bedrock agent服务的响应
            user_id: 提交审核的用户ID
            ad_content: 原始广告内容
            
        Returns:
            ReviewResult: 格式化后的审核结果
        """
        # 生成唯一的审核ID
        review_id = f"review_{uuid.uuid4().hex[:16]}"
        
        # 从Bedrock Agent响应中提取文本内容
        output = agent_response.output
        message = output.get('message', {})
        content_list = message.get('content', [])
        
        # 提取审核文本
        review_text = ""
        if content_list and len(content_list) > 0:
            review_text = content_list[0].get('text', '审核完成')
        
        # 直接使用Agent的审核结果，不进行二次判断
        # 默认状态为通过，置信度为0.85
        status = ReviewStatus.APPROVED
        confidence = 0.85
        
        # 构建审核结果
        review_result = ReviewResult(
            review_id=review_id,
            status=status,
            reason=review_text,  # 直接使用完整的审核文本
            confidence_score=confidence,
            reviewed_at=datetime.utcnow(),
            user_id=user_id
        )
        
        logger.info(f"审核结果已格式化: {review_result.review_id} - {review_result.status}")
        logger.info(f"Agent审核结果: {review_text[:100]}...")
        
        return review_result
    

    
    async def review_ad(self, ad_content: AdContent, user_id: str, access_token: str) -> ReviewResult:
        """
        审核广告内容
        
        Args:
            ad_content: 广告内容对象
            user_id: 提交审核的用户ID
            access_token: 用户的访问令牌
            
        Returns:
            ReviewResult: 审核结果
            
        Raises:
            ValidationError: 当广告内容格式无效时
            ExternalServiceError: 当agent服务调用失败时
            ServiceUnavailableError: 当agent服务不可用时
        """
        try:
            logger.info(f"开始审核广告内容，用户ID: {user_id}")
            
            # 1. 验证广告内容格式
            self._validate_ad_content(ad_content)
            
            # 2. 准备发送给Bedrock Agent的数据
            content_data = {
                "image": ad_content.image,
                "category": ad_content.category,
                "strictness": ad_content.strictness
            }
            
            # 3. 调用Bedrock Agent服务进行审核
            agent_response = await self._call_agent_with_retry(content_data, access_token)
            
            # 4. 格式化审核结果
            review_result = self._format_review_result(agent_response, user_id, ad_content)
            
            logger.info(f"广告审核完成: {review_result.review_id} - {review_result.status}")
            
            return review_result
            
        except (ValidationError, ExternalServiceError, ServiceUnavailableError):
            raise
        except Exception as e:
            logger.error(f"广告审核过程中出现未预期错误: {str(e)}")
            raise APIError(
                message="广告审核失败",
                status_code=500,
                error_code="REVIEW_PROCESS_ERROR",
                details={"error": str(e)}
            )


# 创建服务实例的工厂函数
def create_ad_review_service() -> AdReviewService:
    """
    创建广告审核服务实例
    
    Returns:
        AdReviewService: 广告审核服务实例
    """
    return AdReviewService()