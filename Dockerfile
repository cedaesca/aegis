# Dockerfile for NestJS with Node.js 22

# Stage 1: Build
FROM node:22-alpine AS builder

# Set working directory
WORKDIR /usr/src/app

# Install dependencies
COPY package*.json ./
RUN npm ci

# Copy source files
COPY . ./

# Build the application
RUN npm run build

# Stage 2: Production
FROM node:22-alpine

# Install required libraries for production
RUN apk add --no-cache tini

# Set working directory
WORKDIR /usr/src/app

# Copy built files and necessary dependencies from builder stage
COPY --from=builder /usr/src/app/node_modules ./node_modules
COPY --from=builder /usr/src/app/dist ./dist
COPY package*.json ./

# Use node user and set permissions
RUN addgroup -S node && adduser -S node -G node
RUN chown -R node:node /usr/src/app
USER node

# Expose application port
EXPOSE 3000

# Use tini to manage PID 1
ENTRYPOINT ["/sbin/tini", "--"]

# Start the application
CMD ["node", "dist/main.js"]
