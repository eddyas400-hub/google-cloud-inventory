# Deploying Stock Villa Intragama to Google Cloud

This guide will walk you through deploying your Dockerized application to Google Cloud using Cloud Run for both the frontend and backend services.

## Prerequisites

1. Install Google Cloud CLI: https://cloud.google.com/sdk/docs/install
2. Install Docker: https://docs.docker.com/get-docker/
3. Authenticate with Google Cloud:
   ```bash
   gcloud auth login
   gcloud config set project YOUR_PROJECT_ID
   gcloud auth configure-docker
   ```

## Step 1: Set up your Google Cloud project

1. If you don't have a project yet, create one in the Google Cloud Console:
   - Go to https://console.cloud.google.com/
   - Click "Select a project" > "New Project"
   - Give it a name like "stock-villa-intragama"
   - Note your Project ID

2. Enable the required APIs:
   ```bash
   gcloud services enable run.googleapis.com
   gcloud services enable containerregistry.googleapis.com
   gcloud services enable sqladmin.googleapis.com  # Only if using Cloud SQL
   ```

## Step 2: Build and push Docker images to Google Container Registry

1. Set your Project ID (replace with your actual Project ID):
   ```bash
   export PROJECT_ID=your-project-id
   export REGION=us-central1
   ```

2. Build and push the frontend image:
   ```bash
   cd /Volumes/sdcard/villa/new-code/stock-villa-intragama
   gcloud builds submit --tag gcr.io/$PROJECT_ID/stock-frontend .
   ```

3. Build and push the backend image:
   ```bash
   gcloud builds submit --tag gcr.io/$PROJECT_ID/stock-backend ./server-backend
   ```

## Step 3: Set up Cloud SQL (if you want a persistent database)

If you want to use a managed PostgreSQL database instead of running it in a container, follow these steps:

1. Create a Cloud SQL instance:
   ```bash
   gcloud sql instances create stock-db \
     --database-version=POSTGRES_15 \
     --tier=db-g1-small \
     --region=$REGION \
     --root-password=your_secure_root_password
   ```

2. Create the database:
   ```bash
   gcloud sql databases create stock_inventory --instance=stock-db
   ```

3. Set up a database user:
   ```bash
   # Connect to your instance using the Cloud SQL Proxy or Cloud Console
   # Then create the schema using the schema.sql file
   ```

## Step 4: Deploy the backend service to Cloud Run

For this example, we'll assume you're using a Cloud SQL database. If you prefer to run PostgreSQL in another Cloud Run service, skip to Step 4b.

1. Deploy the backend with environment variables:
   ```bash
   gcloud run deploy stock-backend \
     --image gcr.io/$PROJECT_ID/stock-backend \
     --platform managed \
     --region $REGION \
     --port 3031 \
     --set-env-vars "DB_HOST=YOUR_CLOUD_SQL_CONNECTION_NAME,DB_PORT=5432,DB_NAME=stock_inventory,DB_USER=postgres,DB_PASSWORD=your_db_password" \
     --set-env-vars "JWT_SECRET=your_jwt_secret_here,GEMINI_API_KEY=your_gemini_api_key_here" \
     --allow-unauthenticated \
     --memory 512Mi \
     --cpu 1
   ```

### Alternative Step 4b: Run PostgreSQL in Cloud Run (not recommended for production)

If you prefer to run PostgreSQL in a container with Cloud Run:
```bash
gcloud run deploy stock-db \
  --image postgres:15-alpine \
  --platform managed \
  --region $REGION \
  --set-env-vars "POSTGRES_DB=stock_inventory,POSTGRES_USER=postgres,POSTGRES_PASSWORD=your_secure_password" \
  --port 5432 \
  --allow-unauthenticated \
  --memory 1Gi \
  --cpu 1
```

## Step 5: Deploy the frontend service to Cloud Run

1. Get the backend service URL after deployment:
   ```bash
   BACKEND_URL=$(gcloud run services list --platform managed --region $REGION --format="value(status.address.url)" --filter="stock-backend")
   echo $BACKEND_URL
   ```

2. Deploy the frontend:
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

## Step 6: Configure environment variables (if needed)

If your application needs to make API calls to the backend from the frontend, you may need to configure the API URL. For a web app served from Cloud Run, you'll typically handle this through client-side configuration or environment variables.

## Step 7: Access your application

1. Get the URLs for your deployed services:
   ```bash
   gcloud run services list --platform managed --region $REGION
   ```

2. Visit the frontend URL in your browser to access the application
3. Use the backend URL for API access (if needed for direct API calls)

## Step 8: Set up custom domain (optional)

If you want to use a custom domain:
```bash
gcloud run domain-mappings create --service=stock-frontend --domain=your-domain.com
```

## Troubleshooting

1. If services fail to start, check the logs:
   ```bash
   gcloud run services logs read stock-backend --platform managed --region $REGION
   gcloud run services logs read stock-frontend --platform managed --region $REGION
   ```

2. If you have permission issues:
   ```bash
   # Grant Cloud Run service account necessary permissions
   PROJECT_NUMBER=$(gcloud projects describe $PROJECT_ID --format="value(projectNumber)")
   gcloud projects add-iam-policy-binding $PROJECT_ID \
     --member=serviceAccount:$PROJECT_NUMBER-compute@developer.gserviceaccount.com \
     --role=roles/run.invoker
   ```

## Cleanup

To delete the deployed services:
```bash
gcloud run services delete stock-frontend --platform managed --region $REGION
gcloud run services delete stock-backend --platform managed --region $REGION
gcloud sql instances delete stock-db  # Only if you created a Cloud SQL instance
```