FROM node:20-alpine

# Set working directory
WORKDIR /app

# Install any system dependencies needed for Cloud SQL connections
RUN apk add --no-cache postgresql-client

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production

# Copy source code
COPY . .

# Create directory for Cloud SQL connections
RUN mkdir -p /cloudsql

# Expose port
EXPOSE 3001

# Start the server
CMD ["node", "index.js"]