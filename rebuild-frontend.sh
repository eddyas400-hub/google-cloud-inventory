#!/bin/bash

# Script to rebuild and deploy the fixed frontend to Google Cloud Run
# Usage: ./rebuild-frontend.sh [PROJECT_ID]

set -e  # Exit on any error

# Configuration - Update these values
PROJECT_ID="${1:-YOUR_PROJECT_ID}"  # Pass your project ID as argument, or update here
REGION="asia-southeast2"
IMAGE_NAME_FRONTEND="stock-frontend"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

if [ "$PROJECT_ID" = "YOUR_PROJECT_ID" ]; then
    echo -e "${RED}Error: Please provide your Google Cloud Project ID as an argument.${NC}"
    echo -e "${YELLOW}Usage: $0 [YOUR_PROJECT_ID]${NC}"
    exit 1
fi

echo -e "${GREEN}Rebuilding and redeploying fixed frontend for Stock Villa Intragama${NC}"
echo -e "${GREEN}Project ID: $PROJECT_ID${NC}"

# Check if logged into gcloud
if ! gcloud auth list --filter=status:ACTIVE --format="value(account)" | grep -q "."; then
    echo -e "${RED}Error: Not logged into Google Cloud. Please run 'gcloud auth login' first.${NC}"
    exit 1
fi

echo -e "${GREEN}Successfully authenticated with Google Cloud${NC}"

# Set the project
gcloud config set project $PROJECT_ID

# Build and push frontend image using Cloud Build (recommended)
echo -e "${YELLOW}Building and pushing updated frontend image using Cloud Build...${NC}"
cd /Volumes/sdcard/villa/new-code/stock-villa-intragama
gcloud builds submit --tag gcr.io/$PROJECT_ID/$IMAGE_NAME_FRONTEND .

# Deploy frontend service
echo -e "${YELLOW}Deploying updated frontend service...${NC}"
gcloud run deploy stock-frontend \
  --image gcr.io/$PROJECT_ID/$IMAGE_NAME_FRONTEND \
  --platform managed \
  --region $REGION \
  --port 8080 \
  --allow-unauthenticated \
  --memory 256Mi \
  --cpu 1

# Get the frontend service URL
FRONTEND_URL=$(gcloud run services list --platform managed --region $REGION --format="value(status.address.url)" --filter="stock-frontend")
echo -e "${GREEN}Frontend deployed at: $FRONTEND_URL${NC}"

echo -e "${GREEN}Rebuild and redeployment completed!${NC}"
echo -e "${GREEN}Frontend: $FRONTEND_URL${NC}"
echo ""
echo -e "${YELLOW}Note: It may take a few minutes for the new version to be available.${NC}"