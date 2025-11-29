# Deployment Guide for Stock Villa Intragama to Google Cloud

This guide documents the complete process for deploying the Stock Villa Intragama application to Google Cloud, including solutions for common issues encountered.

## Prerequisites

1. Install Google Cloud SDK: https://cloud.google.com/sdk/docs/install
2. Install Docker: https://docs.docker.com/get-docker/
3. Authenticate with Google Cloud:
   ```bash
   gcloud auth login
   gcloud config set project YOUR_PROJECT_ID
   gcloud auth configure-docker
   ```

## Step 1: Set up your Google Cloud project

1. Enable the required APIs:
   ```bash
   gcloud services enable run.googleapis.com
   gcloud services enable containerregistry.googleapis.com
   gcloud services enable sqladmin.googleapis.com
   gcloud services enable secretmanager.googleapis.com
   ```

## Step 2: Prepare Configuration Files

**Important Security Notice**: This project contains sensitive information that must be secured before deployment:
- Exposed GEMINI_API_KEY in gcp-config.env: `AIzaSyCwQaMoyDEA8y_PuKXL0lxw4XxlNNUdx3k`
- Database password in gcp-config.env: `intragamma_p4ssword`
- JWT secret in gcp-config.env: `villaintragamastockmanagement`

### Security Steps:
1. Rotate all exposed API keys immediately
2. Generate new, strong passwords and secrets
3. Store secrets in Google Secret Manager instead of configuration files

## Step 3: Set up Database (Required for Login to Work)

The application requires a PostgreSQL database to work properly. You have two options:

### Option A: Use Cloud SQL (Recommended)
1. Create a Cloud SQL instance:
   ```bash
   gcloud sql instances create stock-db \
     --database-version=POSTGRES_15 \
     --tier=db-g1-small \
     --region=asia-southeast2 \
     --root-password=your_secure_root_password
   ```

2. Get the connection name:
   ```bash
   gcloud sql instances describe stock-db --format="value(connectionName)"
   ```

3. Create the database:
   ```bash
   gcloud sql databases create stock_inventory --instance=stock-db
   ```

4. Import your schema:
   ```bash
   gcloud sql import sql stock-db gs://your-bucket-name/schema.sql --database=stock_inventory
   ```

### Option B: Use a Third-Party Database Service
- Sign up for a PostgreSQL service like Supabase or Aiven
- Update the connection details accordingly

## Step 4: Configure Secrets in Google Secret Manager

Create secrets for backend configuration:
```bash
# Create backend configuration secret
# For Cloud SQL, replace YOUR_CLOUD_SQL_CONNECTION_NAME with the actual connection name from step 2 above
echo '{"DB_HOST":"YOUR_CLOUD_SQL_CONNECTION_NAME","DB_PORT":"5432","DB_NAME":"stock_inventory","DB_USER":"postgres","DB_PASSWORD":"your_secure_db_password","JWT_SECRET":"your_secure_jwt_secret","GEMINI_API_KEY":"your_rotated_api_key"}' | \
gcloud secrets create stock-backend-config --data-file=-
```

Create secrets for frontend configuration:
```bash
# Create frontend configuration secret (for non-sensitive values)
echo '{"VITE_API_URL":"https://stock-backend-790877806944.asia-southeast2.run.app","VITE_USE_MOCK_DATA":"false"}' | \
gcloud secrets create stock-frontend-config --data-file=-
```

## Step 5: Update Nginx Configuration (Critical)

Before building containers, ensure your Nginx configuration is correct.
**This is critical** - The original `default.conf` file had issues that caused container startup failures:

### The Problem:
- Original config used `${PORT}` which doesn't get substituted in Nginx files
- Proxy pass to `backend:3031` which may not exist during startup

### The Solution:
Update `default.conf` to use a fixed port and configure proxy to the deployed backend service:

```
server {
    listen       8080;
    server_name  localhost;

    root   /usr/share/nginx/html;
    index  index.html;

    # Handle static assets
    location ~* \.(css|js|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    location / {
        try_files $uri $uri/ /index.html;
    }

    # Proxy API requests to the backend service
    location /api/ {
        proxy_pass https://stock-backend-790877806944.asia-southeast2.run.app/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

## Step 6: Build and Push Docker Images

Build and push the backend image:
```bash
gcloud builds submit --tag gcr.io/YOUR_PROJECT_ID/stock-backend ./server-backend
```

Build and push the frontend image (with fixed configuration):
```bash
gcloud builds submit --tag gcr.io/YOUR_PROJECT_ID/stock-frontend .
```

## Step 6: Grant Secret Access Permissions

Before deploying, grant necessary permissions to the service accounts:
```bash
gcloud projects add-iam-policy-binding YOUR_PROJECT_ID \
  --member="serviceAccount:YOUR_PROJECT_NUMBER-compute@developer.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor"
```

## Step 7: Deploy Services to Cloud Run

Deploy the backend service:
```bash
gcloud run deploy stock-backend \
  --image gcr.io/YOUR_PROJECT_ID/stock-backend \
  --platform managed \
  --region YOUR_REGION \
  --port 3031 \
  --set-secrets "/etc/secrets/config=stock-backend-config:latest" \
  --allow-unauthenticated \
  --memory 512Mi \
  --cpu 1
```

Deploy the frontend service:
```bash
gcloud run deploy stock-frontend \
  --image gcr.io/YOUR_PROJECT_ID/stock-frontend \
  --platform managed \
  --region YOUR_REGION \
  --port 8080 \
  --set-secrets "/etc/secrets/config=stock-frontend-config:latest" \
  --allow-unauthenticated \
  --memory 256Mi \
  --cpu 1
```

## Troubleshooting Common Issues

### Issue 1: Container fails to start with port listening error
**Symptoms**: "The user-provided container failed to start and listen on the port defined provided by the PORT environment variable"
**Cause**: Nginx configuration not matching expected port or problematic proxy configuration
**Solution**: Ensure Nginx listens on the correct port (8080) and remove problematic proxy_pass entries during initial deployment

### Issue 2: Secret access denied error
**Symptoms**: "Permission denied on secret... The service account used must be granted the 'Secret Manager Secret Accessor' role"
**Solution**: Grant the `roles/secretmanager.secretAccessor` role to the service account as shown in Step 6

### Issue 3: Image not found error
**Symptoms**: "Image 'gcr.io/PROJECT_ID/stock-backend/stock-frontend' not found"
**Solution**: Correct the image name - it should be `gcr.io/PROJECT_ID/stock-frontend` (not nested under stock-backend)

## Security Best Practices

1. **Never commit sensitive information** to version control
2. **Rotate the exposed API keys immediately** after deployment
3. **Use Google Secret Manager** for all sensitive data
4. **Implement proper IAM policies** for each service
5. **Regularly update and rotate** passwords and API keys
6. **Monitor access logs** for unusual activity

## Completed Deployment

After successful deployment:
- Backend Service URL: `https://stock-backend-[PROJECT_NUMBER].REGION_ID.run.app`
- Frontend Service URL: `https://stock-frontend-[PROJECT_NUMBER].REGION_ID.run.app`

Both services will be serving 100% of traffic and accessible via their respective URLs.

## Post-Deployment Configuration

1. Update frontend API calls to point to your backend service URL
2. Configure custom domains if desired
3. Set up monitoring and alerting
4. Implement backup procedures for your data
5. Update any external API references to use the deployed service URLs