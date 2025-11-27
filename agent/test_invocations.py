#!/usr/bin/env python3
"""
Test script for the Strands Manager Agent invocations endpoint
"""

import requests
import json
import time

# Server configuration
BASE_URL = "http://localhost:8080"
INVOCATIONS_URL = f"{BASE_URL}/invocations"
PING_URL = f"{BASE_URL}/ping"

def test_ping():
    """Test the ping endpoint to ensure server is running"""
    try:
        response = requests.get(PING_URL, timeout=10)
        if response.status_code == 200:
            print("✅ Server is running")
            print(f"Response: {response.json()}")
            return True
        else:
            print(f"❌ Ping failed with status code: {response.status_code}")
            return False
    except requests.exceptions.RequestException as e:
        print(f"❌ Failed to connect to server: {e}")
        return False

def test_invocations(image_url, category="general", strictness="medium"):
    """Test the invocations endpoint with advertisement image"""
    
    # Prepare request payload
    payload = {
        "input": {
            "image": image_url,
            "category": category,
            "strictness": strictness
        }
    }
    
    print(f"\n🔍 Testing invocations endpoint...")
    print(f"Image URL: {image_url}")
    print(f"Category: {category}")
    print(f"Strictness: {strictness}")
    
    try:
        # Send POST request
        start_time = time.time()
        response = requests.post(
            INVOCATIONS_URL,
            json=payload,
            headers={"Content-Type": "application/json"},
            timeout=120  # 2 minutes timeout for processing
        )
        end_time = time.time()
        
        print(f"⏱️  Request took {end_time - start_time:.2f} seconds")
        
        if response.status_code == 200:
            print("✅ Request successful!")
            result = response.json()
            
            # Pretty print the response
            print("\n📋 Response:")
            print(json.dumps(result, indent=2, ensure_ascii=False))
            
            # Extract and display key information
            output = result.get("output", {})
            message = output.get("message", "")
            timestamp = output.get("timestamp", "")
            model = output.get("model", "")
            
            print(f"\n📊 Summary:")
            print(f"Model: {model}")
            print(f"Timestamp: {timestamp}")
            print(f"Message length: {len(message)} characters")
            
            return True
            
        else:
            print(f"❌ Request failed with status code: {response.status_code}")
            print(f"Response: {response.text}")
            return False
            
    except requests.exceptions.Timeout:
        print("❌ Request timed out")
        return False
    except requests.exceptions.RequestException as e:
        print(f"❌ Request failed: {e}")
        return False

def main():
    """Main test function"""
    print("🚀 Starting Strands Manager Agent Test")
    print("=" * 50)
    
    # Test 1: Check if server is running
    if not test_ping():
        print("\n❌ Server is not running. Please start the server first:")
        print("uv run uvicorn src.strands_manager_agent:app --host 0.0.0.0 --port 8080")
        return
    
    # Test cases with different images and parameters
    test_cases = [
        {
            "name": "Test Case 1: 苏泊尔电饭煲广告",
            "image": "s3://your-bucket/ad-images/test1/2.jpeg",
            "category": "home_appliance",
            "strictness": "medium"
        }
    ]
    
    # Run test cases
    for i, test_case in enumerate(test_cases, 1):
        print(f"\n{'='*50}")
        print(f"🧪 {test_case['name']}")
        print(f"{'='*50}")
        
        success = test_invocations(
            image_url=test_case["image"],
            category=test_case["category"],
            strictness=test_case["strictness"]
        )
        
        if success:
            print(f"✅ Test case {i} passed", success)
        else:
            print(f"❌ Test case {i} failed")
        
        # Wait between test cases
        if i < len(test_cases):
            print("\n⏳ Waiting 5 seconds before next test...")
            time.sleep(5)
    
    print(f"\n{'='*50}")
    print("🏁 Test completed!")

if __name__ == "__main__":
    main()