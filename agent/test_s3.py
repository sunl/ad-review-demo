#!/usr/bin/env python3
"""
Test with S3 path
"""

import requests
import json

def test_s3():
    """Test with S3 path"""
    
    url = "http://localhost:8080/invocations"
    
    payload = {
        "input": {
            "image": "s3://your-bucket/ad-images/2.jpeg",
            "category": "general", 
            "strictness": "medium"
        }
    }
    
    print("🔍 Testing with S3 path...")
    print(f"Image: {payload['input']['image']}")
    
    try:
        response = requests.post(url, json=payload, timeout=120)
        
        if response.status_code == 200:
            result = response.json()
            print("✅ Success!")
            print(json.dumps(result, indent=2, ensure_ascii=False))
        else:
            print(f"❌ Failed: {response.status_code}")
            print(response.text)
            
    except Exception as e:
        print(f"❌ Error: {e}")

if __name__ == "__main__":
    test_s3()