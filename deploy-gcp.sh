#!/bin/bash

# Automated Google Cloud Deployment Script for Stock Villa Intragama
# This script will deploy the application to Google Cloud Run with Cloud SQL

set -e  # Exit on any error

# Configuration - Update these values
PROJECT_ID="heroic-alpha-479508-t2"  # Replace with your Google Cloud Project ID
REGION="asia-southeast2"
IMAGE_NAME_FRONTEND="stock-frontend"
IMAGE_NAME_BACKEND="stock-backend"
IMAGE_NAME_DB="stock-db"  # Only used if running DB in Cloud Run

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}Google Cloud Deployment Script for Stock Villa Intragama${NC}"
echo "Please update the PROJECT_ID variable in this script before running!"

# Check if PROJECT_ID is set
if [ -z "$PROJECT_ID" ]; then
    echo -e "${RED}Error: PROJECT_ID is not set. Please set your Google Cloud Project ID in the script.${NC}"
    exit 1
fi

echo -e "${GREEN}Starting Google Cloud deployment for Stock Villa Intragama${NC}"

# Check if logged into gcloud
if ! gcloud auth list --filter=status:ACTIVE --format="value(account)" | grep -q "."; then
    echo -e "${RED}Error: Not logged into Google Cloud. Please run 'gcloud auth login' first.${NC}"
    exit 1
fi

echo -e "${GREEN}Successfully authenticated with Google Cloud${NC}"

# Set the project
gcloud config set project $PROJECT_ID

# Enable required APIs
echo -e "${YELLOW}Enabling required APIs...${NC}"
gcloud services enable run.googleapis.com
gcloud services enable containerregistry.googleapis.com
gcloud services enable sqladmin.googleapis.com

# Build and push frontend image
echo -e "${YELLOW}Building and pushing frontend image...${NC}"
cd /Volumes/sdcard/villa/new-code/stock-villa-intragama
gcloud builds submit --tag gcr.io/$PROJECT_ID/$IMAGE_NAME_FRONTEND .

# Build and push backend image
echo -e "${YELLOW}Building and pushing backend image...${NC}"
gcloud builds submit --tag gcr.io/$PROJECT_ID/$IMAGE_NAME_BACKEND ./server-backend

echo -e "${GREEN}Images built and pushed successfully${NC}"

# Deploy backend service
echo -e "${YELLOW}Deploying backend service...${NC}"
gcloud run deploy stock-backend \
  --image gcr.io/$PROJECT_ID/$IMAGE_NAME_BACKEND \
  --platform managed \
  --region $REGION \
  --port 3031 \
  --set-env-vars "DB_HOST=/cloudsql/$PROJECT_ID:$REGION:stock-db,DB_PORT=5432,DB_NAME=stock_inventory,DB_USER=postgres,DB_PASSWORD=your_secure_password" \
  --set-env-vars "JWT_SECRET=your_jwt_secret_here,GEMINI_API_KEY=your_gemini_api_key_here" \
  --allow-unauthenticated \
  --memory 512Mi \
  --cpu 1

# Get backend service URL
BACKEND_URL=$(gcloud run services list --platform managed --region $REGION --format="value(status.address.url)" --filter="stock-backend")
echo -e "${GREEN}Backend deployed at: $BACKEND_URL${NC}"

# Deploy frontend service
echo -e "${YELLOW}Deploying frontend service...${NC}"
gcloud run deploy stock-frontend \
  --image gcr.io/$PROJECT_ID/$IMAGE_NAME_FRONTEND \
  --platform managed \
  --region $REGION \
  --port 80 \
  --set-env-vars "BACKEND_URL=$BACKEND_URL" \
  --allow-unauthenticated \
  --memory 256Mi \
  --cpu 1

# Get frontend service URL
FRONTEND_URL=$(gcloud run services list --platform managed --region $REGION --format="value(status.address.url)" --filter="stock-frontend")
echo -e "${GREEN}Frontend deployed at: $FRONTEND_URL${NC}"

echo -e "${GREEN}Deployment completed!${NC}"
echo -e "${GREEN}Frontend: $FRONTEND_URL${NC}"
echo -e "${GREEN}Backend: $BACKEND_URL${NC}"
echo ""
echo -e "${YELLOW}Note: You may need to update your database connection settings${NC}"
echo -e "${YELLOW}and environment variables based on your specific requirements.${NC}"