#!/usr/bin/env python3
"""
Advertisement Review Agent using Strands SDK

This agent reviews advertisement text for compliance using knowledge base and LLM tools.
It follows the official Strands SDK patterns for tool usage and agent implementation.
"""

import os
import json
import time
from typing import Dict, Any, List

from strands import Agent, tool
from strands.models import BedrockModel
from strands_tools import memory, use_agent
from .bedrock_config import get_model_config
from .utils import log_info, log_warning, log_error

# Set knowledge base ID from environment variable
KB_ID = os.environ.get("STRANDS_KNOWLEDGE_BASE_ID")

if not KB_ID:
    log_warning("\n⚠️  Warning: STRANDS_KNOWLEDGE_BASE_ID environment variable is not set!")
    log_warning("To use knowledge base, please set the STRANDS_KNOWLEDGE_BASE_ID environment variable.")
    log_warning("For example: export STRANDS_KNOWLEDGE_BASE_ID=your_kb_id")
    raise ValueError("STRANDS_KNOWLEDGE_BASE_ID is required. Please set it in your environment variables.")
else:
    log_info(f"Using Knowledge Base ID: {KB_ID}")

# System prompt for analyzing advertisement text compliance
COMPLIANCE_ANALYSIS_PROMPT = """
你是一个专业的广告合规审核专家。请分析提供的广告文本是否符合中国广告法规定。

我会给你一段广告文本,文本中包含多条广告语记录,每条广告语以分号;分隔。每条记录的格式是"ad_id:广告语正文"。
请你基于提供的知识库信息和广告文本,对每条广告语进行详细的合规分析。

分析要求：
1. 识别所有可能的违规内容
2. 评估违规严重程度(high/medium/low)
3. 提供具体的修改建议

返回JSON格式结果:
{
    "review_results": [
        {
            "id": "ad_id",
            "text": "广告语原文",
            "rule_type": "违规类型",
            "severity": "严重程度",
            "explanation": "违规说明",
            "suggestion": "修改建议",
            "confidence": 0.9   
        }
    ]
}
只返回JSON格式结果,不要包含其他文字,不输出分析过程。
"""

def combine_text_blocks(text_blocks: List[Dict[str, Any]]) -> str:
    """Combine text blocks into a single string for analysis"""
    records = []
    for block in text_blocks:
        ad_id = block.get("id", "").strip()
        ad_text = block.get("text", "").strip()
        if ad_text:
            record = f"{ad_id}:{ad_text}"
            records.append(record)
    return ";".join(records)

def parse_analysis_result(response) -> Dict[str, Any]:
    """Parse LLM analysis response into structured result"""
    try:
        # Check if response is already a dictionary
        if isinstance(response, dict):
            # Handle complex response structure from use_agent tool
            if 'content' in response and isinstance(response['content'], list):
                # Extract the actual response text from the complex structure
                for content_item in response['content']:
                    if isinstance(content_item, dict) and 'text' in content_item:
                        text_content = content_item['text']
                        if 'Response:' in text_content:
                            # Extract the JSON part after "Response:"
                            json_match = _extract_json_from_response(text_content)
                            if json_match:
                                try:
                                    result_data = json.loads(json_match)
                                    # log_info("Successfully extracted JSON from complex response structure")
                                    return _convert_review_results_to_violations(result_data)
                                except json.JSONDecodeError:
                                    continue
            
            # If it's a simple dictionary with review_results
            if 'review_results' in response:
                log_warning("Response is a simple dictionary with review_results")
                return _convert_review_results_to_violations(response)
        
        # If response is a string, try to parse as JSON
        if isinstance(response, str):
            log_warning("Response is a string, attempting JSON parsing")
            
            try:
                # First try to parse as direct JSON
                result_data = json.loads(response)
                log_warning("Successfully parsed as direct JSON")
                return _convert_review_results_to_violations(result_data)
                
            except json.JSONDecodeError:
                # Try to extract JSON from the response text
                json_match = _extract_json_from_response(response)
                if json_match:
                    try:
                        result_data = json.loads(json_match)
                        log_warning("Successfully extracted and parsed JSON from text")
                        return _convert_review_results_to_violations(result_data)
                    except json.JSONDecodeError:
                        pass
        
        log_error(f"Failed to parse analysis result, response type: {type(response)}, response : {response}")
        return {
            "violations": []
        }
        
    except Exception as e:
        log_error(f"Error in parse_analysis_result: {str(e)}")
        return {
            "violations": []
        }

def _extract_json_from_response(text: str) -> str:
    """Extract JSON content from response text that may contain additional content"""
    import re
    
    # Look for JSON blocks marked with ```json or just { }
    json_patterns = [
        r'```json\s*(\{.*?\})\s*```',  # JSON in code blocks
        r'```\s*(\{.*?\})\s*```',      # JSON in generic code blocks
        r'(\{[^{}]*"review_results"[^{}]*\[.*?\][^{}]*\})',  # JSON with review_results
        r'(\{.*?\})'  # Any JSON-like structure
    ]
    
    for pattern in json_patterns:
        matches = re.findall(pattern, text, re.DOTALL | re.MULTILINE)
        for match in matches:
            # Validate that this looks like our expected JSON structure
            if '"review_results"' in match or '"violations"' in match:
                return match
    
    return None

def _convert_review_results_to_violations(result_data: dict) -> dict:
    """Convert review_results format to violations format"""
    # Convert review_results to violations format if needed
    if "review_results" in result_data:
        violations = []
        for item in result_data["review_results"]:
            # Only add items that have violations (non-empty rule_type or explanation)
            if item.get("rule_type") and item.get("rule_type") != "compliant":
                violation = {
                    "id": item.get("id", ""),
                    "text": item.get("text", ""),
                    "position": {"start": 0, "end": len(item.get("text", ""))},
                    "rule_type": item.get("rule_type", "unknown"),
                    "severity": item.get("severity", "medium"),
                    "explanation": item.get("explanation", ""),
                    "suggestion": item.get("suggestion", ""),
                    "confidence": item.get("confidence", 0.9)
                }
                violations.append(violation)
        result_data["violations"] = violations
    
    # Ensure violations field exists
    if "violations" not in result_data:
        result_data["violations"] = []
    
    return result_data

def apply_strictness_filter(result: Dict[str, Any], strictness_level: str) -> Dict[str, Any]:
    """Apply strictness level filtering to violations"""
    violations = result.get("violations", [])
    
    if strictness_level == "low":
        # Only show high severity violations
        filtered_violations = [v for v in violations if v.get("severity") == "high"]
    elif strictness_level == "medium":
        # Show high and medium severity violations
        filtered_violations = [v for v in violations if v.get("severity") in ["high", "medium"]]
    else:  # high strictness
        # Show all violations
        filtered_violations = violations
    
    result["violations"] = filtered_violations
    
    # Add summary information
    result["summary"] = {
        "total_violations": len(filtered_violations),
        "high_severity": len([v for v in filtered_violations if v.get("severity") == "high"]),
        "medium_severity": len([v for v in filtered_violations if v.get("severity") == "medium"]),
        "low_severity": len([v for v in filtered_violations if v.get("severity") == "low"])
    }
    
    return result

class ReviewAgent:
    """Advertisement Review Agent using Strands SDK"""
    
    def __init__(self):
        model_config = get_model_config()
        self.model = model_config["kb_model"]        
        self.bedrock_model = BedrockModel(model_id=self.model)
        
        # Initialize Strands agent with tools for knowledge base access
        self.agent = Agent(
            model=self.bedrock_model,
            tools=[memory, use_agent]
        )
        
        log_info(f"ReviewAgent initialized with model: {self.model}")

# Global instance for reuse
_review_agent_instance = None

def get_review_agent():
    """Get or create review agent instance"""
    global _review_agent_instance
    if _review_agent_instance is None:
        _review_agent_instance = ReviewAgent()
    return _review_agent_instance

@tool
def review_advertisement_text(
    text_blocks: List[Dict[str, Any]],
    product_category: str = "general",
    strictness_level: str = "medium"
) -> Dict[str, Any]:
    """
    Review advertisement text for compliance using Strands agent
    
    Args:
        text_blocks: List of text blocks to review
        product_category: Product category for context
        strictness_level: Review strictness (low/medium/high)
        
    Returns:
        Dictionary with review results and violations
    """
    start_time = time.time()
    log_info(f"Reviewing {len(text_blocks)} text blocks for product category: {product_category}")

    if not text_blocks:
        return {
            "violations": [],
            "metadata": {
                "blocks_reviewed": 0,
                "rules_applied": 0
            }
        }
    
    try:
        # Combine all text for analysis
        combined_text = combine_text_blocks(text_blocks)
        
        # Get reusable agent instance
        review_agent = get_review_agent()

        # Query knowledge base for relevant rules and context
        query = f"""
        请根据以下广告文字内容和产品类别，查找相关的广告法规和敏感词规则：
        
        产品类别：{product_category}
        广告文字：{combined_text}
        
        请提供：
        1. 适用的广告法规条款
        2. 相关的敏感词和禁用词
        3. 该产品类别的特殊规定
        4. 违规风险评估
        """
        
        try:
            # Use memory tool to query knowledge base
            kb_response = review_agent.agent.tool.memory(
                action="retrieve",
                query=query,
                min_score=0.4,
                max_results=10
            )
        except Exception as e:
            log_error(f"Knowledge base query failed: {str(e)}")
            return "知识库查询失败，将使用默认规则进行审核。"
        middle_time = time.time()
        log_info(f"Knowledge base query retrieve time: {middle_time-start_time}")

        # Build comprehensive analysis prompt
        analysis_prompt = f"""
        用户查询: "请审核以下广告文本的合规性"
        
        广告文字：{combined_text}
        产品类别：{product_category}
        审核严格程度：{strictness_level}
        
        知识库信息：
        {kb_response}
        
        请基于知识库信息和广告文字进行详细的合规分析。
        """

        # Use LLM for comprehensive compliance analysis
        analysis_result = review_agent.agent.tool.use_agent(
            prompt=analysis_prompt,
            system_prompt=COMPLIANCE_ANALYSIS_PROMPT,
            model_provider="bedrock",
            model_settings=review_agent.bedrock_model
        )
        end_time = time.time()
        log_info(f"Knowledge base analysis time: {end_time - middle_time}")

        # Parse analysis result
        # log_warning(f"Analysis result type: {type(analysis_result)}")
        # log_warning(f"Analysis result content: {analysis_result}")
        result = parse_analysis_result(analysis_result)  # 不要转换为字符串
        
        # Apply strictness level filtering
        result = apply_strictness_filter(result, strictness_level)
        
        # Add metadata
        result["metadata"] = {
            "blocks_reviewed": len(text_blocks),
            "product_category": product_category,
            "strictness_level": strictness_level,
            "has_knowledge_base": KB_ID != DEFAULT_KB_ID
        }
        
        return result
        
    except Exception as e:
        log_error(f"Advertisement review failed: {str(e)}")
        return {
            "violations": [],
            "metadata": {
                "blocks_reviewed": len(text_blocks),
                "rules_applied": 0,
                "error": str(e)
            }
        }

if __name__ == "__main__":
    # Print welcome message
    # log_info("🔍 Advertisement Review Agent 🔍")
    # log_info("This agent reviews advertisement text for compliance using knowledge base and LLM tools.\n")
    # print("Try entering advertisement text like:")
    # print("- \"这是最好的产品，100%有效治疗各种疾病\"")
    # print("- \"我们的产品获得国际认证，绝对安全\"")
    # print("\nType your advertisement text below or 'exit' to quit:")
    
    # Interactive loop
    # while True:
    try:
        # user_input = input("\n> ")
        
        # if user_input.lower() in ["exit", "quit"]:
        #     print("\nGoodbye! 👋")
        #     break
        
        # if not user_input.strip():
        #     continue
        
        # Create sample text blocks from input
        text_blocks = [
            {
                "id": "ad_1",
                "text": "SUPOR 苏泊尔",
                "confidence": 0.98,
                "position": "top-left",
                "type": "brand"
            },
            {
                "id": "ad_2", 
                "text": "想吃柴火饭",
                "confidence": 0.95,
                "position": "center-top",
                "type": "slogan"
            },
            {
                "id": "ad_3", 
                "text": "求人不如球釜",
                "confidence": 0.95,
                "position": "center-middle",
                "type": "slogan"
            },
            {
                "id": "ad_4", 
                "text": "新球釜IH电饭煲SF40HC0028",
                "confidence": 0.95,
                "position": "center-middle",
                "type": "slogan"
            }
        ]
        
        log_info("正在分析...")
        result = review_advertisement_text(text_blocks, "general", "medium")
        
        log_info(f"\n✅ 审核完成!")
        
        # Show summary
        summary = result.get('summary', {})
        total = summary.get('total_violations', len(result.get('violations', [])))
        high = summary.get('high_severity', 0)
        medium = summary.get('medium_severity', 0)
        low = summary.get('low_severity', 0)
        
        log_info(f"发现违规项: {total} 个")
        if total > 0:
            log_info(f"  - 高风险: {high} 个")
            log_info(f"  - 中风险: {medium} 个") 
            log_info(f"  - 低风险: {low} 个")
        
        # Show violations
        violations = result.get('violations', [])
        if violations:
            log_info("\n🚨 发现的违规内容:")
            for i, violation in enumerate(violations):
                ad_id = violation.get('id', f'item_{i+1}')
                severity = violation.get('severity', '未知')
                text = violation.get('text', '')
                rule_type = violation.get('rule_type', '未知')
                explanation = violation.get('explanation', '无说明')
                suggestion = violation.get('suggestion', '无建议')
                confidence = violation.get('confidence', 0.0)
                
                log_info(f"  {i+1}. 广告ID: {ad_id}")
                log_info(f"     内容: \"{text}\"")
                log_info(f"     严重程度: [{severity}] | 违规类型: {rule_type}")
                log_info(f"     说明: {explanation}")
                log_info(f"     建议: {suggestion}")
                log_info(f"     置信度: {confidence:.1f}")
                if i < len(violations) - 1:
                    print()
        else:
            log_info("\n✅ 未发现违规内容")
            
    except KeyboardInterrupt:
        log_error("\n\nExecution interrupted. Exiting...")
        # break
    except Exception as e:
        log_error(f"\nAn error occurred: {str(e)}")