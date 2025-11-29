# Upload Configuration Files to Google Cloud

This document provides a step-by-step guide for securely uploading configuration files to Google Cloud for the Stock Villa Intragama application.

## Prerequisites

1. Google Cloud SDK installed and configured
2. Sufficient permissions to create resources in your Google Cloud project
3. Docker installed and running
4. Completed secure configuration setup

## Step 1: Prepare Your Environment

1. Ensure you're in your project directory:
   ```bash
   cd /Volumes/sdcard/villa/new-code/stock-villa-intragama
   ```

2. Authenticate with Google Cloud:
   ```bash
   gcloud auth login
   gcloud config set project heroic-alpha-479508-t2
   ```

3. Run the secure configuration script:
   ```bash
   chmod +x setup_secure_config.sh
   ./setup_secure_config.sh
   ```

## Step 2: Update Configuration Files

1. Update `deploy-gcp.sh` with your Project ID:
   - Edit the file and replace `PROJECT_ID="heroic-alpha-479508-t2"` with your actual project ID

2. Update region settings in scripts and configuration to match your preferred region

3. Ensure sensitive values are retrieved from Secret Manager, not hardcoded

## Step 3: Build and Upload Container Images

1. Configure Docker for Google Cloud:
   ```bash
   gcloud auth configure-docker
   ```

2. Build and push the frontend image:
   ```bash
   gcloud builds submit --tag gcr.io/heroic-alpha-479508-t2/stock-frontend .
   ```

3. Build and push the backend image:
   ```bash
   gcloud builds submit --tag gcr.io/heroic-alpha-479508-t2/stock-backend ./server-backend
   ```

## Step 4: Deploy to Google Cloud Run

1. Deploy the backend service:
   ```bash
   gcloud run deploy stock-backend \
     --image gcr.io/heroic-alpha-479508-t2/stock-backend \
     --platform managed \
     --region asia-southeast2 \
     --port 3031 \
     --set-secrets "/etc/secrets/config=stock-backend-config:latest" \
     --allow-unauthenticated \
     --memory 512Mi \
     --cpu 1
   ```

2. Deploy the frontend service:
   ```bash
   gcloud run deploy stock-frontend \
     --image gcr.io/heroic-alpha-479508-t2/stock-backend/stock-frontend \
     --platform managed \
     --region asia-southeast2 \
     --port 80 \
     --set-secrets "/etc/secrets/config=stock-frontend-config:latest" \
     --allow-unauthenticated \
     --memory 256Mi \
     --cpu 1
   ```

## Step 5: Alternative Deployment with Kubernetes

If you prefer using Google Kubernetes Engine instead of Cloud Run:

1. Create a GKE cluster:
   ```bash
   gcloud container clusters create stock-cluster \
     --zone YOUR_ZONE \
     --num-nodes 1 \
     --region YOUR_REGION
   ```

2. Get authentication for kubectl:
   ```bash
   gcloud container clusters get-credentials stock-cluster --zone YOUR_ZONE
   ```

3. Update the Kubernetes configuration files to reference your container images:
   - Edit `k8s-backend.yaml` and `k8s-frontend.yaml` to replace `gcr.io/YOUR_PROJECT_ID` with your actual project ID

4. Apply the configurations:
   ```bash
   kubectl apply -f k8s-secrets.yaml
   kubectl apply -f k8s-backend.yaml
   kubectl apply -f k8s-frontend.yaml
   ```

## Step 6: Verify Deployment

1. Check deployment status:
   ```bash
   gcloud run services list --platform managed --region YOUR_REGION
   ```

2. Access your application using the provided URLs

3. Verify that secrets are properly accessible to your services

## Security Best Practices

- Never commit sensitive information to version control
- Regularly rotate API keys and passwords
- Monitor access logs for unusual activity
- Implement proper IAM policies for each service
- Use VPC networks to isolate services when possible

## Troubleshooting

1. If deployment fails due to permissions:
   ```bash
   # Add required roles to your account
   gcloud projects add-iam-policy-binding YOUR_PROJECT_ID \
     --member="user:your-email@example.com" \
     --role="roles/run.admin"
   ```

2. If services can't access secrets:
   - Ensure Secret Manager API is enabled
   - Check that service accounts have Secret Manager access
   - Verify secret paths in deployment configurations

3. Check service logs for issues:
   ```bash
   gcloud run services logs read stock-backend --platform managed --region YOUR_REGION
   gcloud run services logs read stock-frontend --platform managed --region YOUR_REGION
   ```

## Cleanup

When no longer needed, clean up resources to avoid charges:
```bash
# Delete Cloud Run services
gcloud run services delete stock-frontend --platform managed --region YOUR_REGION
gcloud run services delete stock-backend --platform managed --region YOUR_REGION

# Delete secrets
gcloud secrets delete stock-backend-config
gcloud secrets delete stock-frontend-config

# For GKE deployment, delete the cluster
gcloud container clusters delete stock-cluster --zone YOUR_ZONE
```

## Post-Deployment Configuration

1. Update the application URLs in frontend configuration if needed
2. Configure custom domains if desired
3. Set up monitoring and alerting
4. Implement backup procedures for your data