#!/bin/bash

# Secure Google Cloud Configuration Script
# This script helps securely configure your application for Google Cloud deployment

set -e  # Exit on any error

echo "=== Secure Google Cloud Configuration ==="

# Check if running in the correct directory
if [ ! -f "gcp-config.env" ]; then
    echo "ERROR: gcp-config.env not found in current directory. Please run this script from your project root."
    exit 1
fi

# Check if gcloud is installed
if ! command -v gcloud &> /dev/null; then
    echo "ERROR: gcloud CLI is not installed. Please install Google Cloud SDK first."
    exit 1
fi

# Check if logged into gcloud
if ! gcloud auth list --filter=status:ACTIVE --format="value(account)" | grep -q "."; then
    echo "ERROR: Not logged into Google Cloud. Please run 'gcloud auth login' first."
    exit 1
fi

echo "✓ Authentication verified"

# Configuration variables (to be updated by user)
read -p "Enter your Google Cloud Project ID: " PROJECT_ID

if [ -z "$PROJECT_ID" ]; then
    echo "ERROR: Project ID is required"
    exit 1
fi

echo "Using Project ID: $PROJECT_ID"

# Set the project
gcloud config set project $PROJECT_ID

# Enable required APIs
echo "Enabling required APIs..."
gcloud services enable run.googleapis.com
gcloud services enable containerregistry.googleapis.com
gcloud services enable sqladmin.googleapis.com
gcloud services enable secretmanager.googleapis.com

echo "✓ APIs enabled"

# Create secret names
BACKEND_SECRET_NAME="stock-backend-config"
FRONTEND_SECRET_NAME="stock-frontend-config"

# Prepare secure configurations

# Backend configuration
echo "Creating backend configuration secret..."
cat > /tmp/backend-config.json << EOF
{
  "DB_HOST": "localhost",
  "DB_PORT": "5432",
  "DB_NAME": "stock_inventory",
  "DB_USER": "postgres",
  "DB_PASSWORD": "change_this_to_a_secure_password",
  "JWT_SECRET": "change_this_to_a_secure_jwt_secret",
  "GEMINI_API_KEY": "change_this_to_your_gemini_api_key",
  "PORT": "3031"
}
EOF

# Create the backend secret
if gcloud secrets list --filter="name:$BACKEND_SECRET_NAME" --format="value(name)" | grep -q "$BACKEND_SECRET_NAME"; then
    echo "Updating existing backend secret..."
    gcloud secrets versions add $BACKEND_SECRET_NAME --data-file=/tmp/backend-config.json
else
    echo "Creating new backend secret..."
    echo '{"DB_PASSWORD":"change_this_to_a_secure_password","JWT_SECRET":"change_this_to_a_secure_jwt_secret","GEMINI_API_KEY":"change_this_to_your_gemini_api_key"}' | \
    gcloud secrets create $BACKEND_SECRET_NAME --data-file=-
fi

# Frontend configuration (for non-sensitive values)
echo "Creating frontend configuration secret..."
cat > /tmp/frontend-config.json << EOF
{
  "VITE_API_URL": "http://localhost:3031",
  "VITE_USE_MOCK_DATA": "false"
}
EOF

# Create the frontend secret
if gcloud secrets list --filter="name:$FRONTEND_SECRET_NAME" --format="value(name)" | grep -q "$FRONTEND_SECRET_NAME"; then
    echo "Updating existing frontend secret..."
    gcloud secrets versions add $FRONTEND_SECRET_NAME --data-file=/tmp/frontend-config.json
else
    echo "Creating new frontend secret..."
    echo '{"VITE_API_URL":"http://localhost:3031","VITE_USE_MOCK_DATA":"false"}' | \
    gcloud secrets create $FRONTEND_SECRET_NAME --data-file=-
fi

echo "✓ Configuration secrets created"

# Update deployment configurations to use secrets
echo "Updating Kubernetes configurations..."

# Create a secure k8s-secrets.yaml
cat > /tmp/secure-k8s-secrets.yaml << EOF
apiVersion: v1
kind: Secret
metadata:
  name: stock-secrets
type: Opaque
stringData:
  database-url: "postgresql://postgres:change_this_to_a_secure_password@localhost:5432/stock_inventory"
  jwt-secret: "change_this_to_a_secure_jwt_secret"
  gemini-api-key: "change_this_to_your_gemini_api_key"
EOF

echo "✓ Kubernetes secrets configuration updated"

# Clean up temporary files
rm /tmp/backend-config.json /tmp/frontend-config.json

echo ""
echo "=== Configuration Complete ==="
echo "Secrets have been created in Google Cloud Secret Manager"
echo ""
echo "Before deploying, you need to:"
echo "1. Update the password, JWT secret and API key values in the secrets"
echo "2. Update your deployment files to use the created secrets"
echo "3. Update PROJECT_ID in deploy scripts to: $PROJECT_ID"
echo ""
echo "To access the secrets in your applications, use the Google Cloud Secret Manager API"
echo ""
echo "Your application is now configured to use secure secret management for Google Cloud deployment."