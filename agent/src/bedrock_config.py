"""
Simple configuration utilities for the Ad Text Review System
"""

import os
from typing import Dict, Any

# Default Bedrock models (used in agent initialization)
DEFAULT_VISION_MODEL = "us.anthropic.claude-sonnet-4-20250514-v1:0"  # Supports multimodal input
DEFAULT_TEXT_MODEL = "us.anthropic.claude-3-7-sonnet-20250219-v1:0"
DEFAULT_KB_MODEL= "us.anthropic.claude-3-5-sonnet-20241022-v2:0"
DEFAULT_REGION = "us-east-1"

# Default model parameters
DEFAULT_TEMPERATURE = 0.1
DEFAULT_TOP_P = 0.9
DEFAULT_MAX_TOKENS = 4000

def get_aws_config() -> Dict[str, Any]:
    """
    Get AWS configuration from environment variables
    
    Returns:
        Dictionary with AWS configuration
    """
    return {
        "region": os.getenv("AWS_REGION", DEFAULT_REGION),
        "access_key_id": os.getenv("AWS_ACCESS_KEY_ID"),
        "secret_access_key": os.getenv("AWS_SECRET_ACCESS_KEY"),
        "session_token": os.getenv("AWS_SESSION_TOKEN"),
        "knowledge_base_id": os.getenv("STRANDS_KNOWLEDGE_BASE_ID")
    }


def get_model_config() -> Dict[str, Any]:
    """
    Get Bedrock model configuration from environment variables
    
    Returns:
        Dictionary with model configuration
    """
    return {
        "vision_model": os.getenv("BEDROCK_VISION_MODEL", DEFAULT_VISION_MODEL),
        "text_model": os.getenv("BEDROCK_TEXT_MODEL", DEFAULT_TEXT_MODEL),
        "kb_model": os.getenv("BEDROCK_KB_MODEL", DEFAULT_KB_MODEL),
        "temperature": float(os.getenv("BEDROCK_TEMPERATURE", str(DEFAULT_TEMPERATURE))),
        "top_p": float(os.getenv("BEDROCK_TOP_P", str(DEFAULT_TOP_P))),
        "max_tokens": int(os.getenv("BEDROCK_MAX_TOKENS", str(DEFAULT_MAX_TOKENS)))
    }


def validate_aws_config() -> bool:
    """
    Validate AWS configuration
    
    Returns:
        True if configuration is valid, False otherwise
    """
    config = get_aws_config()
    
    # Check required fields
    if not config["region"]:
        print("❌ AWS_REGION is required")
        return False
    
    if not config["access_key_id"] or not config["secret_access_key"]:
        print("❌ AWS credentials (AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY) are required")
        return False
    
    if not config["knowledge_base_id"]:
        print("❌ STRANDS_KNOWLEDGE_BASE_ID is required")
        return False
    
    return True


# Supported Bedrock models
SUPPORTED_MODELS = {
    "vision": [
        "amazon.nova-pro-v1:0",  # Multimodal support
        "amazon.nova-lite-v1:0",  # Multimodal support
        "anthropic.claude-3-7-sonnet-20241022-v1:0",  # Multimodal support
        "anthropic.claude-3-5-sonnet-20241022-v2:0",  # Multimodal support
        "anthropic.claude-sonnet-4-20250514-v1:0"  # Latest multimodal model
    ],
    "text": [
        "anthropic.claude-3-7-sonnet-20241022-v1:0",
        "anthropic.claude-3-haiku-20240307-v1:0",
        "anthropic.claude-3-5-sonnet-20241022-v2:0"
    ]
}


# Environment variable documentation
ENV_VARS_DOC = """
Environment Variables for AWS Bedrock:

Required:
AWS_REGION                 - AWS region (e.g., us-east-1)
AWS_ACCESS_KEY_ID          - AWS access key ID
AWS_SECRET_ACCESS_KEY      - AWS secret access key

Optional:
AWS_SESSION_TOKEN          - AWS session token (for temporary credentials)
STRANDS_KNOWLEDGE_BASE_ID  - Knowledge base ID for compliance rules
BEDROCK_VISION_MODEL       - Vision model ID (default: amazon.nova-pro-v1:0)
BEDROCK_TEXT_MODEL         - Text model ID (default: anthropic.claude-3-7-sonnet-20241022-v1:0)
BEDROCK_KB_MODEL           - Knowledge base model ID (default: anthropic.claude-3-5-sonnet-20241022-v2:0")
BEDROCK_TEMPERATURE        - Model temperature (default: 0.1)
BEDROCK_TOP_P              - Model top_p parameter (default: 0.9)
BEDROCK_MAX_TOKENS         - Maximum tokens (default: 4000)

Example:
export AWS_REGION=us-east-1
export AWS_ACCESS_KEY_ID=your_access_key
export AWS_SECRET_ACCESS_KEY=your_secret_key
export BEDROCK_VISION_MODEL=amazon.nova-pro-v1:0
export BEDROCK_TEMPERATURE=0.1
export STRANDS_KNOWLEDGE_BASE_ID=your-kb-id

Note: Bedrock models are configured using BedrockModel instances:
from strands.models import BedrockModel
bedrock_model = BedrockModel(model_id="amazon.nova-pro-v1:0", temperature=0.1, top_p=0.9)
agent = Agent(model=bedrock_model) tools=[use_llm])
"""


if __name__ == "__main__":
    # Print current configuration
    print("AWS Configuration Check:")
    print("=" * 40)
    
    config = get_aws_config()
    
    # Show configuration (mask sensitive data)
    print(f"Region: {config['region']}")
    print(f"Access Key: {'Set' if config['access_key_id'] else 'Not set'}")
    print(f"Secret Key: {'Set' if config['secret_access_key'] else 'Not set'}")
    print(f"Session Token: {'Set' if config['session_token'] else 'Not set (optional)'}")
    print(f"Knowledge Base ID: {'Set' if config['knowledge_base_id'] else 'Not set (optional)'}")
    
    print("\n" + "=" * 40)
    print(f"Configuration valid: {validate_aws_config()}")
    
    print("\nSupported Models:")
    print("-" * 20)
    print("Vision models:", ", ".join(SUPPORTED_MODELS["vision"]))
    print("Text models:", ", ".join(SUPPORTED_MODELS["text"]))
    
    print("\n" + ENV_VARS_DOC)