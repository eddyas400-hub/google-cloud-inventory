#!/bin/bash

# Google Cloud Deployment Script for Stock Villa Intragama

set -e  # Exit on any error

# Configuration - Update these values
PROJECT_ID="YOUR_PROJECT_ID"
REGION="us-central1"
ZONE="us-central1-a"
CLUSTER_NAME="stock-cluster"
IMAGE_NAME_FRONTEND="stock-frontend"
IMAGE_NAME_BACKEND="stock-backend"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}Starting Google Cloud deployment for Stock Villa Intragama${NC}"

# Check if logged into gcloud
if ! gcloud auth list --filter=status:ACTIVE --format="value(account)" | grep -q "."; then
    echo -e "${RED}Error: Not logged into Google Cloud. Please run 'gcloud auth login' first.${NC}"
    exit 1
fi

echo -e "${GREEN}Successfully authenticated with Google Cloud${NC}"

# Set the project
gcloud config set project $PROJECT_ID

# Build and push frontend image
echo -e "${YELLOW}Building and pushing frontend image...${NC}"
cd /Volumes/sdcard/villa/new-code/stock-villa-intragama
docker build -t gcr.io/$PROJECT_ID/$IMAGE_NAME_FRONTEND .
docker push gcr.io/$PROJECT_ID/$IMAGE_NAME_FRONTEND

# Build and push backend image
echo -e "${YELLOW}Building and pushing backend image...${NC}"
docker build -t gcr.io/$PROJECT_ID/$IMAGE_NAME_BACKEND ./server-backend
docker push gcr.io/$PROJECT_ID/$IMAGE_NAME_BACKEND

echo -e "${GREEN}Images built and pushed successfully${NC}"

# Create GKE cluster if it doesn't exist
echo -e "${YELLOW}Creating GKE cluster...${NC}"
if ! gcloud container clusters list --filter="name:$CLUSTER_NAME" --format="value(name)" | grep -q "$CLUSTER_NAME"; then
    gcloud container clusters create $CLUSTER_NAME \
        --zone=$ZONE \
        --num-nodes=1 \
        --machine-type=e2-medium \
        --enable-autorepair \
        --enable-autoupgrade
else
    echo -e "${GREEN}Cluster $CLUSTER_NAME already exists${NC}"
fi

# Get cluster credentials
echo -e "${YELLOW}Getting cluster credentials...${NC}"
gcloud container clusters get-credentials $CLUSTER_NAME --zone=$ZONE

# Create secrets
echo -e "${YELLOW}Creating secrets...${NC}"
kubectl create secret generic stock-secrets \
    --from-literal=database-url="YOUR_DATABASE_URL" \
    --from-literal=jwt-secret="YOUR_JWT_SECRET" \
    --from-literal=gemini-api-key="YOUR_GEMINI_API_KEY" \
    --dry-run=client -o yaml | kubectl apply -f -

# Deploy applications
echo -e "${YELLOW}Deploying applications...${NC}"
sed "s/YOUR_PROJECT_ID/$PROJECT_ID/g" k8s-frontend.yaml | kubectl apply -f -
sed "s/YOUR_PROJECT_ID/$PROJECT_ID/g" k8s-backend.yaml | kubectl apply -f -

# Wait for deployments to be ready
echo -e "${YELLOW}Waiting for deployments to be ready...${NC}"
kubectl rollout status deployment/stock-frontend
kubectl rollout status deployment/stock-backend

# Get external IP
echo -e "${YELLOW}Getting external IP...${NC}"
sleep 30  # Wait for load balancer to provision
EXTERNAL_IP=$(kubectl get service stock-frontend-service -o jsonpath='{.status.loadBalancer.ingress[0].ip}' 2>/dev/null || echo "pending")

if [ "$EXTERNAL_IP" = "pending" ]; then
    echo -e "${YELLOW}Load balancer is still provisioning. Check 'kubectl get service stock-frontend-service' in a few minutes.${NC}"
else
    echo -e "${GREEN}Application is available at: http://$EXTERNAL_IP${NC}"
fi

echo -e "${GREEN}Deployment completed!${NC}"
echo -e "${GREEN}Frontend service: http://$EXTERNAL_IP${NC}"
echo -e "${GREEN}Backend service: Internal - stock-backend-service:3001${NC}"