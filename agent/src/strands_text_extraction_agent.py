#!/usr/bin/env python3
"""
Text Extraction Agent using Strands SDK

This agent extracts text from advertisement images using AWS Bedrock vision models.
It follows the official Strands SDK patterns for tool usage and agent implementation.
"""

import json
import base64
import hashlib
import time
import asyncio
import aiohttp
import ssl
import re
import boto3
from datetime import datetime, timedelta, timezone
from typing import Dict, Any, List, Optional
from dataclasses import dataclass
from PIL import Image
from .bedrock_config import get_model_config
from .utils import log_info, log_warning, log_error

from strands import Agent, tool
from strands.models import BedrockModel

system_prompt = """ 
你是一个专业的OCR文字识别专家，专门从家用电器商品图片中精确提取广告营销文案。

**核心任务：**
从商品详情图上准确识别广告营销文字，确保识别结果的高精度和完整性。

**识别范围：**
- 文字类型：简体中文、英文缩写、阿拉伯数字、常见度量单位
- 字体类型：标准字体、艺术字、装饰字、渐变字、立体字、描边字等各种特效字体
- 商品类别：厨房锅具、电饭煲、餐饮具（水杯等）、破壁机、吸拖一体机等家用电器

**提取目标（广告营销文字）：**
- 功能特色描述（如"智能预约"、"一键清洗"、"恒温保温"）
- 材质卖点（如"食品级材质"、"304不锈钢"、"陶瓷内胆"）
- 营销口号（如"健康生活"、"轻松烹饪"、"品质保证"）
- 品牌宣传语和产品标语
- 新品、促销等营销标识

**严格排除：**
- 商品本体的功能按键文字、刻度标识
- 价格信息（¥、元、折扣数字等）
- 条形码、二维码、生产编号
- 认证标志文字（3C、CE等）

**精度要求：**
1. 逐字仔细识别，确保汉字、英文字母、数字的准确性
2. 保持词语的完整性，避免断词或漏字
3. 对模糊、变形字体进行多角度分析
4. 识别重叠、透明、阴影等特殊效果文字
5. 区分相似字符（如0与O、1与l、6与G等）

**输出格式：**
请按序号列出所有识别到的广告语： 
请以JSON格式输出结果: 

{
  "text_blocks": [
    {
      "id": "ad_1",
      "text": "提取的广告语文字内容",
      "confidence": 0.95,
      "position": "top",
      "type": "title",
      "bounding_box": {
        "x": 100,
        "y": 50,
        "width": 200,
        "height": 30
      }
    }
  ]
}

如某些文字不够清晰但可以推断，请标注：[广告词（推测）]
如完全无法识别，请回复："未识别到清晰的广告词"

请仔细分析图片，确保识别结果的准确性和完整性。
你只需要输出结果，不需要进行分析和总结。
"""

@dataclass
class TextBlock:
    """Extracted text block structure"""
    id: str
    text: str
    confidence: float
    position: str  # top, middle, bottom, left, right
    type: str  # title, content, price, contact, slogan
    bounding_box: Optional[Dict[str, float]] = None

class TextExtractionAgent:
    """
    Agent for extracting text from advertisement images using AWS Bedrock
    Following Strands SDK patterns
    """
    
    def __init__(self):

        # Get model configuration
        model_config = get_model_config()
        self.default_model = model_config["vision_model"]        
        
        # Create Bedrock model instance for vision tasks
        bedrock_model = BedrockModel(
            model_id=self.default_model
        )
        
        # Initialize Strands agent with BedrockModel instance
        self.agent = Agent(
            model=bedrock_model,
            system_prompt=(system_prompt)
        )
        
        log_info(
            "TextExtractionAgent initialized",
            default_model=self.default_model
        )

    async def extract_text_from_image(
        self,
        image_url: str,
        image_metadata: Dict[str, Any],
        extraction_options: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """
        Extract text from an advertisement image
        
        Args:
            image_url: URL of the image to process
            image_metadata: Metadata about the image (filename, size, etc.)
            extraction_options: Options for text extraction
            
        Returns:
            Dictionary with extracted text blocks and metadata
        """
        options = extraction_options or {}
        
        start_time = time.time()
        
        try:
            # Download and process image
            image_data = await self._download_image(image_url)
                        
            # Detect image format
            image_format = self._detect_image_format(image_data)
            
            # Create multimodal message for the agent
            multimodal_message = [
                {
                    "image": {
                        "format": image_format,
                        "source": {"bytes": image_data}
                    }
                },
                {
                    "text": "这是广告图: "
                }
            ]
            
            # Send the multimodal message to the agent
            raw_result = self.agent(multimodal_message)
            
            # Parse and process results
            log_info(f"Raw result type: {type(raw_result)}")
            text_blocks = self._parse_extraction_result(raw_result)  # 不要转换为字符串
            processed_blocks = self._post_process_text_blocks(text_blocks, options)
            
            processing_time = time.time() - start_time
            
            result = {
                "text_blocks": [self._text_block_to_dict(block) for block in processed_blocks],
                "metadata": {
                    "processing_time": processing_time,
                    "model_used": self.default_model,
                    "total_blocks": len(processed_blocks),
                    "image_metadata": image_metadata
                }
            }
            
            log_info(
                "Text extraction completed",
                processing_time=processing_time,
                blocks_found=len(processed_blocks),
                model_used=self.default_model
            )
            
            return result
            
        except Exception as e:
            log_error("Text extraction failed", error=str(e), image_url=image_url)
            raise

    def _detect_image_format(self, image_data: bytes) -> str:
        """
        Detect image format from binary data
        
        Args:
            image_data: Binary image data
            
        Returns:
            Image format string ('jpeg', 'png', 'gif', 'webp')
        """
        if not image_data:
            return "jpeg"  # Default fallback
        
        # Check magic bytes for different formats
        if image_data.startswith(b'\xff\xd8\xff'):
            return "jpeg"
        elif image_data.startswith(b'\x89PNG\r\n\x1a\n'):
            return "png"
        elif image_data.startswith(b'GIF87a') or image_data.startswith(b'GIF89a'):
            return "gif"
        elif image_data.startswith(b'RIFF') and b'WEBP' in image_data[:12]:
            return "webp"
        else:
            # Try to detect from first few bytes patterns
            if len(image_data) >= 4:
                # Additional JPEG variants
                if image_data.startswith(b'\xff\xd8'):
                    return "jpeg"
                # PNG variants
                elif image_data[1:4] == b'PNG':
                    return "png"
            
            # Default fallback
            log_warning(f"Could not detect image format from magic bytes, using jpeg as default")
            return "jpeg"

    async def _download_image(self, image_url: str) -> bytes:
        """Download image from URL or S3 URI"""
        
        # Check if it's an S3 URI
        if image_url.startswith('s3://'):
            log_info(f"Downloading image from S3 URI: {image_url}")
            return await self._download_from_s3(image_url)
        
        # Otherwise, treat as HTTP URL
        log_info(f"Downloading image from HTTP URL: {image_url}")
        return await self._download_from_http(image_url)
    
    async def _download_from_s3(self, s3_uri: str) -> bytes:
        """Download image from S3 using boto3"""
        try:
            # Parse S3 URI: s3://bucket-name/object-key
            s3_pattern = r'^s3://([^/]+)/(.+)$'
            match = re.match(s3_pattern, s3_uri)
            
            if not match:
                raise ValueError(f"Invalid S3 URI format: {s3_uri}")
            
            bucket_name = match.group(1)
            object_key = match.group(2)
            
            log_info(f"Parsing S3 URI - Bucket: {bucket_name}, Key: {object_key}")
            
            # Create S3 client
            s3_client = boto3.client('s3')
            
            # Download object
            response = s3_client.get_object(Bucket=bucket_name, Key=object_key)
            image_data = response['Body'].read()
            
            log_info(f"Successfully downloaded {len(image_data)} bytes from S3")
            return image_data
            
        except Exception as e:
            log_error(f"Failed to download from S3: {str(e)}")
            raise ValueError(f"Failed to download image from S3: {str(e)}")
    
    async def _download_from_http(self, image_url: str) -> bytes:
        """Download image from HTTP URL"""
        try:
            # Use relaxed SSL settings by default for better compatibility
            ssl_context = ssl.create_default_context()
            ssl_context.check_hostname = False
            ssl_context.verify_mode = ssl.CERT_NONE
            
            connector = aiohttp.TCPConnector(ssl=ssl_context)
            timeout = aiohttp.ClientTimeout(total=30)
            
            async with aiohttp.ClientSession(connector=connector, timeout=timeout) as session:
                async with session.get(image_url) as response:
                    if response.status != 200:
                        raise ValueError(f"Failed to download image: HTTP {response.status}")
                    image_data = await response.read()
                    
            log_info(f"Successfully downloaded {len(image_data)} bytes from HTTP")
            return image_data
            
        except Exception as e:
            log_error(f"Failed to download from HTTP: {str(e)}")
            raise ValueError(f"Failed to download image from HTTP: {str(e)}")

    def _parse_extraction_result(self, raw_result) -> List[TextBlock]:
        """Parse the raw extraction result"""
        try:
            # Handle Strands AgentResult type
            if hasattr(raw_result, '__class__') and 'AgentResult' in str(type(raw_result)):
                log_info("Raw result is a Strands AgentResult, converting to string")
                raw_result_str = str(raw_result)
                log_info(f"AgentResult string content: {raw_result_str[:200]}...")  # 显示前200个字符
                
                # Try to extract JSON from the AgentResult string
                json_match = self._extract_json_from_text(raw_result_str)
                if json_match:
                    try:
                        result_data = json.loads(json_match)
                        log_info("Successfully extracted JSON from AgentResult")
                        return self._create_text_blocks_from_data(result_data)
                    except json.JSONDecodeError as e:
                        log_warning(f"JSON decode error: {e}")
                        pass
                else:
                    log_warning("No JSON match found in AgentResult string")
                
                # Fallback to text parsing for AgentResult
                return self._fallback_text_parsing(raw_result_str)
            
            # Check if raw_result is already a dictionary
            if isinstance(raw_result, dict):
                log_info("Raw result is already a dictionary")
                
                # Handle complex response structure (like from Strands agent)
                if 'content' in raw_result and isinstance(raw_result['content'], list):
                    # Extract the actual response text from the complex structure
                    for content_item in raw_result['content']:
                        if isinstance(content_item, dict) and 'text' in content_item:
                            text_content = content_item['text']
                            if 'Response:' in text_content:
                                # Extract the JSON part after "Response:"
                                json_match = self._extract_json_from_text(text_content)
                                if json_match:
                                    try:
                                        result_data = json.loads(json_match)
                                        log_info("Successfully extracted JSON from complex response structure")
                                        return self._create_text_blocks_from_data(result_data)
                                    except json.JSONDecodeError:
                                        continue
                
                # If it's a simple dictionary with text_blocks
                if 'text_blocks' in raw_result:
                    log_info("Raw result is a simple dictionary with text_blocks")
                    return self._create_text_blocks_from_data(raw_result)
            
            # If raw_result is a string, try to parse as JSON
            if isinstance(raw_result, str):
                log_info("Raw result is a string, attempting JSON parsing")
                
                try:
                    # First try to parse as direct JSON
                    result_data = json.loads(raw_result)
                    log_info("Successfully parsed as direct JSON")
                    return self._create_text_blocks_from_data(result_data)
                    
                except json.JSONDecodeError:
                    # Try to extract JSON from the response text
                    json_match = self._extract_json_from_text(raw_result)
                    if json_match:
                        try:
                            result_data = json.loads(json_match)
                            log_info("Successfully extracted and parsed JSON from text")
                            return self._create_text_blocks_from_data(result_data)
                        except json.JSONDecodeError:
                            pass
            
            # Fallback: parse as plain text
            log_warning(f"Failed to parse extraction result, raw_result type: {type(raw_result)}")
            if isinstance(raw_result, str):
                return self._fallback_text_parsing(raw_result)
            else:
                return self._fallback_text_parsing(str(raw_result))
                
        except Exception as e:
            log_error(f"Error in _parse_extraction_result: {str(e)}")
            return self._fallback_text_parsing(str(raw_result) if raw_result else "")
    
    def _extract_json_from_text(self, text: str) -> str:
        """Extract JSON content from text that may contain additional content"""
        import re
        
        # Look for JSON blocks marked with ```json or just { }
        json_patterns = [
            r'```json\s*(\{.*?\})\s*```',  # JSON in code blocks
            r'```\s*(\{.*?\})\s*```',      # JSON in generic code blocks
            r'(\{(?:[^{}]|{[^{}]*})*"text_blocks"(?:[^{}]|{[^{}]*})*\})',  # JSON with text_blocks (nested braces)
            r'(\{.*?"text_blocks".*?\})'  # Any JSON with text_blocks (simple)
        ]
        
        for pattern in json_patterns:
            matches = re.findall(pattern, text, re.DOTALL | re.MULTILINE)
            for match in matches:
                # Validate that this looks like our expected JSON structure
                if '"text_blocks"' in match:
                    # Clean up the match (remove extra whitespace)
                    cleaned_match = re.sub(r'\s+', ' ', match.strip())
                    return cleaned_match
        
        return None
    
    def _create_text_blocks_from_data(self, result_data: dict) -> List[TextBlock]:
        """Create TextBlock objects from parsed JSON data"""
        text_blocks = []
        
        for i, block_data in enumerate(result_data.get("text_blocks", [])):
            text_block = TextBlock(
                id=block_data.get("id", f"block_{i}"),
                text=block_data.get("text", ""),
                confidence=float(block_data.get("confidence", 0.8)),
                position=block_data.get("position", "middle"),
                type=block_data.get("type", "content"),
                bounding_box=block_data.get("bounding_box")
            )
            text_blocks.append(text_block)
        
        return text_blocks

    def _fallback_text_parsing(self, text: str) -> List[TextBlock]:
        """Fallback text parsing when JSON parsing fails"""
        lines = [line.strip() for line in text.split('\n') if line.strip()]
        text_blocks = []
        
        for i, line in enumerate(lines):
            text_block = TextBlock(
                id=f"fallback_block_{i}",
                text=line,
                confidence=0.7,  # Lower confidence for fallback parsing
                position="middle",
                type=self._classify_text_type(line)
            )
            text_blocks.append(text_block)
        
        return text_blocks

    def _post_process_text_blocks(
        self, 
        blocks: List[TextBlock], 
        options: Dict[str, Any]
    ) -> List[TextBlock]:
        """Post-process extracted text blocks"""
        confidence_threshold = options.get("confidence_threshold", 0.6)
        
        processed_blocks = []
        for block in blocks:
            # Filter by confidence
            if block.confidence < confidence_threshold:
                continue
            
            # Clean text
            block.text = self._clean_text(block.text)
            
            # Re-classify type if needed
            if not block.type or block.type == "content":
                block.type = self._classify_text_type(block.text)
            
            processed_blocks.append(block)
        
        return processed_blocks

    def _clean_text(self, text: str) -> str:
        """Clean extracted text"""
        import re
        
        # Remove extra whitespace
        text = re.sub(r'\s+', ' ', text).strip()
        
        # Remove special characters that might be OCR artifacts
        text = re.sub(r'[^\u4e00-\u9fa5\u0030-\u0039\u0041-\u005a\u0061-\u007a\s\u3000-\u303f\uff00-\uffef¥$€£]', '', text)
        
        return text

    def _classify_text_type(self, text: str) -> str:
        """Classify text type based on content"""
        import re
        
        # Price patterns
        if re.search(r'[¥$€£]\d+|^\d+[¥$€£]|\d+元', text):
            return "price"
        
        # Contact patterns
        if re.search(r'电话|手机|微信|QQ|联系|TEL|Phone', text, re.IGNORECASE):
            return "contact"
        
        # Slogan patterns (short promotional text)
        if len(text) <= 15 and re.search(r'最|优|专业|品质|限时|特价|新品', text):
            return "slogan"
        
        # Title patterns (short, likely at top)
        if len(text) <= 30:
            return "title"
        
        return "content"


    def _text_block_to_dict(self, block: TextBlock) -> Dict[str, Any]:
        """Convert TextBlock to dictionary"""
        return {
            "id": block.id,
            "text": block.text,
            "confidence": block.confidence,
            "position": block.position,
            "type": block.type,
            "bounding_box": block.bounding_box
        }


async def run_text_extraction_async(
    image_url: str, 
    image_metadata: Dict[str, Any] = None
) -> Dict[str, Any]:
    """
    Run text extraction on an image (async version)
    
    Args:
        image_url: URL of the image to process
        image_metadata: Optional metadata about the image
        
    Returns:
        Dictionary with extraction results
    """
    if image_metadata is None:
        image_metadata = {
            "filename": image_url.split("/")[-1],
            "source": "api_request"
        }
    
    # Initialize extraction agent with Bedrock configuration
    extraction_agent = TextExtractionAgent()
    
    # Extract text
    result = await extraction_agent.extract_text_from_image(
        image_url=image_url,
        image_metadata=image_metadata,
        extraction_options={
            "languages": ["中文", "英文"],
            "confidence_threshold": 0.7
        }
    )
    
    return result

@tool
def run_text_extraction(
    image_url: str, 
    image_metadata: Dict[str, Any] = None
) -> Dict[str, Any]:
    """
    Run text extraction on an image (sync wrapper)
    
    Args:
        image_url: URL of the image to process
        image_metadata: Optional metadata about the image
        
    Returns:
        Dictionary with extraction results
    """
    return asyncio.run(run_text_extraction_async(image_url, image_metadata))


if __name__ == "__main__":
    # Example usage
    print("\n📝 Text Extraction Agent 📝\n")
    print("This agent extracts text from advertisement images.")
    print("Enter an image URL or 'exit' to quit:")
    
    # while True:
    try:
        # user_input = input("\n> ")
        # if user_input.lower() in ["exit", "quit"]:
        #     print("\nGoodbye! 👋")
        #     break
        
        # if not user_input.strip():
        #     continue
        user_input = "s3://your-bucket/ad-images/2.jpeg"
        print("Processing image...")
        result = run_text_extraction(user_input)
        
        print(f"\n✅ Extraction completed!")
        print(f"Text blocks found: {len(result['text_blocks'])}")
        
        # Show first few text blocks
        for i, block in enumerate(result['text_blocks'][:3]):
            print(f"  {i+1}. [{block['type']}] {block['text']} (confidence: {block['confidence']})")
        
        if len(result['text_blocks']) > 3:
            print(f"  ... and {len(result['text_blocks']) - 3} more blocks")
            
    except KeyboardInterrupt:
        print("\n\nExecution interrupted. Exiting...")
        # break
    except Exception as e:
        print(f"\nAn error occurred: {str(e)}")