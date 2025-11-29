# Secure Configuration Guide for Google Cloud Upload

This document outlines the security considerations and recommendations for uploading configuration files to Google Cloud.

## Security Assessment

### High Risk Items
1. **Exposed API Keys**:
   - `gcp-config.env` contains a real GEMINI_API_KEY: `AIzaSyCwQaMoyDEA8y_PuKXL0lxw4XxlNNUdx3k`
   - `.env.local` contains GEMINI_API_KEY placeholder but may have been populated

2. **Database Credentials**:
   - `gcp-config.env` contains database password: `intragamma_p4ssword`
   - `gcp-config.env` contains JWT_SECRET: `villaintragamastockmanagement`
   - `server-backend/.env` contains default password: `password`

3. **Project Identifiers**:
   - Various files contain project ID: `heroic-alpha-479508-t2`

### Configuration Files Summary

1. **Environment Configuration**:
   - `.env` - Frontend environment variables
   - `.env.local` - Local environment variables
   - `gcp-config.env` - Google Cloud specific configuration
   - `server-backend/.env` - Backend database configuration

2. **Deployment Configuration**:
   - `k8s-backend.yaml`, `k8s-frontend.yaml`, `k8s-secrets.yaml` - Kubernetes configurations
   - `deploy-gcp.sh` - Deployment script
   - `DEPLOY_TO_GOOGLE_CLOUD.md`, `GCLOUD_SETUP_GUIDE.md` - Documentation

3. **Infrastructure Configuration**:
   - `Dockerfile`, `docker-compose.yml` - Container configurations
   - `nginx.conf`, `default.conf` - Web server configuration

## Recommended Security Actions Before Upload

### 1. Secrets Management
- **DO NOT** upload any `.env` files or `gcp-config.env` directly to Google Cloud
- Store sensitive information in Google Secret Manager instead
- Use environment variables for non-sensitive configuration

### 2. Replace Exposed Credentials
```bash
# Rotate the exposed GEMINI_API_KEY immediately
# Generate a new one at: https://aistudio.google.com/app/apikey

# Use strong passwords for database connections
DB_PASSWORD=$(openssl rand -base64 32)

# Generate a strong JWT secret
JWT_SECRET=$(openssl rand -hex 32)
```

### 3. Update Kubernetes Secret Configuration
The current `k8s-secrets.yaml` contains placeholders. Generate proper base64 encoded secrets:
```bash
# Encode your secrets (replace actual values with your secure values)
kubectl create secret generic stock-secrets \
  --from-literal=database-url="postgresql://user:password@host:port/database" \
  --from-literal=jwt-secret="your_strong_jwt_secret" \
  --from-literal=gemini-api-key="your_rotated_api_key"
```

### 4. Project Configuration Updates
- Update `PROJECT_ID` in deploy scripts with your actual project ID
- Avoid using hardcoded project IDs in configuration files
- Use Google Cloud deployment parameters instead

### 5. Environment-Specific Values
- Use Google Cloud Runtime Configurator or environment variables for environment-specific settings
- Separate development, staging, and production configurations

## Secure Deployment Steps

1. **Remove sensitive files from deployment**:
   - Add sensitive files to `.dockerignore`
   - Ensure `.env` files are not included in Docker images

2. **Use Google Cloud Secret Manager**:
   - Store API keys, passwords, and secrets in Secret Manager
   - Access secrets in applications via Secret Manager API

3. **Update deployment scripts**:
   - Modify `deploy-gcp.sh` to fetch secrets from Secret Manager
   - Pass non-sensitive configuration via environment variables

4. **Review IAM permissions**:
   - Ensure services have minimal required permissions
   - Use principle of least privilege for all cloud resources

## Files Safe to Upload
- `Dockerfile` (contains no secrets)
- `k8s-backend.yaml` and `k8s-frontend.yaml` (except for placeholder secrets)
- `nginx.conf` and `default.conf`
- Frontend application code
- Documentation files

## Files Requiring Sanitization Before Upload
- `k8s-secrets.yaml` - Update with properly encoded secrets
- Deployment scripts - Remove hardcoded credentials

## Files NOT to Upload
- Any `.env` files
- `gcp-config.env`
- Local configuration files with sensitive data

## Post-Upload Security Verification

After uploading:
1. Verify no secrets appear in plain text in Google Cloud Console
2. Confirm Secret Manager is properly configured
3. Test application functionality with new secure configuration
4. Delete any exposed API keys and regenerate them

## Additional Security Recommendations

1. Enable Google Cloud Audit Logs to monitor access
2. Implement SSL/TLS for all services
3. Use Cloud Armor for additional security
4. Regular security scanning of deployed images
5. Periodic rotation of API keys and secrets