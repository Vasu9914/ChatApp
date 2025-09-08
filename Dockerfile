# Use a specific version of Node.js for reproducibility
FROM node:18-alpine

# Set the base working directory in the container
WORKDIR /app

# --- Backend Setup ---
# 1. Copy only the package.json and package-lock.json for the backend
# This is much more efficient for Docker's caching.
COPY backend/package*.json ./backend/

# 2. Set the WORKDIR to the backend and install dependencies
WORKDIR /app/backend
RUN npm install

# 3. Copy the rest of the backend source code
COPY backend/. ./

# --- Frontend Setup ---
# 1. Go back to the base directory before copying frontend files
WORKDIR /app

# 2. Copy only the package.json and package-lock.json for the frontend
# THIS IS THE STEP THAT FIXES YOUR ERROR
COPY frontend/package*.json ./frontend/

# 3. Set the WORKDIR to the frontend and install dependencies
WORKDIR /app/frontend
RUN npm install


# 4. Copy the rest of the frontend source code
COPY frontend/. ./

# 5. Build the frontend for production. This creates a static 'dist' folder.
RUN npm run build

# --- Final Steps ---
# Go back to the backend directory to set the final working directory
WORKDIR /app/backend

# Expose the port your backend server listens on (e.g., 5000, 8000, etc.)
# Replace 5000 with your actual backend port if different.
EXPOSE 5000

# The command to start your backend server when a container is run
CMD ["node", "server.js"]
