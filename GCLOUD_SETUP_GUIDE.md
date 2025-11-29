# Google Cloud Deployment Setup Guide

This guide will walk you through setting up your local environment to deploy your application to Google Cloud.

## Table of Contents
1. [Prerequisites](#prerequisites)
2. [Installing Google Cloud CLI](#installing-google-cloud-cli)
3. [Initializing and Authenticating](#initializing-and-authenticating)
4. [Configuring Your Project](#configuring-your-project)
5. [Enabling Required APIs](#enabling-required-apis)
6. [Running Deployment](#running-deployment)

## Prerequisites

- You have access to a terminal/command line on your local machine
- Your Google Cloud project ID: `yheroic-alpha-479508-t2`
- Docker installed (if not already installed)

## Installing Google Cloud CLI

### For macOS:

#### Option 1: Using Homebrew (recommended)
```bash
# Install Homebrew if you don't have it
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Install Google Cloud SDK
brew install google-cloud-sdk
```

#### Option 2: Manual installation
1. Download the archive from: https://cloud.google.com/sdk/docs/install
2. Extract the archive contents to a desired location, for example `~/google-cloud-sdk`
3. Run the install script:
   ```bash
   ~/google-cloud-sdk/install.sh
   ```
4. Restart your terminal or source the completion script:
   ```bash
   source ~/google-cloud-sdk/path.bash.inc
   ```

### For other operating systems:
- For Windows: https://cloud.google.com/sdk/docs/install#windows
- For Linux: https://cloud.google.com/sdk/docs/install#linux

## Initializing and Authenticating

1. Open your terminal and verify the installation:
   ```bash
   gcloud --version
   ```
   You should see version information if installed correctly.

2. Authenticate with Google Cloud:
   ```bash
   gcloud auth login
   ```
   This will open a browser window where you can sign in to your Google account.

3. Verify your authentication:
   ```bash
   gcloud auth list
   ```
   You should see your account listed as active.

## Configuring Your Project

Set your Google Cloud project:
```bash
gcloud config set project yheroic-alpha-479508-t2
```

Verify the project is set correctly:
```bash
gcloud config get-value project
```

## Enabling Required APIs

Enable the APIs needed for your deployment:
```bash
gcloud services enable run.googleapis.com
gcloud services enable containerregistry.googleapis.com
gcloud services enable sqladmin.googleapis.com
```

## Configuring Docker

Configure Docker to use Google Cloud credentials:
```bash
gcloud auth configure-docker
```

## Running Deployment

1. Update the deployment script with your project ID:
   ```bash
   cd /Volumes/sdcard/villa/new-code/stock-villa-intragama
   nano deploy-gcp.sh
   ```
   Find the line `PROJECT_ID=""` and change it to `PROJECT_ID="yheroic-alpha-479508-t2"`

2. Make sure the configuration file is updated:
   Edit `/Volumes/sdcard/villa/new-code/stock-villa-intragama/gcp-config.env` with your values

3. Run the deployment script:
   ```bash
   ./deploy-gcp.sh
   ```

## Troubleshooting

### If `gcloud` command is not found
- Make sure to restart your terminal after installation
- Check your PATH environment variable includes the Google Cloud SDK path
- Try sourcing the completion script manually:
  ```bash
  source ~/google-cloud-sdk/path.bash.inc
  ```

### If authentication fails
- Try signing out and signing back in:
  ```bash
  gcloud auth revoke
  gcloud auth login
  ```

### If Docker configuration fails
- Make sure Docker is running before running the command
- On macOS, you may need to grant permission for Docker to access the Google Cloud SDK

## Next Steps After Deployment

Once your application is deployed:
1. Check the deployment status:
   ```bash
   gcloud run services list --platform managed --region asia-southeast2
   ```
2. Visit the URL provided for your frontend service
3. Note the backend URL if needed for API calls

## Cleanup

To delete deployed services when no longer needed:
```bash
gcloud run services delete stock-frontend --platform managed --region asia-southeast2
gcloud run services delete stock-backend --platform managed --region asia-southeast2
gcloud sql instances delete stock-db
```

---
*This guide was created as part of the setup for deploying Stock Villa Intragama to Google Cloud.*