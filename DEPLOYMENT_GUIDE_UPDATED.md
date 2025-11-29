# Updated Deployment Guide for Stock Villa Intragama

This guide documents the correct approach for deploying the Stock Villa Intragama application to Google Cloud Run with proper frontend-backend communication.

## Prerequisites

1. Install Google Cloud CLI: https://cloud.google.com/sdk/docs/install
2. Install Docker: https://docs.docker.com/get-docker/
3. Authenticate with Google Cloud:
   ```bash
   gcloud auth login
   gcloud config set project YOUR_PROJECT_ID
   gcloud auth configure-docker
   ```

## Backend Deployment

1. Build and push the backend image:
   ```bash
   gcloud builds submit --tag gcr.io/YOUR_PROJECT_ID/stock-backend ./server-backend
   ```

2. Deploy the backend service:
   ```bash
   gcloud run deploy stock-backend \
     --image gcr.io/YOUR_PROJECT_ID/stock-backend \
     --platform managed \
     --region asia-southeast2 \
     --port 3031 \
     --set-env-vars "DB_HOST=YOUR_DB_CONNECTION_STRING,DB_PORT=5432,DB_NAME=stock_inventory,DB_USER=postgres,DB_PASSWORD=your_password" \
     --set-env-vars "JWT_SECRET=your_jwt_secret,GEMINI_API_KEY=your_api_key" \
     --allow-unauthenticated \
     --memory 512Mi \
     --cpu 1
   ```

## Frontend Deployment

1. Ensure the nginx configuration in `default.conf` uses the correct location modifier:
   ```nginx
   location ^~/api/ {
       proxy_pass https://stock-backend-YOUR_PROJECT_ID.asia-southeast2.run.app/;
       proxy_http_version 1.1;
       proxy_set_header Host stock-backend-YOUR_PROJECT_ID.asia-southeast2.run.app;
       proxy_set_header X-Real-IP $remote_addr;
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_set_header X-Forwarded-Proto $scheme;
       proxy_connect_timeout 30s;
       proxy_send_timeout 30s;
       proxy_read_timeout 30s;
       proxy_next_upstream error timeout invalid_header http_500 http_502 http_503 http_504;
       proxy_pass_header Content-Type;
       proxy_pass_header Content-Length;
       proxy_intercept_errors off;
       proxy_buffering off;
       proxy_redirect off;
       error_page 500 502 503 504 = @error_handler;
   }
   ```

2. Build and push the frontend image:
   ```bash
   gcloud builds submit --tag gcr.io/YOUR_PROJECT_ID/stock-frontend .
   ```

3. Deploy the frontend service:
   ```bash
   gcloud run deploy stock-frontend \
     --image gcr.io/YOUR_PROJECT_ID/stock-frontend \
     --platform managed \
     --region asia-southeast2 \
     --port 8080 \
     --allow-unauthenticated \
     --memory 256Mi \
     --cpu 1
   ```

## Important Configuration Notes

### Nginx Configuration
- Use `location ^~/api/` instead of `location /api/` to ensure proper request routing
- The `^~` modifier ensures API requests are handled with higher priority than React app routing
- Make sure the proxy_pass URL matches your actual backend service URL

### API Communication
- Frontend makes requests to `/api/` endpoints
- Nginx proxies these requests to the backend service
- Backend responds with JSON data from the database

### Backend Service URL
- After deploying the backend, note the URL: `https://stock-backend-YOUR_PROJECT_ID.asia-southeast2.run.app`
- Ensure this URL is reflected in the frontend's nginx configuration

## Testing

1. Verify the backend is working:
   ```bash
   curl https://stock-backend-YOUR_PROJECT_ID.asia-southeast2.run.app/health
   ```

2. Access the frontend and test API functionality

## Troubleshooting

### Common Issues:
- **"404 Not Found for /api/ endpoints"**: Check nginx configuration uses `^~` modifier
- **"Unexpected token '<'" Error**: Backend is returning HTML instead of JSON - check proxy configuration
- **CORS Issues**: Ensure nginx configuration includes proper CORS headers

### Debugging Steps:
1. Check Cloud Run service logs:
   ```bash
   gcloud run services logs read stock-frontend --platform managed --region asia-southeast2
   gcloud run services logs read stock-backend --platform managed --region asia-southeast2
   ```
2. Verify the backend URL in nginx configuration
3. Test backend endpoints directly before testing through frontend

## Clean Up

To delete deployed services when no longer needed:
```bash
gcloud run services delete stock-frontend --platform managed --region asia-southeast2
gcloud run services delete stock-backend --platform managed --region asia-southeast2
```