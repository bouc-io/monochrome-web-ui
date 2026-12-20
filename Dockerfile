# Stage 1: Build Stage
FROM node:22-alpine AS build

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy source code
COPY . .

# Build the application
RUN npm run build

# Stage 2: Production Stage
FROM node:22-alpine

# Set working directory
WORKDIR /app

# serve hosts the static build. Pinned so a rebuild never picks up a new major on
# its own; bump it by hand. NO_UPDATE_CHECK stops it looking for a newer version at
# start (it would write a cache file, and the root filesystem is read-only).
RUN npm install -g serve@14.2.8
ENV NO_UPDATE_CHECK=1

# Copy built assets from build stage. Root owns them, the app only reads them.
COPY --from=build /app/dist ./dist

# Run as the image's unprivileged "node" user (uid 1000), as the chart expects.
USER 1000:1000

# Expose port 3000
EXPOSE 3000

# Serve the static site
CMD ["serve", "-s", "dist", "-l", "3000"]
