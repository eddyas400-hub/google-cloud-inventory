# Stock Villa Intragama - Docker & Google Cloud Deployment

This repository contains a full-stack inventory management application with a React frontend and Node.js/Express backend. Follow these instructions to containerize and deploy to Google Cloud.

## Project Structure
- `frontend`: React application built with Vite
- `server-backend`: Node.js/Express server
- PostgreSQL database for data storage

## Prerequisites

1. Install Docker: https://docs.docker.com/get-docker/
2. Install Google Cloud CLI: https://cloud.google.com/sdk/docs/install
3. A Google Cloud account with billing enabled

## Local Development

To run the application locally:

```bash
# Frontend
cd /Volumes/sdcard/villa/new-code/stock-villa-intragama
npm install
npm run dev

# Backend
cd server-backend
npm install
npm run dev
```

## Docker Setup

The project includes Dockerfiles for both frontend and backend:

- `Dockerfile` - Frontend application
- `server-backend/Dockerfile` - Backend application
- `docker-compose.yml` - Multi-container setup

To build and run locally with Docker:

```bash
docker-compose up --build
```

## Deploying to Google Cloud

### Prerequisites
1. Install Google Cloud CLI: https://cloud.google.com/sdk/docs/install
2. Install Docker: https://docs.docker.com/get-docker/
3. Authenticate with Google Cloud:
   ```bash
   gcloud auth login
   gcloud config set project YOUR_PROJECT_ID
   gcloud auth configure-docker
   ```

### Option 1: Simple Deployment with Cloud Run (Recommended for getting started)

1. Set your Project ID:
   ```bash
   export PROJECT_ID=your-project-id
   export REGION=us-central1
   ```

2. Enable required APIs:
   ```bash
   gcloud services enable run.googleapis.com
   gcloud services enable containerregistry.googleapis.com
   gcloud services enable sqladmin.googleapis.com
   ```

3. Build and push the frontend image:
   ```bash
   cd /Volumes/sdcard/villa/new-code/stock-villa-intragama
   gcloud builds submit --tag gcr.io/$PROJECT_ID/stock-frontend .
   ```

4. Build and push the backend image:
   ```bash
   gcloud builds submit --tag gcr.io/$PROJECT_ID/stock-backend ./server-backend
   ```

5. Create a Cloud SQL instance (for persistent database):
   ```bash
   gcloud sql instances create stock-db \
     --database-version=POSTGRES_15 \
     --tier=db-g1-small \
     --region=$REGION \
     --root-password=your_secure_password
   gcloud sql databases create stock_inventory --instance=stock-db
   ```

6. Deploy the backend service:
   ```bash
   gcloud run deploy stock-backend \
     --image gcr.io/$PROJECT_ID/stock-backend \
     --platform managed \
     --region $REGION \
     --port 3031 \
     --set-env-vars "DB_HOST=/cloudsql/$PROJECT_ID:$REGION:stock-db,DB_PORT=5432,DB_NAME=stock_inventory,DB_USER=postgres,DB_PASSWORD=your_secure_password" \
     --set-env-vars "JWT_SECRET=your_jwt_secret_here,GEMINI_API_KEY=your_gemini_api_key_here" \
     --allow-unauthenticated \
     --memory 512Mi \
     --cpu 1
   ```

7. Deploy the frontend service:
   ```bash
   gcloud run deploy stock-frontend \
     --image gcr.io/$PROJECT_ID/stock-frontend \
     --platform managed \
     --region $REGION \
     --port 80 \
     --allow-unauthenticated \
     --memory 256Mi \
     --cpu 1
   ```

### Option 2: Fully Automated Deployment

Use the provided deployment script:
1. Update `gcp-config.env` with your configuration
2. Modify `deploy-gcp.sh` with your PROJECT_ID
3. Run the script:
   ```bash
   ./deploy-gcp.sh
   ```

### Option 3: Kubernetes Deployment (Recommended for Production)

1. Set up environment variables in `deploy.sh`:
   - Update `PROJECT_ID`, `REGION`, `ZONE`, and other configuration values
   - Update database connection string, JWT secret, and Gemini API key

2. Run the automated deployment script:
```bash
./deploy.sh
```

This script will:
- Build and push Docker images to Google Container Registry
- Create a GKE cluster if it doesn't exist
- Deploy both frontend and backend applications
- Set up necessary secrets
- Provide the external IP address for access

### Option 3: Manual Kubernetes Deployment

1. Create a GKE cluster:
```bash
gcloud container clusters create stock-cluster \
  --zone=us-central1-a \
  --num-nodes=1 \
  --machine-type=e2-medium
gcloud container clusters get-credentials stock-cluster --zone=us-central1-a
```

2. Create secrets:
```bash
kubectl create secret generic stock-secrets \
  --from-literal=database-url="YOUR_DATABASE_URL" \
  --from-literal=jwt-secret="YOUR_JWT_SECRET" \
  --from-literal=gemini-api-key="YOUR_GEMINI_API_KEY"
```

3. Update and apply Kubernetes manifests:
```bash
sed "s/YOUR_PROJECT_ID/YOUR_ACTUAL_PROJECT_ID/g" k8s-frontend.yaml | kubectl apply -f -
sed "s/YOUR_PROJECT_ID/YOUR_ACTUAL_PROJECT_ID/g" k8s-backend.yaml | kubectl apply -f -
```

## Environment Variables

Both frontend and backend require certain environment variables:

### Frontend
- `REACT_APP_API_URL` - Backend API URL (if needed)

### Backend
- `DATABASE_URL` - PostgreSQL connection string
- `JWT_SECRET` - Secret for JWT token signing
- `GEMINI_API_KEY` - Google Gemini API key (if using AI features)

## Database Setup

For production deployments, set up a Google Cloud SQL instance:

```bash
gcloud sql instances create stock-db \
  --database-version=POSTGRES_15 \
  --tier=db-g1-small \
  --region=us-central1

gcloud sql databases create stock_inventory --instance=stock-db
gcloud sql users create postgres --instance=stock-db --password=your_password
```

## Configuration

Update the following files with your specific configuration:

1. `deploy.sh` - Project ID, region, and other settings
2. Kubernetes manifests - Replace `YOUR_PROJECT_ID` with actual project ID
3. Environment variables in manifests - Update with your actual values

## Monitoring and Logging

To monitor your applications:

```bash
# View pods
kubectl get pods

# View logs
kubectl logs -f deployment/stock-frontend
kubectl logs -f deployment/stock-backend

# Scale deployments
kubectl scale deployment stock-frontend --replicas=3
kubectl scale deployment stock-backend --replicas=2
```

## Troubleshooting

1. If the load balancer takes too long to provision:
   - Check firewall rules
   - Verify billing is enabled for your project
   - Check quotas for your region

2. If the application fails to start:
   - Check logs with `kubectl logs`
   - Verify environment variables are set correctly
   - Confirm the database is accessible

3. To debug locally with the same configuration:
   - Use `docker-compose` to test the containerized setup
   - Ensure all required environment variables are set

## Cleanup

To remove all resources after testing:

```bash
# Delete GKE cluster
gcloud container clusters delete stock-cluster --zone=us-central1-a

# Delete container images
gcloud container images delete gcr.io/YOUR_PROJECT_ID/stock-frontend
gcloud container images delete gcr.io/YOUR_PROJECT_ID/stock-backend

# Delete Cloud SQL instance (if created)
gcloud sql instances delete stock-db
```