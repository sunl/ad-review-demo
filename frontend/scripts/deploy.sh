#!/bin/bash

# Production deployment script for ad-review-frontend (Static Build)
set -e

# Configuration
VERSION=${1:-latest}
ENVIRONMENT=${2:-production}
DEPLOY_DIR="/var/www/ad-review-frontend"
BACKUP_DIR="/var/backups/ad-review-frontend"

echo "🚀 Starting deployment of ad-review-frontend:$VERSION to $ENVIRONMENT"

# Validate environment
if [[ "$ENVIRONMENT" != "production" && "$ENVIRONMENT" != "staging" ]]; then
    echo "❌ Invalid environment. Use 'production' or 'staging'"
    exit 1
fi

# Check if required environment variables are set
required_vars=("VITE_API_BASE_URL" "VITE_AWS_IMAGE_DOMAIN")
for var in "${required_vars[@]}"; do
    if [[ -z "${!var}" ]]; then
        echo "❌ Required environment variable $var is not set"
        exit 1
    fi
done

# Install dependencies
echo "📦 Installing dependencies..."
npm ci --only=production

# Build the application
echo "🔨 Building application for $ENVIRONMENT..."
if [[ "$ENVIRONMENT" == "production" ]]; then
    npm run build:prod
else
    npm run build
fi

# Create backup of current deployment
if [[ -d "$DEPLOY_DIR" ]]; then
    echo "💾 Creating backup..."
    sudo mkdir -p "$BACKUP_DIR"
    sudo cp -r "$DEPLOY_DIR" "$BACKUP_DIR/$(date +%Y%m%d_%H%M%S)"
    
    # Keep only last 5 backups
    sudo find "$BACKUP_DIR" -maxdepth 1 -type d -name "20*" | sort -r | tail -n +6 | sudo xargs rm -rf
fi

# Deploy new build
echo "🚀 Deploying to $DEPLOY_DIR..."
sudo mkdir -p "$DEPLOY_DIR"
sudo cp -r dist/* "$DEPLOY_DIR/"
sudo chown -R www-data:www-data "$DEPLOY_DIR"
sudo chmod -R 755 "$DEPLOY_DIR"

# Copy nginx configuration
echo "⚙️ Updating nginx configuration..."
sudo cp nginx.prod.conf /etc/nginx/sites-available/ad-review-frontend
sudo ln -sf /etc/nginx/sites-available/ad-review-frontend /etc/nginx/sites-enabled/

# Test nginx configuration
echo "🧪 Testing nginx configuration..."
sudo nginx -t

# Reload nginx
echo "🔄 Reloading nginx..."
sudo systemctl reload nginx

# Wait for health check
echo "⏳ Waiting for application to be healthy..."
timeout=60
counter=0
while [[ $counter -lt $timeout ]]; do
    if curl -f http://localhost:8080/health > /dev/null 2>&1; then
        echo "✅ Application is healthy!"
        break
    fi
    sleep 2
    counter=$((counter + 2))
done

if [[ $counter -ge $timeout ]]; then
    echo "❌ Health check failed after ${timeout}s"
    echo "🔄 Rolling back to previous version..."
    
    # Rollback logic
    latest_backup=$(sudo find "$BACKUP_DIR" -maxdepth 1 -type d -name "20*" | sort -r | head -n 1)
    if [[ -n "$latest_backup" ]]; then
        sudo cp -r "$latest_backup"/* "$DEPLOY_DIR/"
        sudo systemctl reload nginx
        echo "↩️ Rolled back to previous version"
    fi
    exit 1
fi

# Run smoke tests
if [[ -f "./scripts/smoke-tests.sh" ]]; then
    echo "🧪 Running smoke tests..."
    ./scripts/smoke-tests.sh
fi

echo "🎉 Deployment completed successfully!"
echo "📊 Application is running at: http://localhost:8080"
echo "📁 Deployed to: $DEPLOY_DIR"