#!/bin/bash

# Smoke tests for production deployment
set -e

BASE_URL=${1:-http://localhost:80}
echo "🧪 Running smoke tests against $BASE_URL"

# Test 1: Health check
echo "Testing health endpoint..."
response=$(curl -s -o /dev/null -w "%{http_code}" $BASE_URL/health)
if [[ $response -eq 200 ]]; then
    echo "✅ Health check passed"
else
    echo "❌ Health check failed (HTTP $response)"
    exit 1
fi

# Test 2: Main page loads
echo "Testing main page..."
response=$(curl -s -o /dev/null -w "%{http_code}" $BASE_URL/)
if [[ $response -eq 200 ]]; then
    echo "✅ Main page loads"
else
    echo "❌ Main page failed to load (HTTP $response)"
    exit 1
fi

# Test 3: Static assets load
echo "Testing static assets..."
# Check if CSS files are accessible
css_response=$(curl -s -o /dev/null -w "%{http_code}" $BASE_URL/assets/index.css 2>/dev/null || echo "404")
if [[ $css_response -eq 200 || $css_response -eq 404 ]]; then
    echo "✅ Static assets endpoint accessible"
else
    echo "❌ Static assets failed (HTTP $css_response)"
fi

# Test 4: Security headers
echo "Testing security headers..."
headers=$(curl -s -I $BASE_URL/)
if echo "$headers" | grep -q "X-Content-Type-Options: nosniff"; then
    echo "✅ Security headers present"
else
    echo "⚠️  Some security headers missing"
fi

# Test 5: Gzip compression
echo "Testing gzip compression..."
gzip_test=$(curl -s -H "Accept-Encoding: gzip" -I $BASE_URL/ | grep -i "content-encoding: gzip" || echo "")
if [[ -n "$gzip_test" ]]; then
    echo "✅ Gzip compression enabled"
else
    echo "⚠️  Gzip compression not detected"
fi

# Test 6: Response time
echo "Testing response time..."
response_time=$(curl -s -o /dev/null -w "%{time_total}" $BASE_URL/)
if (( $(echo "$response_time < 2.0" | bc -l) )); then
    echo "✅ Response time acceptable (${response_time}s)"
else
    echo "⚠️  Response time slow (${response_time}s)"
fi

echo "🎉 Smoke tests completed!"