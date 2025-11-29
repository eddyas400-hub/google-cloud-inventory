# Deploying to Google Cloud

## Prerequisites
1. Install Google Cloud CLI: https://cloud.google.com/sdk/docs/install
2. Install Docker: https://docs.docker.com/get-docker/
3. Authenticate with Google Cloud:
   ```bash
   gcloud auth login
   gcloud config set project YOUR_PROJECT_ID
   gcloud auth configure-docker
   ```

## Deploying the Application

### Option 1: Using Google Cloud Run (Recommended for simple deployment)

1. Build and push the frontend image:
   ```bash
   cd /Volumes/sdcard/villa/new-code/stock-villa-intragama
   gcloud builds submit --tag gcr.io/YOUR_PROJECT_ID/stock-frontend .
   ```

2. Deploy the frontend to Cloud Run:
   ```bash
   gcloud run deploy stock-frontend \
     --image gcr.io/YOUR_PROJECT_ID/stock-frontend \
     --platform managed \
     --region YOUR_REGION \
     --allow-unauthenticated \
     --port 80
   ```

3. Build and push the backend image:
   ```bash
   cd /Volumes/sdcard/villa/new-code/stock-villa-intragama
   gcloud builds submit --tag gcr.io/YOUR_PROJECT_ID/stock-backend ./server-backend
   ```

4. Deploy the backend to Cloud Run:
   ```bash
   gcloud run deploy stock-backend \
     --image gcr.io/YOUR_PROJECT_ID/stock-backend \
     --platform managed \
     --region YOUR_REGION \
     --allow-unauthenticated \
     --port 3001 \
     --set-env-vars DATABASE_URL=your_database_url,JWT_SECRET=your_jwt_secret,GEMINI_API_KEY=your_gemini_api_key
   ```

### Option 2: Using Google Kubernetes Engine (GKE)

1. Create a GKE cluster:
   ```bash
   gcloud container clusters create stock-cluster \
     --zone=YOUR_ZONE \
     --num-nodes=1 \
     --machine-type=e2-medium
   ```

2. Get the cluster credentials:
   ```bash
   gcloud container clusters get-credentials stock-cluster --zone=YOUR_ZONE
   ```

3. Build and push images to Google Container Registry:
   ```bash
   # Frontend
   docker build -t gcr.io/YOUR_PROJECT_ID/stock-frontend .
   docker push gcr.io/YOUR_PROJECT_ID/stock-frontend
   
   # Backend
   docker build -t gcr.io/YOUR_PROJECT_ID/stock-backend ./server-backend
   docker push gcr.io/YOUR_PROJECT_ID/stock-backend
   ```

4. Apply Kubernetes manifests (see k8s-manifests directory)

## Environment Variables

You'll need to set up the following environment variables:
- DATABASE_URL: PostgreSQL connection string
- JWT_SECRET: Secret key for JWT tokens
- GEMINI_API_KEY: API key for Gemini integration

## Database Setup

If using Google Cloud SQL:
1. Create a PostgreSQL instance:
   ```bash
   gcloud sql instances create stock-db \
     --database-version=POSTGRES_15 \
     --tier=db-g1-small \
     --region=YOUR_REGION
   ```

2. Create a database:
   ```bash
   gcloud sql databases create stock_inventory --instance=stock-db
   ```

3. Set up a user:
   ```bash
   gcloud sql users create postgres --instance=stock-db --password=your_password
   ```

## Troubleshooting

1. Check if services are running:
   ```bash
   kubectl get pods
   ```

2. View logs:
   ```bash
   kubectl logs -f deployment/stock-frontend
   kubectl logs -f deployment/stock-backend
   ```

3. Test the application:
   ```bash
   kubectl port-forward service/stock-frontend 3000:80
   ```

## Cleanup

To delete the GKE cluster:
```bash
gcloud container clusters delete stock-cluster --zone=YOUR_ZONE
```

To delete the Cloud Run services:
```bash
gcloud run services delete stock-frontend --platform managed --region YOUR_REGION
gcloud run services delete stock-backend --platform managed --region YOUR_REGION
```