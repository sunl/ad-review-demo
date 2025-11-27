#!/usr/bin/env python3
"""
Quick test script for the invocations endpoint
"""

import requests
import json

def quick_test():
    """Quick test with a single image"""
    
    url = "http://localhost:8080/invocations"
    
    payload = {
        "input": {
            "image": "https://your-bucket.s3.cn-northwest-1.amazonaws.com.cn/ad-review/1.jpeg",
            "category": "home_appliance", 
            "strictness": "medium"
        }
    }
    
    print("🔍 Testing advertisement review...")
    print(f"Image: {payload['input']['image']}")
    
    try:
        response = requests.post(url, json=payload, timeout=60)
        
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
    quick_test()