#!/bin/bash

# Test script using curl to call the invocations endpoint

echo "🚀 Testing Strands Manager Agent with curl"
echo "=========================================="

# Test 1: Ping endpoint
echo "📡 Testing ping endpoint..."
curl -X GET http://localhost:8080/ping
echo -e "\n"

# Test 2: Invocations endpoint
echo "🔍 Testing invocations endpoint..."
curl -X POST http://localhost:8080/invocations \
  -H "Content-Type: application/json" \
  -d '{
    "input": {
      "image": "s3://your-bucket/ad-images/test1/1.png",
      "category": "home_appliance",
      "strictness": "medium"
    }
  }' | jq '.'

echo -e "\n✅ Test completed!"